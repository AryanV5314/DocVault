"""Small in-process rate limiter for the auth endpoints.

It is intentionally dependency-free. Because it keeps state in memory it is
per-worker: keep UVICORN_WORKERS=1 for the user service, or front the service
with a gateway limiter if you scale it out.
"""

from __future__ import annotations

import threading
import time
from collections import deque

_LOCK = threading.Lock()
_BUCKETS: dict[str, deque[float]] = {}
_MAX_KEYS = 20_000


def hit(key: str, *, limit: int, window_seconds: int) -> bool:
    """Record one attempt. Returns False when the caller is over the limit."""

    now = time.monotonic()
    cutoff = now - window_seconds
    with _LOCK:
        if len(_BUCKETS) > _MAX_KEYS:
            for stale in [k for k, v in _BUCKETS.items() if not v or v[-1] < cutoff][:2000]:
                _BUCKETS.pop(stale, None)
        bucket = _BUCKETS.setdefault(key, deque())
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= limit:
            return False
        bucket.append(now)
        return True


def clear(key: str) -> None:
    with _LOCK:
        _BUCKETS.pop(key, None)
