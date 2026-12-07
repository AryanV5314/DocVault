"""Prometheus counters shared by every service.

The FastAPI instrumentator already exposes request count, latency and in-flight
gauges. This module adds the counters that are specific to DocVault's own
security controls, so the dashboards can show when limits start rejecting
traffic.

Labels are deliberately low-cardinality: a rejection is labelled by the limit
family (``login``, ``upload``, ``download``, ``api``, ...) and never by the IP,
email or token that triggered it. The identity part of the bucket key is
hashed before storage anyway, but it must not become a metric label either.
"""

from __future__ import annotations

from prometheus_client import Counter

RATE_LIMIT_REJECTIONS = Counter(
    "docvault_rate_limit_rejections",
    "Requests rejected because a rate-limit bucket was exceeded.",
    ("policy",),
)


def record_rejection(key: str) -> None:
    """Count one rejection for the limit family encoded in a bucket key."""

    policy = key.split(":", 1)[0].strip()[:40] or "unknown"
    RATE_LIMIT_REJECTIONS.labels(policy=policy).inc()


__all__ = ["RATE_LIMIT_REJECTIONS", "record_rejection"]
