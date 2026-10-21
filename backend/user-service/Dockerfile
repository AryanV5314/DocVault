# syntax=docker/dockerfile:1.7
#
# User service: registration, login, OTP verification, password recovery and
# vault configuration.
#
# Build context is `backend/` so the image can copy the shared package:
#   docker build -f backend/user-service/Dockerfile backend

# ---------------------------------------------------------------------------
# Build stage: third-party dependencies live in a disposable virtualenv.
# ---------------------------------------------------------------------------
FROM python:3.12-slim AS builder

ENV PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_NO_CACHE_DIR=1 \
    PYTHONDONTWRITEBYTECODE=1

WORKDIR /build

RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

COPY requirements.txt ./
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt

# ---------------------------------------------------------------------------
# Runtime stage: slim image, non-root user, only this service's code.
# ---------------------------------------------------------------------------
FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/opt/venv/bin:$PATH" \
    PYTHONPATH=/srv/service:/srv \
    UVICORN_WORKERS=1

WORKDIR /srv/service

RUN groupadd --system app \
    && useradd --system --gid app --home-dir /srv/service --shell /usr/sbin/nologin app

COPY --from=builder /opt/venv /opt/venv
COPY shared /srv/shared
COPY user-service/app ./app

USER app

EXPOSE 8000

HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=5 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=2)"

CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers ${UVICORN_WORKERS} --proxy-headers --forwarded-allow-ips='*'"]
