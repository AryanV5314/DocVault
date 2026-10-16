"""Pydantic schemas shared by the public and admin content APIs."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

PageStatus = Literal["draft", "published", "archived"]


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class PageMeta(ORMModel):
    id: int
    slug: str
    title: str
    meta_title: str | None = None
    meta_description: str | None = None
    og_image_url: str | None = None
    status: str
    published_at: datetime | None = None
    updated_at: datetime | None = None


class BlockOut(ORMModel):
    id: int
    page_slug: str
    section_key: str
    locale: str
    content: Any
    sort_order: int
    is_active: bool
    updated_at: datetime | None = None


class PageOut(PageMeta):
    blocks: list[BlockOut] = Field(default_factory=list)


class NavOut(ORMModel):
    id: int
    location: str
    parent_id: int | None = None
    label: str
    url: str
    open_in_new_tab: bool
    sort_order: int
    is_active: bool


class FeatureOut(ORMModel):
    id: int
    icon: str | None = None
    eyebrow: str | None = None
    title: str
    description: str | None = None
    sort_order: int
    is_active: bool


class FaqOut(ORMModel):
    id: int
    question: str
    answer: str
    sort_order: int
    is_active: bool


class PlanOut(ORMModel):
    id: int
    plan_key: str
    name: str
    description: str | None = None
    monthly_price: float
    yearly_price: float | None = None
    cta_label: str | None = None
    cta_url: str = "/signup"
    badge: str | None = None
    features: list[str] | None = None
    sort_order: int
    is_featured: bool
    is_active: bool


class CategoryOut(ORMModel):
    id: int
    name: str
    slug: str
    icon: str | None = None
    sort_order: int
    is_active: bool


class PageContentOut(BaseModel):
    page: PageMeta
    blocks: dict[str, Any]
    navigation: dict[str, list[NavOut]]


class LandingOut(PageContentOut):
    features: list[FeatureOut]
    faqs: list[FaqOut]
    plans: list[PlanOut]
    categories: list[CategoryOut]


class AdminOverview(BaseModel):
    pages: int
    blocks: int
    features: int
    faqs: int
    plans: int
    navigation: int
    categories: int
    database: str


class PlatformKpis(BaseModel):
    active_users: int
    active_users_delta_pct: float | None = None
    documents: int
    documents_this_month: int
    ocr_success_rate: float | None = None
    ocr_scanned: int
    monthly_revenue: float
    revenue_delta_pct: float | None = None
    paid_workspaces: int


class StorageHistoryPoint(BaseModel):
    month: str
    label: str
    documents_bytes: int
    ocr_bytes: int


class HeatmapCell(BaseModel):
    weekday: int
    slot: int
    level: int


class HealthRow(BaseModel):
    label: str
    value: str
    tone: Literal["green", "amber", "red", "plain"] = "plain"


class AttentionUser(BaseModel):
    id: int
    name: str
    email: str
    initials: str
    plan: str
    storage_used_bytes: int
    storage_limit_bytes: int
    document_count: int
    last_active_at: datetime | None = None
    reason: str
    action: str


class PlanUsage(BaseModel):
    key: str
    name: str
    monthly_price: float
    workspaces: int
    monthly_revenue: float
    share_pct: float


class PlatformOverview(BaseModel):
    kpis: PlatformKpis
    storage_history: list[StorageHistoryPoint]
    storage_used_bytes: int
    storage_capacity_bytes: int
    heatmap: list[HeatmapCell]
    heatmap_peak: str | None = None
    health: list[HealthRow]
    attention_users: list[AttentionUser]
    plans: list[PlanUsage]
    database: str


class PlanOption(BaseModel):
    key: str
    name: str


class AdminUserOut(BaseModel):
    id: int
    name: str
    email: str
    phone: str | None = None
    company: str | None = None
    job_title: str | None = None
    status: str
    plan: str
    plan_key: str
    subscription_status: str | None = None
    storage_used_bytes: int
    storage_limit_bytes: int
    document_count: int
    team_count: int
    email_verified: bool
    two_factor_enabled: bool
    last_login_at: datetime | None = None
    created_at: datetime | None = None


class AdminUserList(BaseModel):
    items: list[AdminUserOut]
    total: int
    page: int
    page_size: int
    counts: dict[str, int]
    plans: list[PlanOption]


class UserInviteIn(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    email: str = Field(min_length=5, max_length=190)

    @field_validator("email")
    @classmethod
    def _valid_email(cls, value: str) -> str:
        clean = value.strip().lower()
        local, _, domain = clean.partition("@")
        if not local or "." not in domain:
            raise ValueError("Enter a valid email address.")
        return clean


class AccessPermissionOut(BaseModel):
    key: str
    label: str
    description: str | None = None


class AccessRoleOut(BaseModel):
    id: int
    name: str
    description: str | None = None
    is_system: bool
    admin_count: int
    permissions: list[str]


class AccessAdminOut(BaseModel):
    id: int
    name: str
    email: str
    status: str
    role_id: int | None = None
    role_name: str | None = None
    two_factor_enabled: bool
    last_login_at: datetime | None = None
    created_at: datetime | None = None


class AccessCandidateOut(BaseModel):
    id: int
    name: str
    email: str
    status: str


class AccessSummaryOut(BaseModel):
    administrators: int
    super_admins: int
    mfa_coverage: float
    roles: int


class AdminAccessOut(BaseModel):
    admins: list[AccessAdminOut]
    roles: list[AccessRoleOut]
    permissions: list[AccessPermissionOut]
    candidates: list[AccessCandidateOut]
    summary: AccessSummaryOut


class AdminAssignIn(BaseModel):
    user_id: int
    role_id: int


class AdminRoleUpdateIn(BaseModel):
    role_id: int


class PageUpdate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    meta_title: str | None = Field(default=None, max_length=255)
    meta_description: str | None = Field(default=None, max_length=500)
    og_image_url: str | None = Field(default=None, max_length=500)
    status: PageStatus


class BlockUpsert(BaseModel):
    locale: str = Field(default="en", min_length=2, max_length=20)
    content: Any
    sort_order: int = 0
    is_active: bool = True


class FeatureIn(BaseModel):
    icon: str | None = Field(default=None, max_length=50)
    eyebrow: str | None = Field(default=None, max_length=100)
    title: str = Field(min_length=1, max_length=255)
    description: str | None = None
    sort_order: int = 0
    is_active: bool = True


class FaqIn(BaseModel):
    question: str = Field(min_length=1, max_length=255)
    answer: str = Field(min_length=1)
    sort_order: int = 0
    is_active: bool = True


class PlanIn(BaseModel):
    plan_key: str = Field(min_length=1, max_length=50)
    name: str = Field(min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=255)
    monthly_price: float = Field(default=0, ge=0)
    yearly_price: float | None = Field(default=None, ge=0)
    cta_label: str | None = Field(default=None, max_length=100)
    cta_url: str = Field(default="/signup", min_length=1, max_length=500)
    badge: str | None = Field(default=None, max_length=50)
    features: list[str] | None = None
    sort_order: int = 0
    is_featured: bool = False
    is_active: bool = True


class NavIn(BaseModel):
    location: str = Field(min_length=1, max_length=50)
    parent_id: int | None = None
    label: str = Field(min_length=1, max_length=100)
    url: str = Field(min_length=1, max_length=500)
    open_in_new_tab: bool = False
    sort_order: int = 0
    is_active: bool = True
