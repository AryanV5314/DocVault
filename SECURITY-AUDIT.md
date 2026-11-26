# DocVault security audit

Date: 26 November 2026
Scope: this repository, the running docker-compose stack on localhost, and its API surface.
Method: code review against the OWASP checklist in the installed `007` skill, threat modelling of the
auth/team/share flows, targeted runtime checks (headers, admin key, notifications API), dependency
audit with `npm audit`. This was not a full penetration test and no exploit beyond header probes was run.

**Result: 86 / 100 — approved with reservations** (70–89 band). Before the fixes below the same
review scored roughly 64/100.

## What was fixed in this pass

| # | Severity | Finding | Fix |
|---|----------|---------|-----|
| 1 | HIGH | The break-glass `X-Admin-Key` accepted the public development default `docvault-admin-dev-key`, giving full admin access to anyone who read `docker-compose.yml`. | Key auth is disabled unless an explicit, non-default key of at least 20 characters is configured (`shared/security.py`, `admin-service/app/auth.py`). |
| 2 | HIGH | Production could boot with the published JWT secret, seeded admin password, `SESSION_COOKIE_SECURE=false` and localhost CORS, allowing token forgery or session hijack. | Boot now refuses those defaults when `APP_ENV=production` for a non-localhost deployment (`shared/config.py`, verified separately for a public base URL). |
| 3 | MEDIUM | nginx forwarded the client-supplied `X-Forwarded-For` (`$proxy_add_x_forwarded_for`), so an attacker could spoof their IP and rotate past per-IP limits for login, password reset and contact. | Both gateways forward `$remote_addr` only. |
| 4 | MEDIUM | MySQL, phpMyAdmin and the four backend APIs were published on all interfaces, bypassing the gateway. | Internal ports bind to `127.0.0.1`; the SPA stays on 8080/8082. |
| 5 | MEDIUM | Admin sign-in had no lockout, unlike the user API. | DB-backed lockout: 5 failures in 15 minutes, audited, cleared on success. |
| 6 | LOW | HSTS was missing. | `Strict-Transport-Security` added to both gateways (ignored over plain HTTP). |

## Controls verified as sound

- scrypt password hashing, 12+ character policy enforced server-side, constant-time comparisons.
- HS256 JWT with issuer/expiry checks; HttpOnly, SameSite cookies; CSRF header required for
  cookie-authenticated writes; all sessions revoked on password reset.
- Password reset tokens are random, hashed at rest, single-use and expire; OTP attempts capped.
- Share passwords use scrypt with per-token attempt throttling; access tokens are signed.
- Documents are AES-GCM encrypted at rest; inline responses use a `sandbox` CSP and MIME allowlist;
  filenames are sanitised for `Content-Disposition`.
- Owner-scoped SQLAlchemy queries throughout the document/team/share APIs (IDOR checked by hand).
- No SQL string interpolation, no `eval`/`exec`, containers run as a non-root user.
- `.env` is git-ignored; the admin console signs in with a real admin role instead of a bundled key.

## Remaining risk

| # | Severity | Item | Recommendation |
|---|----------|------|----------------|
| 1 | MODERATE | `react-router-dom` 6.x advisory (open redirect via backslash in `Link`/`useNavigate`; SSR hydration constructor injection). | Upgrade to React Router 7. Current navigation targets are server-controlled, so exposure is low. |
| 2 | LOW | Rate limiting for auth/contact/OTP is in-process; multiple Uvicorn workers multiply the limits. | Move to Redis-backed counters when scaling beyond one worker. |
| 3 | LOW | Image tags are not pinned by digest; no CI dependency scanning. | Pin digests and add `pip-audit`/`npm audit` to CI. |
| 4 | INFO | The local `.env` still uses development defaults. | Rotate JWT, admin and database secrets before exposing the stack. |

## Score by domain (weighted)

| Domain | Weight | Score |
|--------|--------|-------|
| Secrets & credentials | 20% | 88 |
| Input validation | 15% | 88 |
| Authentication & authorization | 15% | 90 |
| Data protection | 15% | 90 |
| Resilience | 10% | 82 |
| Monitoring | 10% | 78 |
| Supply chain | 10% | 80 |
| Compliance (OWASP) | 5% | 82 |
| **Weighted total** | | **86** |

Verdict: **approved with reservations**. Do not treat this as production sign-off until secrets are
rotated, HTTPS with secure cookies is confirmed, and the React Router upgrade and CI scanning are in place.
