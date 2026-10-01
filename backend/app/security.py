"""Admin authentication for the write API."""

from __future__ import annotations

import secrets

from fastapi import Header, HTTPException, status

from .config import settings


def require_admin(
    x_admin_key: str | None = Header(default=None, alias="X-Admin-Key"),
    authorization: str | None = Header(default=None),
) -> None:
    """Validate the shared admin key.

    The key is intentionally supplied through an environment variable and is
    never stored in the database. It is suitable for an internal admin console
    sitting behind the gateway.
    """

    supplied = x_admin_key
    if not supplied and authorization:
        scheme, _, value = authorization.partition(" ")
        if scheme.lower() == "bearer":
            supplied = value.strip()

    if not supplied or not secrets.compare_digest(
        supplied.encode("utf-8"), settings.admin_api_key.encode("utf-8")
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="A valid admin key is required.",
            headers={"WWW-Authenticate": "X-Admin-Key"},
        )
