"""Live, read-only probes behind the admin System Health endpoint.

Every probe is a short HTTP request with a hard timeout. A 4xx response means
the route is alive and answering (unauthenticated callers are expected to get
401/422); only 5xx, connection errors and timeouts count as failures.
"""

from __future__ import annotations

import json
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass

from shared.config import settings
from shared.health import PROBE_TIMEOUT_SECONDS, status_from_latency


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
    body = json.dumps(payload).encode() if payload is not None else None
    try:
        request = urllib.request.Request(
            url,
            data=body,
            method=method,
            headers={"Accept": "application/json", **(headers or {})},
        )
        with urllib.request.urlopen(request, timeout=PROBE_TIMEOUT_SECONDS) as response:
            response.read(1024)
            code = response.status
    except urllib.error.HTTPError as exc:
        code = exc.code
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
