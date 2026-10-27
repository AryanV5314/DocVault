"""Request/response models for document uploads."""

from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str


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
    download_url: str
    reminders_sent: list[str] = []


class DocumentListOut(BaseModel):
    documents: list[DocumentOut]
    total: int
    limit: int
    offset: int
