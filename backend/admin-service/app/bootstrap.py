"""Idempotent admin database bootstrap.

Runs on admin-api startup so an existing MySQL volume gets the admin settings
table, the section permissions and a first administrator account without a
manual migration.
"""

from __future__ import annotations

import secrets

from sqlalchemy import func, select, text

from shared.config import settings
from shared.database import SessionLocal, engine
from shared.models import (
    AdminRole,
    AdminRoleAssignment,
    AdminRolePermission,
    AdminSetting,
    User,
    UserStorage,
)
from shared.schema import ensure_user_type_column
from shared.security import hash_password, utcnow

from .permissions import PERMISSION_CATALOG, ROLE_DEFAULTS

DEFAULT_STORAGE_LIMIT = 30 * 1024**3

DEFAULT_SETTINGS: tuple[tuple[str, str, str, str, str], ...] = (
    ("default_region", "Default region", "Primary storage region for new vaults", "ap-south-1", "policy"),
    ("timezone", "Timezone", "Timezone used across the admin console", "IST (UTC +05:30)", "policy"),
    ("mfa_required", "MFA for administrators", "Require two-factor authentication for privileged accounts", "Disabled", "policy"),
    ("session_idle_timeout", "Session idle timeout", "Automatically end inactive admin sessions", "30 minutes", "policy"),
    ("failed_login_attempts", "Failed login attempts", "Lock after repeated failures", "5 attempts", "policy"),
    ("password_min_length", "Password minimum length", "Account password policy", "12 characters", "policy"),
    ("audit_retention_days", "Audit log retention", "Immutable event history retention", "365 days", "policy"),
    ("incident_alerts", "Service incident alerts", "Notify administrators about service incidents", "Enabled", "notification"),
    ("payment_failure_alerts", "Payment failure alerts", "Notify billing administrators about failed payments", "Enabled", "notification"),
    ("weekly_digest", "Weekly usage digest", "Delivery schedule for the weekly platform digest", "Monday 09:00 IST", "notification"),
)

# Every value an administrator may save for a setting. The admin console renders
# these as a dropdown and the API rejects anything else, so a typo such as
# "enable" can never replace "Enabled".
SETTING_OPTIONS: dict[str, tuple[str, ...]] = {
    "default_region": ("ap-south-1", "ap-south-2", "us-east-1", "eu-west-1", "ap-southeast-1"),
    "timezone": ("IST (UTC +05:30)", "UTC", "GST (UTC +04:00)", "SGT (UTC +08:00)", "EST (UTC -05:00)"),
    "mfa_required": ("Enabled", "Disabled"),
    "session_idle_timeout": ("15 minutes", "30 minutes", "60 minutes", "120 minutes"),
    "failed_login_attempts": ("3 attempts", "5 attempts", "10 attempts"),
    "password_min_length": ("8 characters", "12 characters", "16 characters"),
    "audit_retention_days": ("90 days", "180 days", "365 days", "730 days"),
    "incident_alerts": ("Enabled", "Disabled"),
    "payment_failure_alerts": ("Enabled", "Disabled"),
    "weekly_digest": ("Monday 09:00 IST", "Friday 17:00 IST", "Disabled"),
}


def _ensure_tables() -> None:
    with engine.begin() as connection:
        connection.execute(
            text(
                """
                CREATE TABLE IF NOT EXISTS admin_settings (
                  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
                  setting_key VARCHAR(100) NOT NULL UNIQUE,
                  label VARCHAR(150) NOT NULL,
                  description VARCHAR(255) NULL,
                  value VARCHAR(500) NOT NULL DEFAULT '',
                  category VARCHAR(30) NOT NULL DEFAULT 'policy',
                  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                    ON UPDATE CURRENT_TIMESTAMP
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
                  COLLATE=utf8mb4_unicode_ci
                """
            )
        )


def _ensure_roles(db) -> dict[str, AdminRole]:
    roles = {role.name: role for role in db.scalars(select(AdminRole))}
    for name, permissions in ROLE_DEFAULTS.items():
        role = roles.get(name)
        if role is None:
            role = AdminRole(
                name=name,
                description=f"{name} console access",
                is_system=name == "Super Admin",
            )
            db.add(role)
            db.flush()
            roles[name] = role

        existing = {
            str(key)
            for key in db.scalars(
                select(AdminRolePermission.permission_key).where(
                    AdminRolePermission.role_id == role.id,
                    AdminRolePermission.is_allowed.is_(True),
                )
            )
        }
        for permission in permissions:
            if permission not in existing:
                db.add(
                    AdminRolePermission(
                        role_id=role.id,
                        permission_key=permission,
                        is_allowed=True,
                    )
                )
    db.commit()
    return {name: role for name, role in roles.items()}


def _ensure_settings(db) -> None:
    existing = set(str(key) for key in db.scalars(select(AdminSetting.setting_key)))
    for key, label, description, value, category in DEFAULT_SETTINGS:
        if key in existing:
            continue
        db.add(
            AdminSetting(
                setting_key=key,
                label=label,
                description=description,
                value=value,
                category=category,
                updated_at=utcnow(),
            )
        )
    db.commit()


def _ensure_first_admin(db, roles: dict[str, AdminRole]) -> None:
    if int(db.scalar(select(func.count()).select_from(AdminRoleAssignment)) or 0) > 0:
        return

    email = settings.admin_email or "admin@docvault.local"
    user = db.scalar(select(User).where(User.email == email))
    now = utcnow()
    if user is None:
        user = User(
            public_id=secrets.token_hex(13).upper(),
            name="Platform Admin",
            email=email,
            user_type="admin",
            password_hash=hash_password(settings.admin_password),
            status="active",
            email_verified_at=now,
            two_factor_enabled=False,
            created_at=now,
            updated_at=now,
        )
        db.add(user)
        db.flush()
    elif not user.password_hash:
        user.password_hash = hash_password(settings.admin_password)
        user.email_verified_at = user.email_verified_at or now

    if user.status != "active":
        user.status = "active"
    user.user_type = "admin"
    user.deleted_at = None
    user.updated_at = now

    if db.get(UserStorage, user.id) is None:
        db.add(
            UserStorage(
                user_id=user.id,
                storage_used_bytes=0,
                storage_limit_bytes=DEFAULT_STORAGE_LIMIT,
                document_count=0,
            )
        )

    super_role = roles.get("Super Admin")
    if super_role is None:
        return
    db.add(AdminRoleAssignment(user_id=user.id, role_id=super_role.id))
    db.commit()


def _ensure_admin_types(db) -> None:
    """Keep the fixed type column aligned with administrator assignments."""

    assigned_ids = select(AdminRoleAssignment.user_id)
    users = list(db.scalars(select(User).where(User.id.in_(assigned_ids))))
    admin_email = settings.admin_email or "admin@docvault.local"
    bootstrap_user = db.scalar(select(User).where(User.email == admin_email))
    if bootstrap_user is not None and bootstrap_user not in users:
        users.append(bootstrap_user)
    changed = False
    for user in users:
        if user.user_type != "admin":
            user.user_type = "admin"
            changed = True
    if changed:
        db.commit()


def bootstrap_admin() -> None:
    _ensure_tables()
    ensure_user_type_column()
    db = SessionLocal()
    try:
        roles = _ensure_roles(db)
        _ensure_settings(db)
        _ensure_admin_types(db)
        _ensure_first_admin(db, roles)
    finally:
        db.close()


__all__ = ["bootstrap_admin", "PERMISSION_CATALOG"]
