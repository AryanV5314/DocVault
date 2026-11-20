"""Runtime configuration for the DocVault microservices."""

from __future__ import annotations

import os
from dataclasses import dataclass


def _csv(value: str) -> tuple[str, ...]:
    return tuple(item.strip() for item in value.split(",") if item.strip())


def _bool(value: str | None, default: bool = False) -> bool:
    if value is None or value == "":
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    database_url: str = os.getenv(
        "DATABASE_URL",
        "mysql+pymysql://docvault:docvault@127.0.0.1:3307/docvault?charset=utf8mb4",
    )
    admin_api_key: str = os.getenv("ADMIN_API_KEY", "docvault-admin-dev-key")
    admin_email: str = os.getenv("ADMIN_EMAIL", "admin@docvault.local").strip().lower()
    admin_password: str = os.getenv("ADMIN_PASSWORD", "ChangeMe123!")
    cors_origins: tuple[str, ...] = _csv(
        os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:8080")
    )
    environment: str = os.getenv("APP_ENV", "development")
    content_locale: str = os.getenv("CONTENT_LOCALE", "en")

    # --- session / token configuration -----------------------------------
    jwt_secret: str = os.getenv("JWT_SECRET", "dev-insecure-jwt-secret-change-me")
    jwt_issuer: str = os.getenv("JWT_ISSUER", "docvault-user-api")
    access_token_ttl_minutes: int = int(os.getenv("ACCESS_TOKEN_TTL_MINUTES", "120"))
    session_cookie_name: str = os.getenv("SESSION_COOKIE_NAME", "dv_session")
    session_cookie_secure: bool = _bool(os.getenv("SESSION_COOKIE_SECURE"), False)
    session_cookie_samesite: str = os.getenv("SESSION_COOKIE_SAMESITE", "lax")

    # --- one-time codes ---------------------------------------------------
    otp_ttl_seconds: int = int(os.getenv("OTP_TTL_SECONDS", "60"))
    otp_max_attempts: int = int(os.getenv("OTP_MAX_ATTEMPTS", "5"))
    password_reset_ttl_minutes: int = int(os.getenv("PASSWORD_RESET_TTL_MINUTES", "30"))
    captcha_ttl_seconds: int = int(os.getenv("CAPTCHA_TTL_SECONDS", "300"))
    login_otp_required: bool = _bool(os.getenv("LOGIN_OTP_REQUIRED"), True)
    max_login_attempts: int = int(os.getenv("MAX_LOGIN_ATTEMPTS", "5"))
    login_lockout_minutes: int = int(os.getenv("LOGIN_LOCKOUT_MINUTES", "15"))

    # --- email delivery ---------------------------------------------------
    # EMAIL_PROVIDER: gmail | ses | smtp | console
    # Gmail uses an app password (smtp.gmail.com:587 + STARTTLS).
    # AWS SES swaps only the credentials/host: EMAIL_PROVIDER=ses and the SES
    # SMTP username/password. No code change is needed later.
    email_provider: str = os.getenv("EMAIL_PROVIDER", "gmail").strip().lower()
    smtp_host: str = os.getenv("SMTP_HOST", "")
    smtp_port: int = int(os.getenv("SMTP_PORT", "587"))
    smtp_username: str = os.getenv("SMTP_USERNAME", "")
    smtp_password: str = os.getenv("SMTP_PASSWORD", "")
    smtp_from_email: str = os.getenv("SMTP_FROM_EMAIL", "")
    smtp_from_name: str = os.getenv("SMTP_FROM_NAME", "DocVault")
    smtp_use_tls: bool = _bool(os.getenv("SMTP_USE_TLS"), True)
    smtp_use_ssl: bool = _bool(os.getenv("SMTP_USE_SSL"), False)
    smtp_timeout_seconds: int = int(os.getenv("SMTP_TIMEOUT_SECONDS", "15"))
    aws_region: str = os.getenv("AWS_REGION", "ap-south-1")

    # --- document storage ------------------------------------------------
    # Documents are encrypted with AES-256-GCM before they leave this service;
    # S3 only ever holds ciphertext. Keys never travel to the browser.
    # STORAGE_BACKEND=s3 in every real environment; `local` exists only so the
    # upload flow can be exercised without cloud credentials.
    storage_backend: str = os.getenv("STORAGE_BACKEND", "s3").strip().lower()
    s3_bucket: str = os.getenv("S3_BUCKET", "")
    s3_region: str = os.getenv("S3_REGION", os.getenv("AWS_REGION", "ap-south-1"))
    aws_access_key_id: str = os.getenv("AWS_ACCESS_KEY_ID", "")
    aws_secret_access_key: str = os.getenv("AWS_SECRET_ACCESS_KEY", "")
    document_encryption_key: str = os.getenv("DOCUMENT_ENCRYPTION_KEY", "")
    document_local_dir: str = os.getenv("DOCUMENT_LOCAL_DIR", "/srv/storage")
    max_upload_bytes: int = int(os.getenv("MAX_UPLOAD_MB", "25")) * 1024 * 1024
    # Bucket versioning is switched on at startup so every replacement keeps a
    # recoverable S3 object version. Set to false only to opt out deliberately.
    document_versioning_enabled: bool = _bool(
        os.getenv("DOCUMENT_VERSIONING_ENABLED"), True
    )
    share_access_token_minutes: int = int(
        os.getenv("SHARE_ACCESS_TOKEN_MINUTES", "120")
    )

    # --- expiry reminders -------------------------------------------------
    expiry_reminders_enabled: bool = _bool(os.getenv("EXPIRY_REMINDERS_ENABLED"), True)
    reminder_check_seconds: int = int(os.getenv("REMINDER_CHECK_SECONDS", "3600"))

    # --- product links ----------------------------------------------------
    frontend_base_url: str = os.getenv("FRONTEND_BASE_URL", "http://localhost:8080")
    support_email: str = os.getenv("SUPPORT_EMAIL", "support@docvault.app")

    # --- hardening --------------------------------------------------------
    require_csrf_header: bool = _bool(os.getenv("REQUIRE_CSRF_HEADER"), True)
    hsts_enabled: bool = _bool(os.getenv("HSTS_ENABLED"), False)


settings = Settings()
