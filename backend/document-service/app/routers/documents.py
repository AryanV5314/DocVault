"""Owner-scoped document endpoints backed by encrypted S3 objects."""

from __future__ import annotations

import hashlib
import secrets
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import quote

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from shared.config import settings
from shared.database import get_db
from shared.models import (
    Document,
    DocumentCategory,
    DocumentFile,
    DocumentReminder,
    User,
    UserStorage,
)
from shared.security import get_current_user, utcnow

from .. import storage
from ..schemas import CategoryOut, DocumentListOut, DocumentOut

router = APIRouter(prefix="/api/documents", tags=["documents"])

DEFAULT_STORAGE_LIMIT = 10 * 1024 * 1024 * 1024
EXPIRING_WINDOW_DAYS = 30
_ID_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"

_ALLOWED = {
    "pdf": "application/pdf",
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "png": "image/png",
    "webp": "image/webp",
}


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def effective_status(expiry: date | None, stored: str | None) -> str:
    if expiry is None:
        return stored if stored in {"valid", "expiring", "expired"} else "valid"
    today = utcnow().date()
    if expiry < today:
        return "expired"
    if expiry <= today + timedelta(days=EXPIRING_WINDOW_DAYS):
        return "expiring"
    return "valid"


def days_until(expiry: date | None) -> int | None:
    if expiry is None:
        return None
    return (expiry - utcnow().date()).days


def _new_public_id(db: Session) -> str:
    for _ in range(8):
        candidate = "".join(secrets.choice(_ID_ALPHABET) for _ in range(26))
        exists = db.scalar(select(Document.id).where(Document.public_id == candidate))
        if not exists:
            return candidate
    raise HTTPException(status_code=500, detail="Could not allocate a document id.")


def _detect_type(data: bytes, filename: str) -> tuple[str, str]:
    """Trust the bytes, not the browser-supplied filename or content type."""

    if data.startswith(b"%PDF-"):
        return "pdf", "application/pdf"
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg", "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png", "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp", "image/webp"
    suffix = Path(filename).suffix.lower().lstrip(".")
    if suffix in _ALLOWED:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="The file contents do not match its extension. Upload a real PDF, JPG, PNG or WebP file.",
        )
    raise HTTPException(
        status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
        detail="Only PDF, JPG, PNG and WebP files can be uploaded.",
    )


def _clean_filename(raw: str | None) -> str:
    name = Path((raw or "").replace("\\", "/")).name
    name = "".join(ch for ch in name if ch.isprintable()).strip()
    return name[:255] or "document"


def _clean_text(value: str | None, limit: int) -> str | None:
    if value is None:
        return None
    text = value.strip()
    return text[:limit] if text else None


def _category(db: Session, slug: str | None) -> DocumentCategory | None:
    if not slug:
        return None
    row = db.scalar(
        select(DocumentCategory).where(
            DocumentCategory.slug == slug, DocumentCategory.is_active.is_(True)
        )
    )
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Choose a category from the list.",
        )
    return row


def _refresh_storage(db: Session, user_id: int) -> None:
    used, count = db.execute(
        select(
            func.coalesce(func.sum(Document.file_size_bytes), 0),
            func.count(Document.id),
        ).where(Document.owner_id == user_id, Document.is_deleted.is_(False))
    ).one()
    row = db.get(UserStorage, user_id)
    if row is None:
        row = UserStorage(
            user_id=user_id,
            storage_used_bytes=0,
            storage_limit_bytes=DEFAULT_STORAGE_LIMIT,
            document_count=0,
        )
        db.add(row)
    row.storage_used_bytes = int(used or 0)
    row.document_count = int(count or 0)
    row.updated_at = utcnow()


def _out(doc: Document, category_name: str | None, reminders_sent: list[str] | None = None) -> DocumentOut:
    return DocumentOut(
        public_id=doc.public_id,
        name=doc.name,
        category=category_name,
        issue_date=doc.issue_date,
        expiry_date=doc.expiry_date,
        status=effective_status(doc.expiry_date, doc.status),
        days_until_expiry=days_until(doc.expiry_date),
        original_filename=doc.original_filename,
        file_type=doc.file_type,
        mime_type=doc.mime_type,
        file_size_bytes=int(doc.file_size_bytes or 0),
        checksum_sha256=doc.checksum_sha256,
        description=doc.description,
        created_at=doc.created_at,
        download_url=f"/api/documents/{doc.public_id}/download",
        reminders_sent=reminders_sent or [],
    )


def _category_map(db: Session) -> dict[int, str]:
    return {int(row.id): row.name for row in db.scalars(select(DocumentCategory))}


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(db: Session = Depends(get_db)) -> list[CategoryOut]:
    rows = db.scalars(
        select(DocumentCategory)
        .where(DocumentCategory.is_active.is_(True))
        .order_by(DocumentCategory.sort_order, DocumentCategory.id)
    )
    return [CategoryOut.model_validate(row) for row in rows]


@router.get("", response_model=DocumentListOut)
def list_documents(
    q: str | None = Query(default=None, max_length=120),
    category: str | None = Query(default=None, max_length=60),
    doc_status: str | None = Query(default=None, alias="status", pattern="^(valid|expiring|expired)$"),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentListOut:
    today = utcnow().date()
    conditions = [Document.owner_id == int(user.id), Document.is_deleted.is_(False)]
    if q:
        term = f"%{q.strip()}%"
        conditions.append(
            or_(
                Document.name.like(term),
                Document.original_filename.like(term),
                Document.description.like(term),
            )
        )
    if category:
        conditions.append(Document.category_id == select(DocumentCategory.id).where(DocumentCategory.slug == category).scalar_subquery())
    if doc_status == "valid":
        conditions.append(or_(Document.expiry_date.is_(None), Document.expiry_date > today + timedelta(days=EXPIRING_WINDOW_DAYS)))
    elif doc_status == "expiring":
        conditions.append(
            Document.expiry_date.is_not(None),
            Document.expiry_date >= today,
            Document.expiry_date <= today + timedelta(days=EXPIRING_WINDOW_DAYS),
        )
    elif doc_status == "expired":
        conditions.append(or_(Document.status == "expired", Document.expiry_date < today))

    total = int(
        db.scalar(select(func.count()).select_from(Document).where(*conditions)) or 0
    )
    rows = db.scalars(
        select(Document)
        .where(*conditions)
        .order_by(Document.created_at.desc(), Document.id.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    categories = _category_map(db)
    return DocumentListOut(
        documents=[_out(doc, categories.get(int(doc.category_id)) if doc.category_id else None) for doc in rows],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.post("", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
def upload_document(
    file: UploadFile = File(...),
    name: str = Form(default=""),
    category: str = Form(default=""),
    issue_date: date | None = Form(default=None),
    expiry_date: date | None = Form(default=None),
    description: str = Form(default=""),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentOut:
    if not storage.storage_ready():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Document storage is not configured yet. Add S3_BUCKET and the AWS keys to the environment.",
        )

    if expiry_date is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="An expiry date is required so DocVault can alert you before this document lapses.",
        )
    if issue_date and issue_date > expiry_date:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="The issue date cannot be after the expiry date.",
        )

    category_row = _category(db, _clean_text(category, 60))
    filename = _clean_filename(file.filename)
    if not filename or filename == "document":
        raise HTTPException(status_code=422, detail="The uploaded file needs a name.")

    payload = file.file.read(settings.max_upload_bytes + 1)
    if not payload:
        raise HTTPException(status_code=422, detail="The uploaded file is empty.")
    if len(payload) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Files must be {settings.max_upload_bytes // (1024 * 1024)} MB or smaller.",
        )

    file_type, mime_type = _detect_type(payload, filename)

    used = int(
        db.scalar(
            select(func.coalesce(func.sum(Document.file_size_bytes), 0)).where(
                Document.owner_id == int(user.id), Document.is_deleted.is_(False)
            )
        )
        or 0
    )
    storage_row = db.get(UserStorage, int(user.id))
    limit_bytes = (
        int(storage_row.storage_limit_bytes)
        if storage_row is not None and storage_row.storage_limit_bytes
        else DEFAULT_STORAGE_LIMIT
    )
    if used + len(payload) > limit_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="This upload would exceed your storage limit. Delete a document or upgrade your plan.",
        )

    display_name = _clean_text(name, 200) or Path(filename).stem[:200] or filename
    public_id = _new_public_id(db)
    key = storage.object_key(user.public_id, public_id)

    doc = Document(
        public_id=public_id,
        owner_id=int(user.id),
        category_id=int(category_row.id) if category_row else None,
        name=display_name,
        original_filename=filename,
        file_type=file_type,
        mime_type=mime_type,
        file_size_bytes=len(payload),
        storage_key=key,
        checksum_sha256=hashlib.sha256(payload).hexdigest(),
        issue_date=issue_date,
        expiry_date=expiry_date,
        status=effective_status(expiry_date, None),
        ocr_status="not_requested",
        description=_clean_text(description, 2000),
        is_deleted=False,
        created_at=utcnow(),
        updated_at=utcnow(),
    )
    db.add(doc)
    db.flush()

    try:
        ciphertext, iv = storage.seal(user.public_id, public_id, payload)
        storage.put_object(key, ciphertext)
    except storage.StorageNotConfigured as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except storage.StorageUnavailable as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    db.add(
        DocumentFile(
            document_id=int(doc.id),
            backend=settings.storage_backend,
            bucket=settings.s3_bucket if settings.storage_backend == "s3" else "local",
            object_key=key,
            algorithm="aes-256-gcm",
            iv=iv,
            content_length=len(ciphertext),
        )
    )
    _refresh_storage(db, int(user.id))
    try:
        db.commit()
    except Exception:
        db.rollback()
        storage.delete_object(key)
        raise
    db.refresh(doc)
    return _out(doc, category_row.name if category_row else None)


@router.get("/{public_id}", response_model=DocumentOut)
def get_document(
    public_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentOut:
    doc = db.scalar(
        select(Document).where(
            Document.public_id == public_id,
            Document.owner_id == int(user.id),
            Document.is_deleted.is_(False),
        )
    )
    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found.")
    category = db.get(DocumentCategory, int(doc.category_id)) if doc.category_id else None
    sent = list(
        db.scalars(
            select(DocumentReminder.kind).where(DocumentReminder.document_id == int(doc.id))
        )
    )
    return _out(doc, category.name if category else None, sent)


@router.get("/{public_id}/download")
def download_document(
    public_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    doc = db.scalar(
        select(Document).where(
            Document.public_id == public_id,
            Document.owner_id == int(user.id),
            Document.is_deleted.is_(False),
        )
    )
    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found.")
    stored = db.scalar(select(DocumentFile).where(DocumentFile.document_id == int(doc.id)))
    if stored is None:
        raise HTTPException(status_code=404, detail="The stored file is missing.")

    try:
        ciphertext = storage.get_object(stored.object_key)
        plaintext = storage.open_sealed(user.public_id, doc.public_id, ciphertext, stored.iv)
    except storage.StorageNotConfigured as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except storage.StorageUnavailable as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    filename = doc.original_filename or f"{doc.name}.{doc.file_type or 'bin'}"
    ascii_name = "".join(ch if 32 <= ord(ch) < 127 and ch not in '"\\' else "_" for ch in filename)
    headers = {
        "Content-Disposition": f"attachment; filename=\"{ascii_name}\"; filename*=UTF-8''{quote(filename)}",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
    }
    return Response(content=plaintext, media_type="application/octet-stream", headers=headers)


@router.delete("/{public_id}")
def delete_document(
    public_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    doc = db.scalar(
        select(Document).where(
            Document.public_id == public_id,
            Document.owner_id == int(user.id),
            Document.is_deleted.is_(False),
        )
    )
    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found.")
    doc.is_deleted = True
    doc.deleted_at = utcnow()
    doc.updated_at = utcnow()
    _refresh_storage(db, int(user.id))
    db.commit()
    return {"message": "Document moved to trash."}
