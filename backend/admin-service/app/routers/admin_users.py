"""Admin users API: filtered account list, CSV export and invitations."""

from __future__ import annotations

import csv
import io
import secrets
from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy import delete, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from shared.audit import client_ip, log_audit, user_agent
from shared.database import get_db
from shared.models import (
    AdminRole,
    AdminRoleAssignment,
    Plan,
    Subscription,
    User,
    UserStorage,
)
from shared.schemas import (
    AdminUserList,
    AdminUserOut,
    AdminUserStatusIn,
    PlanOption,
    UserInviteIn,
)
from shared.security import utcnow
from ..auth import AdminContext, get_admin_context, require_permission

router = APIRouter(
    prefix="/api/admin/users",
    tags=["admin-users"],
    dependencies=[Depends(require_permission("users.manage"))],
)

UserCategory = Literal["all", "active", "pending", "suspended", "at_risk"]
UserSort = Literal["recent", "name", "storage", "documents"]

DEFAULT_STORAGE_LIMIT = 30 * 1024**3
ACTIVE_SUBSCRIPTION_STATUSES = ("active", "trialing")


def _plan_user_ids(plan_key: str):
    return (
        select(Subscription.user_id)
        .join(Plan, Plan.id == Subscription.plan_id)
        .where(
            Plan.plan_key == plan_key,
            Subscription.status.in_(ACTIVE_SUBSCRIPTION_STATUSES),
        )
    )


def _at_risk_condition():
    return or_(
        (
            (UserStorage.storage_limit_bytes > 0)
            & (
                UserStorage.storage_used_bytes * 100
                >= UserStorage.storage_limit_bytes * 90
            )
        ),
        User.id.in_(
            select(Subscription.user_id).where(Subscription.status == "past_due")
        ),
    )


def _apply_filters(
    stmt,
    *,
    q: str | None,
    status_value: str | None,
    plan_key: str | None,
    category: UserCategory,
):
    stmt = stmt.where(User.deleted_at.is_(None), User.status != "deleted")

    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                User.name.ilike(pattern),
                User.email.ilike(pattern),
                User.company.ilike(pattern),
            )
        )

    if status_value:
        stmt = stmt.where(User.status == status_value)

    if plan_key:
        if plan_key == "free":
            stmt = stmt.where(
                User.id.not_in(
                    select(Subscription.user_id).where(
                        Subscription.status.in_(ACTIVE_SUBSCRIPTION_STATUSES)
                    )
                )
            )
        else:
            stmt = stmt.where(User.id.in_(_plan_user_ids(plan_key)))

    if category == "active":
        stmt = stmt.where(User.status == "active")
    elif category == "pending":
        stmt = stmt.where(User.status == "pending")
    elif category == "suspended":
        stmt = stmt.where(User.status == "suspended")
    elif category == "at_risk":
        stmt = stmt.where(_at_risk_condition())

    return stmt


def _count_users(
    db: Session,
    *,
    q: str | None = None,
    plan_key: str | None = None,
    status_value: str | None = None,
    category: UserCategory = "all",
) -> int:
    stmt = _apply_filters(
        select(User).outerjoin(UserStorage, UserStorage.user_id == User.id),
        q=q,
        status_value=status_value,
        plan_key=plan_key,
        category=category,
    )
    return int(db.scalar(select(func.count()).select_from(stmt.subquery())) or 0)


def _hydrate(db: Session, users: list[User]) -> list[AdminUserOut]:
    if not users:
        return []

    user_ids = [int(user.id) for user in users]
    storages = {
        int(storage.user_id): storage
        for storage in db.scalars(
            select(UserStorage).where(UserStorage.user_id.in_(user_ids))
        )
    }
    subscriptions: dict[int, tuple[str, str, str]] = {}
    for user_id, plan_name, plan_code, sub_status in db.execute(
        select(
            Subscription.user_id,
            Plan.name,
            Plan.plan_key,
            Subscription.status,
        )
        .join(Plan, Plan.id == Subscription.plan_id)
        .where(
            Subscription.user_id.in_(user_ids),
            Subscription.status.in_((*ACTIVE_SUBSCRIPTION_STATUSES, "past_due")),
        )
        .order_by(Subscription.id.desc())
    ).all():
        subscriptions.setdefault(int(user_id), (plan_name, plan_code, sub_status))
    # Team workspaces are not part of this release, so no membership rows exist.
    team_counts: dict[int, int] = {}

    result: list[AdminUserOut] = []
    for user in users:
        storage = storages.get(int(user.id))
        plan_name, plan_code, sub_status = subscriptions.get(
            int(user.id), ("Free", "free", None)
        )
        result.append(
            AdminUserOut(
                id=int(user.id),
                name=user.name,
                email=user.email,
                phone=user.phone,
                company=user.company,
                job_title=user.job_title,
                status=user.status,
                plan=plan_name,
                plan_key=plan_code,
                subscription_status=sub_status,
                storage_used_bytes=int(storage.storage_used_bytes) if storage else 0,
                storage_limit_bytes=int(storage.storage_limit_bytes) if storage else 0,
                document_count=int(storage.document_count) if storage else 0,
                team_count=team_counts.get(int(user.id), 0),
                email_verified=user.email_verified_at is not None,
                two_factor_enabled=bool(user.two_factor_enabled),
                account_type=getattr(user, "user_type", "customer"),
                last_login_at=user.last_login_at,
                created_at=user.created_at,
            )
        )
    return result


def _ordered_users(
    db: Session,
    stmt,
    sort: UserSort,
    *,
    limit: int | None = None,
    offset: int | None = None,
) -> list[User]:
    if sort == "name":
        stmt = stmt.order_by(User.name.asc(), User.id.asc())
    elif sort == "storage":
        stmt = stmt.order_by(
            func.coalesce(UserStorage.storage_used_bytes, 0).desc(), User.id.desc()
        )
    elif sort == "documents":
        stmt = stmt.order_by(
            func.coalesce(UserStorage.document_count, 0).desc(), User.id.desc()
        )
    else:
        stmt = stmt.order_by(User.created_at.desc(), User.id.desc())
    if offset is not None:
        stmt = stmt.offset(offset)
    if limit is not None:
        stmt = stmt.limit(limit)
    return list(db.scalars(stmt))


@router.get("", response_model=AdminUserList)
def list_users(
    q: str | None = Query(default=None, max_length=190),
    status_value: str | None = Query(default=None, alias="status"),
    plan_key: str | None = Query(default=None, alias="plan"),
    category: UserCategory = "all",
    sort: UserSort = "recent",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
) -> AdminUserList:
    base = _apply_filters(
        select(User).outerjoin(UserStorage, UserStorage.user_id == User.id),
        q=q,
        status_value=status_value,
        plan_key=plan_key,
        category=category,
    )
    total = int(db.scalar(select(func.count()).select_from(base.subquery())) or 0)
    page_users = _ordered_users(
        db,
        base,
        sort,
        limit=page_size,
        offset=(page - 1) * page_size,
    )

    plans = [
        PlanOption(key=plan.plan_key, name=plan.name)
        for plan in db.scalars(select(Plan).order_by(Plan.sort_order, Plan.id))
    ]
    counts = {
        "all": _count_users(db, q=q, plan_key=plan_key),
        "active": _count_users(db, q=q, plan_key=plan_key, category="active"),
        "pending": _count_users(db, q=q, plan_key=plan_key, category="pending"),
        "suspended": _count_users(db, q=q, plan_key=plan_key, category="suspended"),
        "at_risk": _count_users(db, q=q, plan_key=plan_key, category="at_risk"),
    }

    return AdminUserList(
        items=_hydrate(db, page_users),
        total=total,
        page=page,
        page_size=page_size,
        counts=counts,
        plans=plans,
    )


@router.get("/export")
def export_users(
    q: str | None = Query(default=None, max_length=190),
    status_value: str | None = Query(default=None, alias="status"),
    plan_key: str | None = Query(default=None, alias="plan"),
    category: UserCategory = "all",
    sort: UserSort = "name",
    db: Session = Depends(get_db),
) -> Response:
    users = _hydrate(
        db,
        _ordered_users(
            db,
            _apply_filters(
                select(User).outerjoin(
                    UserStorage, UserStorage.user_id == User.id
                ),
                q=q,
                status_value=status_value,
                plan_key=plan_key,
                category=category,
            ),
            sort,
        ),
    )

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        [
            "Name",
            "Email",
            "Phone",
            "Company",
            "Job title",
            "Status",
            "Plan",
            "Subscription status",
            "Storage used (GB)",
            "Storage limit (GB)",
            "Documents",
            "Teams",
            "Email verified",
            "Two-factor",
            "Last login",
            "Joined",
        ]
    )
    for user in users:
        writer.writerow(
            [
                user.name,
                user.email,
                user.phone or "",
                user.company or "",
                user.job_title or "",
                user.status,
                user.plan,
                user.subscription_status or "",
                round(user.storage_used_bytes / 1024**3, 2),
                round(user.storage_limit_bytes / 1024**3, 2),
                user.document_count,
                user.team_count,
                "yes" if user.email_verified else "no",
                "yes" if user.two_factor_enabled else "no",
                user.last_login_at.isoformat() if user.last_login_at else "",
                user.created_at.isoformat() if user.created_at else "",
            ]
        )

    filename = f"docvault-users-{datetime.utcnow().strftime('%Y%m%d-%H%M')}.csv"
    return Response(
        content=buffer.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/invite", response_model=AdminUserOut, status_code=status.HTTP_201_CREATED)
def invite_user(
    payload: UserInviteIn, db: Session = Depends(get_db)
) -> AdminUserOut:
    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with that email already exists.",
        )

    if payload.account_type == "admin":
        role = None
        if payload.role_id is not None:
            role = db.get(AdminRole, int(payload.role_id))
            if role is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Role {payload.role_id} was not found.",
                )
        else:
            role = db.scalar(
                select(AdminRole).where(AdminRole.name == "Support Admin")
            ) or db.scalar(select(AdminRole).where(AdminRole.name == "Super Admin"))
        if role is None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="No administrator role is available yet. Start the admin service first.",
            )
    else:
        role = None
        if payload.email.endswith(".local"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The .local domain is reserved for administrator accounts.",
            )

    user = User(
        public_id=secrets.token_hex(13).upper(),
        name=payload.name.strip(),
        email=payload.email,
        user_type="admin" if payload.account_type == "admin" else "customer",
        status="pending",
        two_factor_enabled=False,
        created_at=datetime.utcnow(),
    )
    db.add(user)
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with that email already exists.",
        ) from exc

    if role is not None:
        db.add(AdminRoleAssignment(user_id=int(user.id), role_id=int(role.id)))

    db.add(
        UserStorage(
            user_id=user.id,
            storage_used_bytes=0,
            storage_limit_bytes=DEFAULT_STORAGE_LIMIT,
            document_count=0,
        )
    )
    db.commit()
    db.refresh(user)
    return _hydrate(db, [user])[0]


@router.patch("/{user_id}/status", response_model=AdminUserOut)
def set_user_status(
    user_id: int,
    payload: AdminUserStatusIn,
    request: Request,
    context: AdminContext = Depends(get_admin_context),
    db: Session = Depends(get_db),
) -> AdminUserOut:
    user = db.scalar(
        select(User).where(User.id == user_id, User.deleted_at.is_(None))
    )
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Account {user_id} was not found.",
        )
    if payload.status == "suspended" and db.scalar(
        select(AdminRoleAssignment.user_id).where(
            AdminRoleAssignment.user_id == user_id
        )
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Remove this account's administrator access before suspending it.",
        )
    user.status = payload.status
    user.updated_at = utcnow()
    log_audit(
        db,
        actor_id=int(context.user.id) if context.user else None,
        action=f"admin.user_{'suspended' if payload.status == 'suspended' else 'reactivated'}",
        ip=client_ip(request),
        ua=user_agent(request),
        target_type="user",
        target_id=str(user.public_id),
        target_label=user.name,
    )
    db.commit()
    db.refresh(user)
    return _hydrate(db, [user])[0]


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(user_id: int, db: Session = Depends(get_db)) -> Response:
    """Soft-delete an account and revoke any administrator role.

    The row stays in MySQL so storage, billing and audit history remain intact,
    but the account disappears from the console and can no longer sign in.
    """

    user = db.scalar(
        select(User).where(User.id == user_id, User.deleted_at.is_(None))
    )
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Account {user_id} was not found.",
        )

    user.status = "deleted"
    user.deleted_at = datetime.utcnow()
    db.execute(
        delete(AdminRoleAssignment).where(
            AdminRoleAssignment.user_id == user_id
        )
    )
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
