"""Dashboard summary computed from this user's own rows.

The four headline metrics (documents, expiring soon, active share links and
storage) come straight from the database instead of the demo numbers the page
used to render. Every aggregate is filtered by owner_id = current user.
"""

from __future__ import annotations

from datetime import timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..auth_schemas import DashboardSummaryOut
from shared.database import get_db
from shared.models import Document, SharedLink, User, UserStorage
from shared.security import get_current_user, utcnow

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])

DEFAULT_STORAGE_LIMIT = 10 * 1024 * 1024 * 1024


def _count(db: Session, *conditions) -> int:
    return int(
        db.scalar(select(func.count()).select_from(Document).where(*conditions)) or 0
    )


@router.get("/summary", response_model=DashboardSummaryOut)
def summary(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardSummaryOut:
    uid = int(user.id)
    now = utcnow()
    today = now.date()
    live_docs = (Document.owner_id == uid, Document.is_deleted.is_(False))

    total = _count(db, *live_docs)
    added_this_week = _count(db, *live_docs, Document.created_at >= now - timedelta(days=7))
    expiring = _count(
        db,
        *live_docs,
        Document.status != "expired",
        Document.expiry_date.is_not(None),
        Document.expiry_date >= today,
        Document.expiry_date <= today + timedelta(days=30),
    )
    expired = _count(
        db,
        *live_docs,
        or_(
            Document.status == "expired",
            Document.expiry_date < today,
        ),
    )

    storage_used = int(
        db.scalar(
            select(func.coalesce(func.sum(Document.file_size_bytes), 0)).where(*live_docs)
        )
        or 0
    )
    storage_row = db.get(UserStorage, uid)
    storage_limit = (
        int(storage_row.storage_limit_bytes)
        if storage_row is not None and storage_row.storage_limit_bytes
        else DEFAULT_STORAGE_LIMIT
    )

    share_conditions = (
        SharedLink.created_by == uid,
        SharedLink.is_active.is_(True),
        SharedLink.revoked_at.is_(None),
        or_(SharedLink.expires_at.is_(None), SharedLink.expires_at > now),
    )
    active_shares = int(
        db.scalar(
            select(func.count()).select_from(SharedLink).where(*share_conditions)
        )
        or 0
    )
    shares_expiring_24h = int(
        db.scalar(
            select(func.count())
            .select_from(SharedLink)
            .where(
                *share_conditions,
                SharedLink.expires_at.is_not(None),
                SharedLink.expires_at <= now + timedelta(hours=24),
            )
        )
        or 0
    )

    last_activity = db.scalar(
        select(func.max(Document.created_at)).where(*live_docs)
    )

    return DashboardSummaryOut(
        documents_total=total,
        documents_added_this_week=added_this_week,
        expiring_in_30_days=expiring,
        documents_expired=expired,
        active_share_links=active_shares,
        shares_expiring_24h=shares_expiring_24h,
        storage_used_bytes=storage_used,
        storage_limit_bytes=storage_limit,
        storage_document_count=total,
        last_activity_at=last_activity,
    )
