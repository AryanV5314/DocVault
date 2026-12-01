"""Share links: owner management plus anonymous, permission-scoped access.

Owner endpoints are scoped to the signed-in account. A link can be view-only,
downloadable or editable, optionally password protected, time limited and view
limited. It can be deactivated and later reactivated; revoking is final.

Public endpoints never take a session. They expose one document at a time, and
only when the link is active, unexpired, not exhausted and (if a password was
set) unlocked with a short-lived signed access token.
"""

from __future__ import annotations

import hashlib
import hmac
import secrets
import time
from datetime import timedelta
from urllib.parse import quote

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from shared.audit import client_ip, log_audit, user_agent
from shared.config import settings
from shared.database import get_db
from shared.models import AuditEvent, Document, DocumentCategory, DocumentFile, SharedLink, User
from shared.ratelimit import clear as clear_rate_limit
from shared.ratelimit import hit as rate_limit_hit
from shared.security import get_current_user, hash_password, utcnow, verify_password

from .. import extract, filetypes, storage
from ..schemas import (
    PublicShareOut,
    ShareCreate,
    ShareOut,
    ShareSummary,
    ShareUpdate,
    UnlockIn,
    UnlockOut,
)

owner_router = APIRouter(prefix="/api/shares", tags=["shares"])
public_router = APIRouter(prefix="/api/public/shares", tags=["public-shares"])

_ID_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
_STATUSES = {"active", "inactive", "expired", "revoked", "exhausted"}

# Shared, database-backed throttle for share-password guesses.
_UNLOCK_WINDOW_SECONDS = 300
_UNLOCK_MAX_FAILURES = 10


def _audit(
    db: Session,
    user_id: int,
    action: str,
    request: Request | None = None,
    target_type: str | None = None,
    target_id: str | int | None = None,
    target_label: str | None = None,
    metadata: dict | None = None,
) -> None:
    log_audit(
        db,
        actor_id=user_id,
        action=action,
        ip=client_ip(request) if request is not None else None,
        ua=user_agent(request) if request is not None else None,
        target_type=target_type,
        target_id=target_id,
        target_label=target_label,
        metadata=metadata,
    )


def _throttle_unlock(token: str) -> None:
    if not rate_limit_hit(
        f"share-unlock:{token}",
        limit=_UNLOCK_MAX_FAILURES,
        window_seconds=_UNLOCK_WINDOW_SECONDS,
    ):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many password attempts. Try again in a few minutes.",
        )


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _new_share_id(db: Session) -> str:
    for _ in range(8):
        candidate = "".join(secrets.choice(_ID_ALPHABET) for _ in range(26))
        if not db.scalar(select(SharedLink.id).where(SharedLink.public_id == candidate)):
            return candidate
    raise HTTPException(status_code=500, detail="Could not allocate a share id.")


def _share_status(share: SharedLink, now) -> str:
    if share.revoked_at is not None:
        return "revoked"
    if not share.is_active:
        return "inactive"
    if share.expires_at is not None and share.expires_at <= now:
        return "expired"
    if share.max_views is not None and int(share.view_count or 0) >= int(share.max_views):
        return "exhausted"
    return "active"


def _share_url(share: SharedLink) -> str:
    base = settings.frontend_base_url.rstrip("/")
    return f"{base}/s/{share.public_id}"


def _download_allowed(share: SharedLink) -> bool:
    return bool(share.allow_download) or share.access_type in {"download", "edit"}


def _out(share: SharedLink, doc: Document) -> ShareOut:
    return ShareOut(
        public_id=share.public_id,
        document_public_id=doc.public_id,
        document_name=doc.name,
        document_file_type=doc.file_type,
        access_type=share.access_type,
        allow_download=_download_allowed(share),
        allow_print=bool(share.allow_print),
        has_password=bool(share.password_hash),
        status=_share_status(share, utcnow()),
        is_active=bool(share.is_active),
        revoked_at=share.revoked_at,
        expires_at=share.expires_at,
        max_views=share.max_views,
        view_count=int(share.view_count or 0),
        download_count=int(share.download_count or 0),
        last_accessed_at=share.last_accessed_at,
        created_at=share.created_at,
        share_url=_share_url(share),
    )


def _owned_share(db: Session, user: User, public_id: str) -> tuple[SharedLink, Document]:
    row = db.execute(
        select(SharedLink, Document)
        .join(Document, Document.id == SharedLink.document_id)
        .where(
            SharedLink.public_id == public_id,
            SharedLink.created_by == int(user.id),
            Document.owner_id == int(user.id),
        )
    ).first()
    if row is None:
        raise HTTPException(status_code=404, detail="Share link not found.")
    share, doc = row
    return share, doc


def _owned_document(db: Session, user: User, public_id: str) -> Document:
    doc = db.scalar(
        select(Document).where(
            Document.public_id == public_id,
            Document.owner_id == int(user.id),
            Document.is_deleted.is_(False),
        )
    )
    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found.")
    return doc


def _apply_settings(
    share: SharedLink,
    *,
    access_type: str | None,
    allow_download: bool | None,
    allow_print: bool | None,
    password: str | None,
    clear_password: bool,
    expires_in_hours: int | None,
    never_expires: bool,
    max_views: int | None,
    max_views_set: bool,
) -> None:
    if access_type is not None:
        share.access_type = access_type
        if access_type in {"download", "edit"}:
            share.allow_download = True
    if allow_download is not None:
        share.allow_download = bool(allow_download) or share.access_type in {
            "download",
            "edit",
        }
    if allow_print is not None:
        share.allow_print = bool(allow_print)
    if clear_password:
        share.password_hash = None
    elif password:
        share.password_hash = hash_password(password)
    if never_expires:
        share.expires_at = None
    elif expires_in_hours is not None:
        share.expires_at = utcnow() + timedelta(hours=expires_in_hours)
    if max_views_set:
        share.max_views = max_views
    share.updated_at = utcnow()


# ---------------------------------------------------------------------------
# Owner endpoints
# ---------------------------------------------------------------------------


@owner_router.get("", response_model=list[ShareOut])
def list_shares(
    share_status: str | None = Query(default=None, alias="status"),
    document: str | None = Query(default=None, max_length=40),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ShareOut]:
    conditions = [SharedLink.created_by == int(user.id)]
    if document:
        conditions.append(
            SharedLink.document_id
            == select(Document.id)
            .where(
                Document.public_id == document,
                Document.owner_id == int(user.id),
            )
            .scalar_subquery()
        )
    rows = db.execute(
        select(SharedLink, Document)
        .join(Document, Document.id == SharedLink.document_id)
        .where(*conditions)
        .order_by(SharedLink.created_at.desc(), SharedLink.id.desc())
    ).all()
    out = [_out(share, doc) for share, doc in rows]
    if share_status in _STATUSES:
        out = [item for item in out if item.status == share_status]
    return out


@owner_router.get("/summary", response_model=ShareSummary)
def share_summary(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ShareSummary:
    rows = db.execute(
        select(SharedLink, Document)
        .join(Document, Document.id == SharedLink.document_id)
        .where(SharedLink.created_by == int(user.id))
    ).all()
    now = utcnow()
    items = [_out(share, doc) for share, doc in rows]
    active = [item for item in items if item.status == "active"]
    return ShareSummary(
        total=len(items),
        active=len(active),
        inactive=len([item for item in items if item.status == "inactive"]),
        expired=len([item for item in items if item.status == "expired"]),
        revoked=len([item for item in items if item.status == "revoked"]),
        password_protected=len([item for item in items if item.has_password]),
        views=sum(item.view_count for item in items),
        downloads=sum(item.download_count for item in items),
        expiring_24h=len(
            [
                item
                for item in active
                if item.expires_at is not None
                and item.expires_at <= now + timedelta(hours=24)
            ]
        ),
    )


@owner_router.post("", response_model=ShareOut, status_code=status.HTTP_201_CREATED)
def create_share(
    payload: ShareCreate,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ShareOut:
    doc = _owned_document(db, user, payload.document_public_id)
    share = SharedLink(
        public_id=_new_share_id(db),
        document_id=int(doc.id),
        created_by=int(user.id),
        access_type=payload.access_type,
        allow_download=bool(payload.allow_download)
        or payload.access_type in {"download", "edit"},
        is_active=True,
        created_at=utcnow(),
        updated_at=utcnow(),
    )
    _apply_settings(
        share,
        access_type=None,
        allow_download=None,
        allow_print=payload.allow_print,
        password=payload.password,
        clear_password=False,
        expires_in_hours=payload.expires_in_hours,
        never_expires=payload.expires_in_hours is None,
        max_views=payload.max_views,
        max_views_set=True,
    )
    db.add(share)
    _audit(
        db,
        int(user.id),
        "share.create",
        request=request,
        target_type="share",
        target_id=share.public_id,
        target_label=doc.name,
    )
    db.commit()
    db.refresh(share)
    return _out(share, doc)


@owner_router.patch("/{public_id}", response_model=ShareOut)
def update_share(
    public_id: str,
    payload: ShareUpdate,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ShareOut:
    share, doc = _owned_share(db, user, public_id)
    if share.revoked_at is not None:
        raise HTTPException(
            status_code=409, detail="A revoked link cannot be edited. Create a new one."
        )
    provided = payload.model_fields_set
    _apply_settings(
        share,
        access_type=payload.access_type if "access_type" in provided else None,
        allow_download=payload.allow_download if "allow_download" in provided else None,
        allow_print=payload.allow_print if "allow_print" in provided else None,
        password=payload.password,
        clear_password=payload.clear_password,
        expires_in_hours=payload.expires_in_hours,
        never_expires=payload.never_expires,
        max_views=payload.max_views,
        max_views_set="max_views" in provided,
    )
    _audit(
        db,
        int(user.id),
        "share.update",
        request=request,
        target_type="share",
        target_id=public_id,
        target_label=doc.name,
    )
    db.commit()
    db.refresh(share)
    return _out(share, doc)


@owner_router.post("/{public_id}/deactivate", response_model=ShareOut)
def deactivate_share(
    public_id: str,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ShareOut:
    share, doc = _owned_share(db, user, public_id)
    if share.revoked_at is not None:
        raise HTTPException(status_code=409, detail="This link is already revoked.")
    share.is_active = False
    share.updated_at = utcnow()
    _audit(
        db,
        int(user.id),
        "share.deactivate",
        request=request,
        target_type="share",
        target_id=public_id,
        target_label=doc.name,
    )
    db.commit()
    db.refresh(share)
    return _out(share, doc)


@owner_router.post("/{public_id}/activate", response_model=ShareOut)
def activate_share(
    public_id: str,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ShareOut:
    share, doc = _owned_share(db, user, public_id)
    if share.revoked_at is not None:
        raise HTTPException(
            status_code=409,
            detail="A revoked link cannot be reactivated. Create a new link instead.",
        )
    current = _share_status(share, utcnow())
    if current == "expired":
        raise HTTPException(
            status_code=409,
            detail="This link has expired. Extend its expiry before activating it.",
        )
    if current == "exhausted":
        raise HTTPException(
            status_code=409,
            detail="This link reached its view limit. Raise the limit before activating it.",
        )
    share.is_active = True
    share.updated_at = utcnow()
    _audit(
        db,
        int(user.id),
        "share.activate",
        request=request,
        target_type="share",
        target_id=public_id,
        target_label=doc.name,
    )
    db.commit()
    db.refresh(share)
    return _out(share, doc)


@owner_router.post("/{public_id}/revoke", response_model=ShareOut)
def revoke_share(
    public_id: str,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ShareOut:
    share, doc = _owned_share(db, user, public_id)
    share.is_active = False
    share.revoked_at = utcnow()
    share.updated_at = utcnow()
    _audit(
        db,
        int(user.id),
        "share.revoke",
        request=request,
        target_type="share",
        target_id=public_id,
        target_label=doc.name,
    )
    db.commit()
    db.refresh(share)
    return _out(share, doc)


@owner_router.delete("/{public_id}")
def delete_share(
    public_id: str,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    share, doc = _owned_share(db, user, public_id)
    target_label = doc.name
    db.delete(share)
    _audit(
        db,
        int(user.id),
        "share.delete",
        request=request,
        target_type="share",
        target_id=public_id,
        target_label=target_label,
    )
    db.commit()
    return {"message": "Share link deleted."}


# ---------------------------------------------------------------------------
# Public endpoints
# ---------------------------------------------------------------------------


def _access_signature(share: SharedLink, expires: int) -> str:
    message = f"share:{share.public_id}:{expires}".encode("utf-8")
    return hmac.new(
        settings.jwt_secret.encode("utf-8"), message, hashlib.sha256
    ).hexdigest()


def _issue_access_token(share: SharedLink) -> str:
    expires = int(time.time()) + settings.share_access_token_minutes * 60
    return f"{expires}.{_access_signature(share, expires)}"


def _check_access_token(share: SharedLink, token: str | None) -> bool:
    if not token or "." not in token:
        return False
    expires_text, _, signature = token.partition(".")
    try:
        expires = int(expires_text)
    except ValueError:
        return False
    if expires < int(time.time()):
        return False
    return hmac.compare_digest(signature, _access_signature(share, expires))


def _resolve_public(db: Session, token: str) -> tuple[SharedLink, Document, User]:
    row = db.execute(
        select(SharedLink, Document, User)
        .join(Document, Document.id == SharedLink.document_id)
        .join(User, User.id == Document.owner_id)
        .where(SharedLink.public_id == token)
    ).first()
    if row is None:
        raise HTTPException(status_code=404, detail="This share link does not exist.")
    share, doc, owner = row
    if doc.is_deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="The owner moved this document to the trash.",
        )
    if _share_status(share, utcnow()) == "expired":
        already = db.scalar(
            select(func.count())
            .select_from(AuditEvent)
            .where(
                AuditEvent.action == "share.expired",
                AuditEvent.target_id == share.public_id,
                AuditEvent.occurred_at >= utcnow() - timedelta(hours=1),
            )
        )
        if not already:
            _audit(
                db,
                int(owner.id),
                "share.expired",
                target_type="share",
                target_id=share.public_id,
                target_label=doc.name,
            )
            db.commit()
    return share, doc, owner


def _require_access(
    share: SharedLink, access_token: str | None, *, download: bool
) -> None:
    state = _share_status(share, utcnow())
    if state == "revoked":
        raise HTTPException(status_code=410, detail="This share link was revoked.")
    if state == "inactive":
        raise HTTPException(
            status_code=403, detail="This share link is temporarily deactivated."
        )
    if state == "expired":
        raise HTTPException(status_code=410, detail="This share link has expired.")
    if state == "exhausted":
        raise HTTPException(
            status_code=403, detail="This share link reached its view limit."
        )
    if share.password_hash and not _check_access_token(share, access_token):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Enter the share password to continue.",
        )
    if download and not _download_allowed(share):
        raise HTTPException(
            status_code=403, detail="The owner has disabled downloads for this link."
        )


@public_router.get("/{token}", response_model=PublicShareOut)
def public_share_meta(token: str, db: Session = Depends(get_db)) -> PublicShareOut:
    share, doc, owner = _resolve_public(db, token)
    category = (
        db.get(DocumentCategory, int(doc.category_id)) if doc.category_id else None
    )
    return PublicShareOut(
        token=share.public_id,
        status=_share_status(share, utcnow()),
        access_type=share.access_type,
        allow_download=_download_allowed(share),
        allow_print=bool(share.allow_print),
        requires_password=bool(share.password_hash),
        expires_at=share.expires_at,
        view_count=int(share.view_count or 0),
        max_views=share.max_views,
        created_at=share.created_at,
        document_name=doc.name,
        document_file_type=doc.file_type,
        document_mime_type=doc.mime_type,
        original_filename=doc.original_filename,
        document_size=int(doc.file_size_bytes or 0),
        document_category=category.name if category else None,
        owner_name=owner.display_name or owner.name,
    )


@public_router.post("/{token}/unlock", response_model=UnlockOut)
def unlock_share(
    token: str, payload: UnlockIn, db: Session = Depends(get_db)
) -> UnlockOut:
    share, _, _ = _resolve_public(db, token)
    state = _share_status(share, utcnow())
    if state in {"revoked", "expired", "inactive", "exhausted"}:
        raise HTTPException(
            status_code=403, detail="This share link is no longer available."
        )
    _throttle_unlock(token)
    if share.password_hash and not verify_password(
        payload.password, share.password_hash
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="That password is not correct.",
        )
    clear_rate_limit(f"share-unlock:{token}")
    return UnlockOut(
        access_token=_issue_access_token(share),
        expires_in=settings.share_access_token_minutes * 60,
    )


@public_router.get("/{token}/file")
def public_share_file(
    token: str,
    request: Request,
    download: bool = Query(default=False),
    x_share_access: str | None = Header(default=None, alias="X-Share-Access"),
    db: Session = Depends(get_db),
) -> Response:
    share, doc, owner = _resolve_public(db, token)
    _require_access(share, x_share_access, download=download)

    stored = db.scalar(
        select(DocumentFile).where(DocumentFile.document_id == int(doc.id))
    )
    if stored is None:
        raise HTTPException(status_code=404, detail="The stored file is missing.")

    try:
        ciphertext = storage.get_object(stored.object_key)
        plaintext = storage.open_sealed(
            owner.public_id, doc.public_id, ciphertext, stored.iv
        )
    except storage.StorageNotConfigured as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except storage.StorageUnavailable as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    now = utcnow()
    share.last_accessed_at = now
    if download:
        share.download_count = int(share.download_count or 0) + 1
        _audit(
            db,
            int(owner.id),
            "document.download",
            request=request,
            target_type="share",
            target_id=token,
            target_label=doc.name,
        )
    else:
        share.view_count = int(share.view_count or 0) + 1
        _audit(
            db,
            int(owner.id),
            "share.view",
            request=request,
            target_type="share",
            target_id=token,
            target_label=doc.name,
        )
    db.commit()

    filename = doc.original_filename or f"{doc.name}.{doc.file_type or 'bin'}"
    ascii_name = "".join(
        ch if 32 <= ord(ch) < 127 and ch not in '"\\' else "_" for ch in filename
    )
    disposition = "attachment" if download else "inline"
    headers = {
        "Content-Disposition": (
            f"{disposition}; filename=\"{ascii_name}\"; "
            f"filename*=UTF-8''{quote(filename)}"
        ),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cross-Origin-Resource-Policy": "same-origin",
    }
    return Response(
        content=plaintext,
        media_type=(doc.mime_type or "application/octet-stream"),
        headers=headers,
    )


@public_router.get("/{token}/text")
def public_share_text(
    token: str,
    x_share_access: str | None = Header(default=None, alias="X-Share-Access"),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    """Extracted text for Office files, which no browser can render natively."""

    share, doc, owner = _resolve_public(db, token)
    _require_access(share, x_share_access, download=False)

    if filetypes.preview_kind(doc.file_type, doc.mime_type) != "office":
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Text extraction is only available for Office documents.",
        )

    stored = db.scalar(
        select(DocumentFile).where(DocumentFile.document_id == int(doc.id))
    )
    if stored is None:
        raise HTTPException(status_code=404, detail="The stored file is missing.")

    try:
        ciphertext = storage.get_object(stored.object_key)
        plaintext = storage.open_sealed(
            owner.public_id, doc.public_id, ciphertext, stored.iv
        )
    except storage.StorageNotConfigured as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except storage.StorageUnavailable as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    try:
        text, truncated = extract.extract_office_text(plaintext, doc.file_type)
    except extract.ExtractionError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
        ) from exc

    share.last_accessed_at = utcnow()
    share.view_count = int(share.view_count or 0) + 1
    db.commit()

    return {
        "text": text,
        "truncated": truncated,
        "characters": len(text),
        "file_type": doc.file_type,
        "original_filename": doc.original_filename,
    }


router = owner_router
