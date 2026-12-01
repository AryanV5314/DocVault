"""Request/response models for document uploads."""

from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str
    is_custom: bool = False
    document_count: int = 0


class CategoryIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)

    @field_validator("name")
    @classmethod
    def _name(cls, value: str) -> str:
        name = " ".join((value or "").split())
        if not name:
            raise ValueError("Give the category a name.")
        return name


class CategoryUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=100)

    @field_validator("name")
    @classmethod
    def _name(cls, value: str) -> str:
        name = " ".join((value or "").split())
        if not name:
            raise ValueError("Give the category a name.")
        return name


class DocumentOut(BaseModel):
    public_id: str
    name: str
    category: str | None = None
    issue_date: date | None = None
    expiry_date: date | None = None
    status: str
    days_until_expiry: int | None = None
    original_filename: str | None = None
    file_type: str | None = None
    mime_type: str | None = None
    file_size_bytes: int
    checksum_sha256: str | None = None
    description: str | None = None
    created_at: datetime | None = None
    deleted_at: datetime | None = None
    purge_at: date | None = None
    download_url: str
    reminders_sent: list[str] = []


class DocumentUpdate(BaseModel):
    """Only fields present in the request body are changed."""

    name: str | None = Field(default=None, max_length=200)
    category: str | None = None
    issue_date: date | None = None
    expiry_date: date | None = None
    description: str | None = Field(default=None, max_length=2000)


class DocumentListOut(BaseModel):
    documents: list[DocumentOut]
    total: int
    limit: int
    offset: int


class DocumentExportIn(BaseModel):
    all: bool = False
    ids: list[str] = Field(default_factory=list)


class SearchResultOut(BaseModel):
    """One permission-scoped hit in the unified search palette."""

    id: str
    type: str
    title: str
    subtitle: str | None = None
    badge: str | None = None
    icon: str
    url: str
    # Facet metadata used by the Type / Category / Date / Tag / Expiry / Owner
    # chips in the search palette.
    file_type: str | None = None
    category: str | None = None
    date: str | None = None
    status: str | None = None
    owner: str | None = None
    tags: list[str] = []


class SearchGroupOut(BaseModel):
    key: str
    label: str
    items: list[SearchResultOut]


class SearchOut(BaseModel):
    query: str
    groups: list[SearchGroupOut]
    total: int


class StorageUsageOut(BaseModel):
    """Real byte totals behind the Storage & usage settings page."""

    documents_bytes: int
    versions_bytes: int
    ocr_bytes: int
    total_bytes: int
    document_count: int
    version_count: int
    ocr_documents: int


# ---------------------------------------------------------------------------
# Versions
# ---------------------------------------------------------------------------


class DocumentVersionOut(BaseModel):
    version_number: int
    is_current: bool
    content_length: int
    checksum_sha256: str | None = None
    original_filename: str | None = None
    file_type: str | None = None
    mime_type: str | None = None
    note: str | None = None
    created_at: datetime | None = None


class DocumentVersionListOut(BaseModel):
    document_public_id: str
    document_name: str
    versioning: str
    total: int
    versions: list[DocumentVersionOut]


class VersionOverviewItem(BaseModel):
    public_id: str
    name: str
    file_type: str | None = None
    version_count: int
    current_version: int
    current_size: int
    latest_at: datetime | None = None


# ---------------------------------------------------------------------------
# Share links
# ---------------------------------------------------------------------------

ShareAccessType = Literal["view", "download", "edit"]


class ShareCreate(BaseModel):
    document_public_id: str = Field(min_length=4, max_length=40)
    access_type: ShareAccessType = "view"
    allow_download: bool = False
    allow_print: bool = False
    password: str | None = Field(default=None, max_length=128)
    expires_in_hours: int | None = Field(default=None, ge=1, le=24 * 365)
    max_views: int | None = Field(default=None, ge=1, le=10000)

    @field_validator("password")
    @classmethod
    def _password(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip()
        if not trimmed:
            return None
        if len(trimmed) < 4:
            raise ValueError("A share password needs at least 4 characters.")
        return trimmed


class ShareUpdate(BaseModel):
    access_type: ShareAccessType | None = None
    allow_download: bool | None = None
    allow_print: bool | None = None
    password: str | None = Field(default=None, max_length=128)
    clear_password: bool = False
    expires_in_hours: int | None = Field(default=None, ge=1, le=24 * 365)
    never_expires: bool = False
    max_views: int | None = Field(default=None, ge=1, le=10000)

    @field_validator("password")
    @classmethod
    def _password(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip()
        if not trimmed:
            return None
        if len(trimmed) < 4:
            raise ValueError("A share password needs at least 4 characters.")
        return trimmed


class ShareOut(BaseModel):
    public_id: str
    document_public_id: str
    document_name: str
    document_file_type: str | None = None
    access_type: str
    allow_download: bool
    allow_print: bool
    has_password: bool
    status: str
    is_active: bool
    revoked_at: datetime | None = None
    expires_at: datetime | None = None
    max_views: int | None = None
    view_count: int
    download_count: int
    last_accessed_at: datetime | None = None
    created_at: datetime | None = None
    share_url: str


class ShareSummary(BaseModel):
    total: int
    active: int
    inactive: int
    expired: int
    revoked: int
    password_protected: int
    views: int
    downloads: int
    expiring_24h: int


class PublicShareOut(BaseModel):
    token: str
    status: str
    access_type: str
    allow_download: bool
    allow_print: bool
    requires_password: bool
    expires_at: datetime | None = None
    view_count: int
    max_views: int | None = None
    created_at: datetime | None = None
    document_name: str
    document_file_type: str | None = None
    document_mime_type: str | None = None
    original_filename: str | None = None
    document_size: int
    document_category: str | None = None
    owner_name: str


class UnlockIn(BaseModel):
    password: str = Field(min_length=1, max_length=128)


class UnlockOut(BaseModel):
    access_token: str
    expires_in: int


# ---------------------------------------------------------------------------
# Teams
# ---------------------------------------------------------------------------

TeamRole = Literal["owner", "admin", "editor", "viewer"]
TeamDocPermission = Literal["view", "edit", "manage"]


class TeamCreate(BaseModel):
    name: str = Field(min_length=1, max_length=150)

    @field_validator("name")
    @classmethod
    def _name(cls, value: str) -> str:
        name = " ".join((value or "").split())
        if not name:
            raise ValueError("Give the team a name.")
        return name


class TeamUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=150)


class TeamSummary(BaseModel):
    public_id: str
    name: str
    owner_name: str
    my_role: str
    member_count: int
    document_count: int
    storage_used_bytes: int = 0
    created_at: datetime | None = None


class TeamMemberOut(BaseModel):
    id: int
    user_public_id: str | None = None
    name: str
    email: str
    role: str
    status: str
    is_me: bool = False
    joined_at: datetime | None = None


class TeamDocumentMemberOut(BaseModel):
    member_id: int
    name: str
    email: str
    role: str
    permission: str


class TeamDocumentOut(BaseModel):
    document_public_id: str
    name: str
    file_type: str | None = None
    mime_type: str | None = None
    file_size_bytes: int = 0
    category: str | None = None
    owner_name: str
    shared_by_name: str | None = None
    is_owner: bool = False
    permission: str
    shared_with_everyone: bool = True
    shared_with: list[TeamDocumentMemberOut] = []
    comment_count: int = 0
    added_at: datetime | None = None


class PermissionRow(BaseModel):
    key: str
    action: str
    owner: bool
    admin: bool
    editor: bool
    viewer: bool


class TeamDetailOut(BaseModel):
    team: TeamSummary
    members: list[TeamMemberOut]
    documents: list[TeamDocumentOut]
    capabilities: dict[str, bool]
    permission_matrix: list[PermissionRow]


class InviteIn(BaseModel):
    email: str = Field(min_length=3, max_length=190)
    role: TeamRole = "viewer"

    @field_validator("email")
    @classmethod
    def _email(cls, value: str) -> str:
        email = (value or "").strip().lower()
        if "@" not in email or email.startswith("@") or email.endswith("@"):
            raise ValueError("Enter a valid email address.")
        return email


class MemberUpdate(BaseModel):
    role: TeamRole


class TeamDocumentMemberIn(BaseModel):
    member_id: int
    permission: TeamDocPermission = "view"


class TeamDocumentIn(BaseModel):
    document_public_id: str = Field(min_length=4, max_length=40)
    permission: TeamDocPermission = "view"
    # Omitted or empty = the whole team. Otherwise only these members see it.
    members: list[TeamDocumentMemberIn] | None = None


class TeamDocumentUpdate(BaseModel):
    permission: TeamDocPermission | None = None
    members: list[TeamDocumentMemberIn] | None = None


class TeamDocumentBulkItem(BaseModel):
    document_public_id: str = Field(min_length=4, max_length=40)
    permission: TeamDocPermission = "view"


class TeamDocumentsBulkIn(BaseModel):
    """Share several documents with the team in one request."""

    documents: list[TeamDocumentBulkItem] = Field(min_length=1, max_length=50)
    # Omitted or empty = the whole team. Otherwise only these members see them.
    members: list[TeamDocumentMemberIn] | None = None


# ---------------------------------------------------------------------------
# Comments
# ---------------------------------------------------------------------------


class CommentIn(BaseModel):
    body: str = Field(min_length=1, max_length=4000)

    @field_validator("body")
    @classmethod
    def _body(cls, value: str) -> str:
        body = (value or "").strip()
        if not body:
            raise ValueError("Write a comment first.")
        return body


class CommentOut(BaseModel):
    id: int
    body: str
    author_name: str
    author_initials: str
    author_public_id: str | None = None
    is_mine: bool = False
    can_delete: bool = False
    created_at: datetime | None = None
