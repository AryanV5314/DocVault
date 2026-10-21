"""Admin content microservice entrypoint."""

from __future__ import annotations

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from shared.config import settings
from shared.database import get_db
from .routers.admin import router
from .routers.admin_access import router as access_router
from .routers.admin_users import router as users_router

app = FastAPI(
    title="DocVault Admin Content API",
    version="1.0.0",
    description="Admin CRUD API for landing pages, features, FAQs, plans and navigation.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_credentials="*" not in settings.cors_origins,      allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(router)
app.include_router(users_router)
app.include_router(access_router)


@app.get("/health", tags=["health"])
def health(db: Session = Depends(get_db)) -> dict[str, str]:
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:  # pragma: no cover - surfaced through the probe
        raise HTTPException(status_code=503, detail="Database is unavailable.") from exc
    return {"status": "ok", "service": "admin-api", "database": "connected"}
