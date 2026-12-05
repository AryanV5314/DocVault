"""Admin content microservice entrypoint."""

from __future__ import annotations

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from prometheus_fastapi_instrumentator import Instrumentator
from sqlalchemy import text
from sqlalchemy.orm import Session

from shared.config import settings
from shared.database import get_db
from .audit_retention import start_retention_job
from .auth import router as auth_router
from .bootstrap import bootstrap_admin
from .routers.admin import overview_router, router
from .routers.admin_access import router as access_router
from .routers.admin_contact import router as contact_router
from .routers.admin_ops import (
    audit_router,
    billing_router,
    health_router,
    settings_router,
    storage_router,
    system_router,
)
from .routers.admin_users import router as users_router

app = FastAPI(
    title="DocVault Admin Content API",
    version="1.0.0",
    description="Admin CRUD API for landing pages, features, FAQs, plans and navigation.",
)
Instrumentator().instrument(app).expose(app, endpoint="/metrics", include_in_schema=False)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_credentials="*" not in settings.cors_origins,      allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(overview_router)
app.include_router(router)
app.include_router(users_router)
app.include_router(contact_router)
app.include_router(access_router)
app.include_router(audit_router)
app.include_router(billing_router)
app.include_router(storage_router)
app.include_router(system_router)
app.include_router(health_router)
app.include_router(settings_router)


@app.on_event("startup")
def _bootstrap_admin() -> None:
    # CI's container smoke check runs with APP_ENV=test and no database. Keep
    # the API inspectable there; production/local startup still bootstraps the
    # admin roles, settings, and first administrator against MySQL.
    if settings.environment == "test":
        return
    bootstrap_admin()
    start_retention_job()


@app.get("/healthz", include_in_schema=False)
def healthz() -> dict[str, str]:
    """Shallow liveness probe for ECS and the ALB: no database, no cache.

    A database failover must not make the load balancer mark every task
    unhealthy and have ECS kill them. Use /health for dependency status.
    """

    return {"status": "ok"}


@app.get("/health", tags=["health"])
def health(db: Session = Depends(get_db)) -> dict[str, str]:
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:  # pragma: no cover - surfaced through the probe
        raise HTTPException(status_code=503, detail="Database is unavailable.") from exc
    return {"status": "ok", "service": "admin-api", "database": "connected"}
