"""Live, read-only probes behind the admin System Health endpoint.

Every probe is a short HTTP request with a hard timeout. A 4xx response means
the route is alive and answering (unauthenticated callers are expected to get
401/422); only 5xx, connection errors and timeouts count as failures.
"""

from __future__ import annotations

import json
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from http.client import HTTPConnection, HTTPSConnection
from urllib.parse import urlsplit

from shared.config import settings
from shared.health import PROBE_TIMEOUT_SECONDS, status_from_latency

# Probes only ever call our own services over http(s). The scheme is checked
# before every request, so a probe URL can never be turned into a `file:` read.
_ALLOWED_SCHEMES = {"http", "https"}


def _checked_url(url: str) -> str:
    scheme = url.split(":", 1)[0].strip().lower()
    if scheme not in _ALLOWED_SCHEMES:
        raise ValueError(f"probe URL must be http(s): {url!r}")
    return url


@dataclass(frozen=True)
class ProbeResult:
    key: str
    name: str
    status: str
    latency_ms: int | None
    detail: str | None = None


def http_probe(
    url: str,
    *,
    method: str = "GET",
    headers: dict[str, str] | None = None,
    payload: dict | None = None,
) -> tuple[bool, int | None]:
    """Return (alive, latency_ms) for a single HTTP probe."""
    started = time.perf_counter()
    try:
        parts = urlsplit(_checked_url(url))
        connect = HTTPSConnection if parts.scheme == "https" else HTTPConnection
        connection = connect(parts.hostname, parts.port, timeout=PROBE_TIMEOUT_SECONDS)
        path = parts.path or "/"
        if parts.query:
            path = f"{path}?{parts.query}"
        body = json.dumps(payload) if payload is not None else None
        try:
            connection.request(
                method,
                path,
                body=body,
                headers={"Accept": "application/json", **(headers or {})},
            )
            response = connection.getresponse()
            response.read(1024)
            code = response.status
        finally:
            connection.close()
    except Exception:
        return False, None
    return code < 500, max(0, round((time.perf_counter() - started) * 1000))


def _user_site_probe() -> ProbeResult:
    """Reachability plus the key user flows that must answer on port 8080."""
    base = "http://frontend:80"
    flows = [
        ("login", "POST", "/api/auth/login", {}),
        ("documents", "GET", "/api/documents", None),
        ("upload", "POST", "/api/documents/upload", {}),
        ("search", "GET", "/api/documents/search?q=health", None),
    ]
    failures: list[str] = []
    latencies: list[int] = []

    alive, latency = http_probe(f"{base}/healthz")
    if not alive:
        return ProbeResult("user-site", "User-side site", "down", latency, "Site unreachable")
    if latency is not None:
        latencies.append(latency)

    for label, method, path, payload in flows:
        ok, elapsed = http_probe(f"{base}{path}", method=method, payload=payload)
        if not ok:
            failures.append(label)
        elif elapsed is not None:
            latencies.append(elapsed)

    latency = max(latencies) if latencies else None
    status = status_from_latency(latency, failed=bool(failures))
    detail = (
        f"Failing flows: {', '.join(failures)}"
        if failures
        else "Login, documents, upload and search responding"
    )
    return ProbeResult("user-site", "User-side site", status, latency, detail)


def run_remote_probes() -> list[ProbeResult]:
    """Probe every external dependency in parallel; never raise to the caller."""
    internal_headers = {"X-Internal-Token": settings.jwt_secret}
    jobs = [
        ("content-api", "Content API", "http://content-api:8000/health", {}, "GET", None),
        ("user-api", "User API", "http://user-api:8000/health", {}, "GET", None),
        ("document-api", "Document API", "http://document-api:8000/health", {}, "GET", None),
        (
            "file-storage",
            "File storage",
            "http://document-api:8000/api/documents/health/storage",
            internal_headers,
            "GET",
            None,
        ),
    ]

    def probe(job):
        key, name, url, headers, method, payload = job
        alive, latency = http_probe(url, method=method, headers=headers, payload=payload)
        detail = None
        if key == "file-storage" and alive:
            detail = "Reachable and writable"
        return ProbeResult(key, name, status_from_latency(latency, failed=not alive), latency, detail)

    results: list[ProbeResult] = []
    with ThreadPoolExecutor(max_workers=8) as pool:
        futures = {pool.submit(probe, job): job for job in jobs}
        futures[pool.submit(_user_site_probe)] = None
        for future in futures:
            try:
                results.append(future.result())
            except Exception:
                # A probe must never take the whole page down.
                key = (futures[future] or ("user-site",))[0]
                results.append(ProbeResult(key, key, "down", None, "Probe failed"))
    return results
