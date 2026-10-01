"""Runtime configuration for the content microservices."""

from __future__ import annotations

import os
from dataclasses import dataclass


def _csv(value: str) -> tuple[str, ...]:
    return tuple(item.strip() for item in value.split(",") if item.strip())


@dataclass(frozen=True)
class Settings:
    database_url: str = os.getenv(
        "DATABASE_URL",
        "mysql+pymysql://docvault:docvault@127.0.0.1:3307/docvault?charset=utf8mb4",
    )
    admin_api_key: str = os.getenv("ADMIN_API_KEY", "docvault-admin-dev-key")
    cors_origins: tuple[str, ...] = _csv(
        os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:8080")
    )
    environment: str = os.getenv("APP_ENV", "development")
    content_locale: str = os.getenv("CONTENT_LOCALE", "en")


settings = Settings()
