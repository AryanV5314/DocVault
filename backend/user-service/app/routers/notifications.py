"""In-app notifications.

Team invitations are delivered here instead of email: the invited person
signs in and reads them on the Notifications page. Rows are written by the
document service when a team invite is created or claimed.
"""

from __future__ import annotations

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from shared.database import get_db
from shared.models import Notification, User
from shared.security import get_current_user

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


class NotificationOut(BaseModel):
    id: int
    kind: str
    title: str
    body: str | None = None
    link_url: str | None = None
    is_read: bool = False
    created_at: datetime | None = None


class NotificationListOut(BaseModel):
    items: list[NotificationOut]
    unread: int


def _out(row: Notification) -> NotificationOut:
    return NotificationOut(
        id=int(row.id),
        kind=row.kind,
        title=row.title,
        body=row.body,
        link_url=row.link_url,
        is_read=bool(row.is_read),
        created_at=row.created_at,
    )


@router.get("", response_model=NotificationListOut)
def list_notifications(
    limit: int = Query(default=50, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationListOut:
    rows = db.scalars(
        select(Notification)
        .where(Notification.user_id == int(user.id))
        .order_by(Notification.created_at.desc(), Notification.id.desc())
        .limit(limit)
    ).all()
    unread = int(
        db.scalar(
            select(func.count(Notification.id)).where(
                Notification.user_id == int(user.id),
                Notification.is_read.is_(False),
            )
        )
        or 0
    )
    return NotificationListOut(items=[_out(row) for row in rows], unread=unread)


@router.post("/read-all")
def mark_all_read(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict[str, int]:
    result = db.execute(
        update(Notification)
        .where(
            Notification.user_id == int(user.id),
            Notification.is_read.is_(False),
        )
        .values(is_read=True)
    )
    db.commit()
    return {"updated": int(result.rowcount or 0)}


@router.patch("/{notification_id}/read", response_model=NotificationOut)
def mark_read(
    notification_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationOut:
    row = db.scalar(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.user_id == int(user.id),
        )
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Notification not found.")
    row.is_read = True
    db.commit()
    db.refresh(row)
    return _out(row)
