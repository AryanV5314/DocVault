"""Local, permanent storage for profile avatars.

Images are written under AVATAR_DIR (a mounted, persistent volume in Docker) and
served back through the user API on the same origin, so the browser's CSP
`img-src 'self'` allows them without relaxing security headers.
"""

from __future__ import annotations

import os
import re
from pathlib import Path

from fastapi import HTTPException, UploadFile, status

BASE_DIR = Path(os.getenv("AVATAR_DIR", "/srv/avatars"))
MAX_BYTES = 5 * 1024 * 1024
ALLOWED_TYPES = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}
_FILENAME = re.compile(r"^[A-Za-z0-9_-]{1,60}\.(jpg|png|webp)$")
_SAFE = re.compile(r"[^A-Za-z0-9._-]")


def ensure_dir() -> None:
    BASE_DIR.mkdir(parents=True, exist_ok=True)


def validate_upload(upload: UploadFile) -> tuple[bytes, str]:
    """Read and validate an avatar upload, returning (bytes, extension)."""
    content_type = (upload.content_type or "").lower().split(";")[0].strip()
    extension = ALLOWED_TYPES.get(content_type)
    if not extension:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Use a JPG, PNG or WEBP image.",
        )

    # Sanitise the supplied name; it is only used as a display hint, the stored
    # name is always generated server-side.
    safe_name = _SAFE.sub("_", upload.filename or "avatar")[-80:] or "avatar"
    if not safe_name.lower().endswith(tuple(ALLOWED_TYPES.values())):
        safe_name += extension

    data = upload.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="The image must be 5 MB or smaller.",
        )
    if not data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The image is empty.",
        )
    if not _looks_like_image(data, content_type):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The file does not look like a valid image.",
        )
    return data, extension


def _looks_like_image(data: bytes, content_type: str) -> bool:
    if content_type == "image/png":
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if content_type == "image/webp":
        return data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    return data[:3] == b"\xff\xd8\xff"


def store(user_public_id: str, data: bytes, extension: str) -> tuple[str, str]:
    """Persist the image and return (stored filename, public URL)."""
    ensure_dir()
    safe_owner = _SAFE.sub("", user_public_id)[:32] or "user"
    from secrets import token_hex

    filename = f"{safe_owner}_{token_hex(8)}{extension}"
    (BASE_DIR / filename).write_bytes(data)
    return filename, f"/api/auth/avatar/{filename}"


def path_for(filename: str) -> Path | None:
    """Resolve a stored filename without allowing path traversal."""
    if not _FILENAME.fullmatch(filename):
        return None
    candidate = BASE_DIR / filename
    return candidate if candidate.is_file() else None


def remove(url: str | None) -> None:
    """Best-effort deletion of the file referenced by an old avatar URL."""
    if not url or "/api/auth/avatar/" not in url:
        return
    filename = url.rsplit("/", 1)[-1]
    path = path_for(filename)
    if path is not None:
        try:
            path.unlink()
        except OSError:
            pass
