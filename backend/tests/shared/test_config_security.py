"""Unit tests for shared.config production safety assertions."""

from __future__ import annotations

from shared.config import Settings


def test_production_rejects_shipped_defaults_on_public_domain() -> None:
    cfg = Settings(
        environment="production",
        frontend_base_url="https://vault.example.com",
        cors_origins=("https://vault.example.com",),
        jwt_secret="dev-insecure-jwt-secret-change-me",
        admin_api_key="docvault-admin-dev-key",
        admin_password="ChangeMe123!",
        session_cookie_secure=False,
    )
    problems = cfg.runtime_security_problems()
    assert len(problems) == 4
    assert any("JWT_SECRET" in p for p in problems)
    assert any("ADMIN_API_KEY" in p for p in problems)
    assert any("ADMIN_PASSWORD" in p for p in problems)
    assert any("SESSION_COOKIE_SECURE" in p for p in problems)


def test_production_rejects_localhost_cors_on_public_domain() -> None:
    cfg = Settings(
        environment="production",
        frontend_base_url="https://vault.example.com",
        cors_origins=("https://vault.example.com", "http://localhost:5173"),
        jwt_secret="x" * 48,
        admin_api_key="a" * 32,
        admin_password="StrongAdminPassword!2026",
        session_cookie_secure=True,
    )
    problems = cfg.runtime_security_problems()
    assert problems == ["CORS_ORIGINS still allows a local origin in production"]


def test_production_passes_with_hardened_settings() -> None:
    cfg = Settings(
        environment="production",
        frontend_base_url="https://vault.example.com",
        cors_origins=("https://vault.example.com",),
        jwt_secret="super-long-random-secret-key-at-least-32-chars",
        admin_api_key="super-long-admin-break-glass-key-value",
        admin_password="StrongAdminPassword!2026",
        session_cookie_secure=True,
    )
    assert cfg.runtime_security_problems() == []


def test_production_allows_localhost_demo_stack() -> None:
    cfg = Settings(
        environment="production",
        frontend_base_url="http://localhost:8080",
    )
    assert cfg.runtime_security_problems() == []


def test_admin_break_glass_requires_strong_non_default_key() -> None:
    assert not Settings(admin_api_key="").admin_break_glass_enabled
    assert not Settings(admin_api_key="docvault-admin-dev-key").admin_break_glass_enabled
    assert not Settings(admin_api_key="too-short-123456789").admin_break_glass_enabled
    assert Settings(admin_api_key="a-deliberately-strong-20plus-char-key").admin_break_glass_enabled
