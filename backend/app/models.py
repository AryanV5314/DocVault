"""ORM models for the content-managed tables in mysql.sql."""

from __future__ import annotations

from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    Column,
    Date,
    DateTime,
    Integer,
    Numeric,
    String,
    Text,
    text,
)
from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    pass


class SitePage(Base):
    __tablename__ = "site_pages"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    slug = Column(String(150), nullable=False, unique=True)
    title = Column(String(255), nullable=False)
    meta_title = Column(String(255))
    meta_description = Column(String(500))
    og_image_url = Column(String(500))
    status = Column(String(20), nullable=False, default="draft")
    published_at = Column(DateTime)
    updated_at = Column(DateTime, server_default=text("CURRENT_TIMESTAMP"))


class SiteContentBlock(Base):
    __tablename__ = "site_content_blocks"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    page_slug = Column(String(150), nullable=False)
    section_key = Column(String(100), nullable=False)
    locale = Column(String(20), nullable=False, default="en")
    content = Column(JSON, nullable=False)
    sort_order = Column(Integer, nullable=False, default=0)
    is_active = Column(Boolean, nullable=False, default=True)
    updated_at = Column(DateTime, server_default=text("CURRENT_TIMESTAMP"))


class SiteNavigation(Base):
    __tablename__ = "site_navigation"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    location = Column(String(50), nullable=False)
    parent_id = Column(BigInteger)
    label = Column(String(100), nullable=False)
    url = Column(String(500), nullable=False)
    open_in_new_tab = Column(Boolean, nullable=False, default=False)
    sort_order = Column(Integer, nullable=False, default=0)
    is_active = Column(Boolean, nullable=False, default=True)


class LandingFeature(Base):
    __tablename__ = "landing_features"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    icon = Column(String(50))
    eyebrow = Column(String(100))
    title = Column(String(255), nullable=False)
    description = Column(Text)
    sort_order = Column(Integer, nullable=False, default=0)
    is_active = Column(Boolean, nullable=False, default=True)


class LandingFaq(Base):
    __tablename__ = "landing_faqs"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    question = Column(String(255), nullable=False)
    answer = Column(Text, nullable=False)
    sort_order = Column(Integer, nullable=False, default=0)
    is_active = Column(Boolean, nullable=False, default=True)


class PublicPlan(Base):
    __tablename__ = "plans_public"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    plan_key = Column(String(50), nullable=False, unique=True)
    name = Column(String(100), nullable=False)
    description = Column(String(255))
    monthly_price = Column(Numeric(10, 2), nullable=False, default=0)
    yearly_price = Column(Numeric(10, 2))
    cta_label = Column(String(100))
    cta_url = Column(String(500), nullable=False, default="/signup")
    badge = Column(String(50))
    features = Column(JSON)
    sort_order = Column(Integer, nullable=False, default=0)
    is_featured = Column(Boolean, nullable=False, default=False)
    is_active = Column(Boolean, nullable=False, default=True)


class DocumentCategory(Base):
    __tablename__ = "document_categories"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    parent_id = Column(BigInteger)
    name = Column(String(100), nullable=False)
    slug = Column(String(100), nullable=False, unique=True)
    icon = Column(String(50))
    sort_order = Column(Integer, nullable=False, default=0)
    is_active = Column(Boolean, nullable=False, default=True)


# ---------------------------------------------------------------------------
# Platform tables read by the admin overview. These are read-only here; the
# product services own the writes.
# ---------------------------------------------------------------------------


class User(Base):
    __tablename__ = "users"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    public_id = Column(String(26), nullable=False, unique=True)
    name = Column(String(150), nullable=False)
    email = Column(String(190), nullable=False, unique=True)
    phone = Column(String(40))
    company = Column(String(150))
    job_title = Column(String(150))
    status = Column(String(20), nullable=False, default="active")
    email_verified_at = Column(DateTime)
    two_factor_enabled = Column(Boolean, nullable=False, default=False)
    last_login_at = Column(DateTime)
    created_at = Column(DateTime)
    deleted_at = Column(DateTime)


class UserStorage(Base):
    __tablename__ = "user_storage"

    user_id = Column(BigInteger, primary_key=True)
    storage_used_bytes = Column(BigInteger, nullable=False, default=0)
    storage_limit_bytes = Column(BigInteger, nullable=False, default=0)
    document_count = Column(Integer, nullable=False, default=0)
    updated_at = Column(DateTime, server_default=text("CURRENT_TIMESTAMP"))


class Document(Base):
    __tablename__ = "documents"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    owner_id = Column(BigInteger, nullable=False)
    name = Column(String(255), nullable=False)
    file_size_bytes = Column(BigInteger, nullable=False, default=0)
    status = Column(String(20), nullable=False, default="valid")
    ocr_status = Column(String(20), nullable=False, default="not_requested")
    is_deleted = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime)


class Plan(Base):
    __tablename__ = "plans"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    code = Column(String(50), nullable=False, unique=True)
    name = Column(String(100), nullable=False)
    monthly_price = Column(Numeric(10, 2), nullable=False, default=0)
    yearly_price = Column(Numeric(10, 2), nullable=False, default=0)
    currency = Column(String(3), nullable=False, default="INR")
    is_active = Column(Boolean, nullable=False, default=True)
    sort_order = Column(Integer, nullable=False, default=0)


class TeamMember(Base):
    __tablename__ = "team_members"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    team_id = Column(BigInteger, nullable=False)
    user_id = Column(BigInteger)
    role = Column(String(20), nullable=False)
    status = Column(String(20), nullable=False, default="active")


class Subscription(Base):
    __tablename__ = "subscriptions"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    user_id = Column(BigInteger, nullable=False)
    plan_id = Column(BigInteger, nullable=False)
    status = Column(String(20), nullable=False, default="active")
    billing_cycle = Column(String(20), nullable=False, default="monthly")
    amount = Column(Numeric(10, 2), nullable=False)
    currency = Column(String(3), nullable=False, default="INR")
    starts_at = Column(DateTime)
    renews_at = Column(DateTime)


class Invoice(Base):
    __tablename__ = "invoices"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    user_id = Column(BigInteger, nullable=False)
    amount = Column(Numeric(10, 2), nullable=False)
    tax_amount = Column(Numeric(10, 2), nullable=False, default=0)
    currency = Column(String(3), nullable=False, default="INR")
    status = Column(String(20), nullable=False, default="open")
    billing_date = Column(Date, nullable=False)
    paid_at = Column(DateTime)


class AuditEvent(Base):
    __tablename__ = "audit_events"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    user_id = Column(BigInteger)
    action = Column(String(100), nullable=False)
    outcome = Column(String(20), nullable=False, default="success")
    occurred_at = Column(DateTime)


class StorageClass(Base):
    __tablename__ = "storage_classes"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    class_key = Column(String(100), nullable=False, unique=True)
    name = Column(String(150), nullable=False)
    used_bytes = Column(BigInteger, nullable=False, default=0)
    capacity_bytes = Column(BigInteger, nullable=False, default=0)


class StorageHealthCheck(Base):
    __tablename__ = "storage_health_checks"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    check_key = Column(String(100), nullable=False, unique=True)
    label = Column(String(150), nullable=False)
    status_value = Column(String(100), nullable=False)
    status_type = Column(String(20), nullable=False, default="ok")
    checked_at = Column(DateTime)


class BackgroundQueue(Base):
    __tablename__ = "system_background_queues"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    queue_key = Column(String(100), nullable=False, unique=True)
    queue_name = Column(String(150), nullable=False)
    queued_jobs = Column(BigInteger, nullable=False, default=0)
    processing_jobs = Column(BigInteger, nullable=False, default=0)
    failed_jobs = Column(BigInteger, nullable=False, default=0)
    utilization_percent = Column(Numeric(5, 2), nullable=False, default=0)


class ServiceHealth(Base):
    __tablename__ = "service_health"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    service_key = Column(String(100), nullable=False, unique=True)
    service_name = Column(String(150), nullable=False)
    status = Column(String(20), nullable=False, default="operational")
    latency_ms = Column(Integer)
    uptime_percent = Column(Numeric(5, 3))
    last_checked_at = Column(DateTime)


class AdminRole(Base):
    __tablename__ = "admin_roles"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    name = Column(String(100), nullable=False, unique=True)
    description = Column(String(255))
    is_system = Column(Boolean, nullable=False, default=False)


class AdminRoleAssignment(Base):
    __tablename__ = "admin_role_assignments"

    user_id = Column(BigInteger, primary_key=True)
    role_id = Column(BigInteger, primary_key=True)


class AdminRolePermission(Base):
    __tablename__ = "admin_role_permissions"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    role_id = Column(BigInteger, nullable=False)
    permission_key = Column(String(100), nullable=False)
    is_allowed = Column(Boolean, nullable=False, default=True)


class AdminStorageHistory(Base):
    __tablename__ = "admin_storage_history"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    record_date = Column(Date, nullable=False)
    standard_documents_bytes = Column(BigInteger, nullable=False, default=0)
    ocr_derivatives_bytes = Column(BigInteger, nullable=False, default=0)


class AdminActivityHeatmap(Base):
    __tablename__ = "admin_activity_heatmap"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    activity_date = Column(Date, nullable=False)
    hour_slot = Column(Integer, nullable=False)
    activity_level = Column(Integer, nullable=False, default=0)
