"""Convenience entrypoint that exposes both content APIs on one port.

Docker Compose runs the two services separately. This module is useful for
local development when you want a single uvicorn process.
"""

from __future__ import annotations

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from .config import settings
from .database import get_db
from .routers.admin import router as admin_router
from .routers.admin_access import router as admin_access_router
from .routers.admin_users import router as admin_users_router
from .routers.public import router as public_router

app = FastAPI(title="DocVault Content Stack", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_credentials="*" not in settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(public_router)
app.include_router(admin_router)
app.include_router(admin_users_router)
app.include_router(admin_access_router)


@app.get("/health", tags=["health"])
def health(db: Session = Depends(get_db)) -> dict[str, str]:
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:  # pragma: no cover
        raise HTTPException(status_code=503, detail="Database is unavailable.") from exc
    return {"status": "ok", "service": "content-stack", "database": "connected"}
