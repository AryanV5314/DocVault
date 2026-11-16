# DocVault — containerized content stack

This repository now runs the **content-managed part of DocVault** as a small
microservice stack:

```
Browser
  │
  ▼
frontend (nginx :8080)  ── /api/content/* ──► content-api (FastAPI :8000, read-only)
  │                       ├─ /api/admin/*   ──► admin-api   (FastAPI :8000, X-Admin-Key)
  │                       ├─ /api/auth/*    ──► user-api    (FastAPI :8000, sessions + OTP)
  │                       │  /api/vaults/*, /api/onboarding/*, /api/dashboard/*
  │                       └─ /api/documents/* ─► document-api (FastAPI :8000, AES-256 + S3)
  └── static React build
                     all APIs ──► MySQL 8 (docvault database, seeded from backend/mysql.sql)
```

The landing page and public content pages read their text, features, FAQs,
plans, navigation and page sections from MySQL. The admin console at
`/admin/content` edits those same rows through the admin API.

## Services

| Service | Container | Host port | Purpose |
| --- | --- | --- | --- |
| `db` | `docvault-db` | `3307` | MySQL 8, initialised from `backend/mysql.sql` |
| `content-api` | `docvault-content-api` | `8001` | Public read API (`/api/content/*`) |
| `admin-api` | `docvault-admin-api` | `8002` | Protected write API (`/api/admin/content/*`) |
| `user-api` | `docvault-user-api` | `8003` | Accounts, login, OTP, password recovery, vaults (`/api/auth/*`, `/api/vaults/*`) |
| `document-api` | `docvault-document-api` | `8004` | Encrypted uploads, downloads and expiry metadata (`/api/documents/*`) |
| `frontend` | `docvault-frontend` | `8080` | React build + nginx gateway |

## Backend layout

Each service is a self-contained folder with its own Dockerfile, and everything
shared lives in `backend/shared/`:

```
backend/
  shared/                 # copied into every service image
    config.py             # environment-driven settings
    database.py           # engine + session dependency
    models.py             # SQLAlchemy models for all tables
    schemas.py            # request/response schemas shared by content APIs
    security.py           # hashing, tokens, sessions, admin auth
    content_service.py    # reads that shape content rows into payloads
  content-service/        # public read API      → :8001
    Dockerfile
    app/main.py
    app/routers/public.py
  admin-service/          # protected write API  → :8002
    Dockerfile
    app/main.py
    app/routers/{admin,admin_access,admin_users}.py
  user-service/           # accounts + vaults    → :8003
    Dockerfile
    app/main.py
    app/routers/{auth,account,onboarding,dashboard,vault}.py
    app/{auth_schemas,captcha,mailer,ratelimit}.py
  document-service/       # encrypted documents  → :8004
    Dockerfile
    app/main.py
    app/storage.py        # AES-256-GCM + S3 client
    app/routers/documents.py
    app/schemas.py
  mysql.sql               # fresh-install schema and seed data
  requirements.txt
```

A service may import `shared.*` and its own `app.*`, never another service's
package. In Docker the image sets `PYTHONPATH=/srv/service:/srv` after copying
`shared/` to `/srv/shared` and the service's `app/` to `/srv/service/app`.

## Quick start

1. Create the environment file and change the secrets:

   ```bash
   cp .env.example .env
   ```

   Set `JWT_SECRET` to a long random value, and set the SMTP block to the
   Gmail account that sends verification codes. Generate a Google **app
   password** (Google Account → Security → 2-Step Verification → App
   passwords) and paste it as `SMTP_PASSWORD` with the same address in
   `SMTP_USERNAME` / `SMTP_FROM_EMAIL`. Until those are set the user service
   logs the email instead of sending it, so the flow still works locally
   (`docker compose logs user-api`).

2. Build and start the stack:

   ```bash
   docker compose up -d --build
   ```

3. Open:

   - Public site: <http://localhost:8080>
   - Admin content console: <http://localhost:8080/admin/content>
   - Content API docs: <http://localhost:8001/docs>
   - Admin API docs: <http://localhost:8002/docs>
   - User API docs: <http://localhost:8003/docs>
   - MySQL: `127.0.0.1:3307`, user `docvault` (default password `docvault`)

4. In the admin console, enter the `ADMIN_API_KEY` from `.env`. The local
   default is `docvault-admin-dev-key`.

5. Edit a section, feature, FAQ, plan or navigation item, then reload the
   public site. The landing page fetches fresh content from MySQL.

### Reset the database

The SQL file is executed by the MySQL image **only when the data volume is
empty**. To reseed from scratch:

```bash
docker compose down -v
docker compose up -d --build
```

## Content admin

`/admin/content` provides five working tabs:

- **Pages & sections** — edit page metadata/status, and edit every
  `site_content_blocks` row. Known blocks open in a **Form** editor with one
  input per field, nested list and sub-point; switch to **JSON** for advanced
  edits. New sections can be added by key.
- **Features** — CRUD for `landing_features`.
- **FAQs** — CRUD for `landing_faqs`.
- **Plans** — CRUD for `plans_public`, including the button label and URL.
- **Navigation** — CRUD for `site_navigation` (header/footer).

All writes go through the admin API and are committed to MySQL. The public
content API reads the same tables, so the frontend reflects changes on its next
request.

### Editable landing sections

Every visible element on the landing page is content-managed: headings, body
copy, button labels and URLs, card text, feature/FAQ/plan rows, navigation,
footer text, and even the decorative passport/extracted-field mockup.

| Section key | Shape |
| --- | --- |
| `brand` | `{ name }` |
| `header` | `{ signin_label, signin_url, cta_label, cta_url }` |
| `hero` | `{ eyebrow, title, description, primary_cta, primary_cta_url, secondary_cta, secondary_cta_url, trust }` |
| `hero_visual` | `{ passport: { topline, title, fields[], highlights[], stamp }, extracted: { icon, title, rows[], cta } }` |
| `proof_points` | `[{ value, label }]` |
| `steps_header` | `{ eyebrow, title }` |
| `steps` | `[{ number, icon, title, description }]` |
| `categories_header` | `{ eyebrow, title, description, count_suffix, link_label }` |
| `document_categories` | `[{ name, icon, copy, count, url }]` |
| `features_header` | `{ eyebrow, title }` |
| `security_header` | `{ eyebrow, title, description }` |
| `security` | `[{ title, description }]` |
| `security_access` | `{ icon, document_title, shared_with, badge, code, expires, views, progress, controls[], revoke_label }` |
| `trusted` | `{ eyebrow, title, description, cards: [{ icon, title, description, points[] }] }` |
| `pricing` | `{ eyebrow, title, description, monthly_suffix, yearly_suffix, no_card_note, free_label, custom_label, currency_symbol }` |
| `faq_header` | `{ eyebrow, title }` |
| `closing` | `{ eyebrow, title, description, primary_cta, primary_cta_url, secondary_cta, secondary_cta_url }` |
| `footer` | `{ copyright }` |

Use `\n` inside a heading to control the line break. `*word*` in hero/closing
titles is rendered as an accent italic word. Features, FAQs, plans and
navigation are separate tables with their own admin tabs.

Icons are content-managed too: set any `icon` field to a name from the icon
library (for example `UploadCloud`, `ShieldCheck`, `Car`), and the landing page
renders it. Step numbers, the pricing currency symbol, and the extracted-card
icon are also editable, so no visible label on the page is hardcoded.

The `privacy` and `terms` pages are also seeded and can be edited in the Pages
tab. They are served at `/pages/privacy` and `/pages/terms`.

## API summary

Public (no auth):

```
GET /api/content/landing
GET /api/content/pages
GET /api/content/pages/{slug}
GET /api/content/navigation
GET /api/content/features
GET /api/content/faqs
GET /api/content/plans
GET /api/content/categories
GET /health
```

Admin (`X-Admin-Key: <ADMIN_API_KEY>`):

```
GET    /api/admin/content/overview
GET    /api/admin/content/pages
GET    /api/admin/content/pages/{slug}
PUT    /api/admin/content/pages/{slug}
PUT    /api/admin/content/pages/{slug}/blocks/{section_key}
DELETE /api/admin/content/pages/{slug}/blocks/{section_key}?locale=en

GET/POST        /api/admin/content/features
PUT/DELETE      /api/admin/content/features/{id}
GET/POST        /api/admin/content/faqs
PUT/DELETE      /api/admin/content/faqs/{id}
GET/POST        /api/admin/content/plans
PUT/DELETE      /api/admin/content/plans/{id}
GET/POST        /api/admin/content/navigation
PUT/DELETE      /api/admin/content/navigation/{id}
GET             /api/admin/content/categories
GET             /health
```

## User service: accounts, OTP and vaults

The `user-api` container owns registration, sign-in and vault configuration. It
is the only writer of `users`, `sessions`, `password_reset_tokens`, `auth_otps`,
`auth_captchas`, `auth_login_attempts` and `user_vaults`. The auth tables are
created on startup, so an existing MySQL volume picks them up without a manual
migration.

Flow:

1. **Register** (`/signup`) — name, email, password, terms and a small captcha.
   The account is created as `pending` and a 6-digit code is emailed.
2. **Verify** (`/verify-email`) — the code expires in **60 seconds**, works once
   and allows five attempts. Verifying activates the account and starts a session.
3. **Sign in** (`/login`) — password + captcha, then a second emailed 60-second
   code. Sessions are HttpOnly cookies and revocable server-side.
4. **Forgot password** (`/forgot-password`) — emails a single-use link that
   expires in 30 minutes and lands on `/reset-password?token=…`.
5. **Change password** (`/app/settings/security/password`) — requires the
   current password, rejects reuse and signs out other devices.

Endpoints (session cookie, or `Authorization: Bearer <token>`):

```
GET  /api/auth/captcha            POST /api/auth/register
POST /api/auth/verify-otp         POST /api/auth/resend-otp
POST /api/auth/login              POST /api/auth/logout
GET  /api/auth/me                 POST /api/auth/change-password
PATCH /api/auth/me                POST /api/auth/forgot-password
GET  /api/auth/sessions           POST /api/auth/reset-password
DELETE /api/auth/sessions/{id}    POST /api/auth/sessions/revoke-others

GET/PUT       /api/onboarding
GET           /api/dashboard/summary

GET/POST      /api/vaults
GET/PATCH     /api/vaults/{id}
DELETE        /api/vaults/{id}
```

The four-step onboarding writes to `user_onboarding` on every step, so a
refresh or a different device resumes at the same step. The dashboard summary
is computed from the signed-in user's own `documents`, `shared_links` and
`user_storage` rows — total documents, expiring in 30 days, active share links
and storage used are real counts, not demo values.

### Frontend routing

`/app/*` and `/onboarding` require a live session; signed-out visitors are sent
to `/login` and returned after signing in. `/login`, `/signup` and
`/forgot-password` redirect signed-in users to the dashboard, so a session never
lands back on the auth screens. The admin console is gated separately by its
`X-Admin-Key`: deep links such as `/admin/users` redirect to `/admin` until a key
is entered, and a normal DocVault login never opens the admin API.

### Email delivery

`EMAIL_PROVIDER` selects the transport. Today `gmail` (app password,
`smtp.gmail.com:587` + STARTTLS). To move to AWS SES later, change only
the environment:

```
EMAIL_PROVIDER=ses
SMTP_HOST=email-smtp.ap-south-1.amazonaws.com
SMTP_USERNAME=<SES SMTP username>
SMTP_PASSWORD=<SES SMTP password>
AWS_REGION=ap-south-1
```

## Document service: encrypted uploads

`document-api` owns document metadata and the encrypted originals. Every upload
is validated by its actual bytes (not the browser's filename), capped at 25 MB
by default, encrypted in-process with **AES-256-GCM**, and only then written to
S3. The bucket never receives plaintext.

Inside the bucket each account has an immutable folder based on ids that are
generated once and never reused:

```
users/<user public_id>/<document public_id>/original.enc
```

Downloads decrypt in the service after an owner check; another account's
`public_id` returns 404. Uploads also refresh `user_storage`, so the dashboard's
document count, expiring count and storage used move immediately.

Endpoints (session cookie, or `Authorization: Bearer <token>`):

```
GET    /api/documents                 list · search · category/status filters
GET    /api/documents/categories      categories from the database
POST   /api/documents                 multipart: file, name, category,
                                      issue_date, expiry_date (required), description
GET    /api/documents/{public_id}     metadata
GET    /api/documents/{public_id}/download
DELETE /api/documents/{public_id}     soft delete, item moves to trash
```

Configuration (`.env`):

```
S3_BUCKET=your-bucket
S3_REGION=ap-south-1
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
DOCUMENT_ENCRYPTION_KEY=...   # openssl rand -base64 32
MAX_UPLOAD_MB=25
```

### Expiry reminders

An hourly scheduler inside `document-api` emails the owner **14 days**, **7
days** and **1 day** before each document's expiry date. The 7-day and 1-day
messages are red/urgent; each one links to the document in the vault. Every
delivery is recorded in `document_reminders` under a unique
`(document_id, kind)` key, so restarts or multiple runs cannot send the same
reminder twice.

Delivery uses the shared mailer (Gmail app password today, AWS SES later). If
email is temporarily unavailable the reminder is not recorded and the next run
retries. Configuration:

```
EXPIRY_REMINDERS_ENABLED=true
REMINDER_CHECK_SECONDS=3600
```

The frontend exposes real data end to end: `/app/documents` lists, searches and
filters uploads with download/delete actions, `/app/documents/{public_id}` shows
the encrypted original and metadata, and `/app/expiry` groups upcoming dates and
renders an interactive month calendar.

`DOCUMENT_ENCRYPTION_KEY` must stay stable: changing it makes existing
documents unreadable. The IAM user only needs `s3:PutObject`, `s3:GetObject`
and `s3:DeleteObject` on `arn:aws:s3:::<bucket>/users/*`. For local testing
without cloud credentials, `STORAGE_BACKEND=local` writes the same ciphertext
to `DOCUMENT_LOCAL_DIR`; production should stay on `s3`.

### Security posture

- scrypt password hashes with per-password salts; passwords never logged.
- OTPs, reset tokens and session tokens are hashed at rest and single-use.
- Rate limits per IP and per email on every public endpoint; five failed
  passwords lock an email for 15 minutes.
- All SQL goes through SQLAlchemy bound parameters (no string-built SQL), so
  injection payloads are inert; request bodies are schema-validated by Pydantic.
- Owner-scoped vault queries return 404 for other users' ids (no broken access
  control), and every account/vault endpoint requires a live session.
- Cookie sessions require the `X-Requested-With: docvault-web` marker on writes,
  with a strict CORS allow-list, blocking cross-site request forgery.
- The gateway sends CSP, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy,
  Permissions-Policy and COOP/CORP headers; the API adds `no-store` to auth
  responses. Set `SESSION_COOKIE_SECURE=true` and `HSTS_ENABLED=true` behind TLS.

## Local development (without containers)

Start MySQL and apply the seed file, then:

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
```

```bash
cd frontend
npm install
npm run dev
```

Vite proxies `/api/content` to `localhost:8001`, `/api/admin` to `localhost:8002`,
`/api/auth`, `/api/vaults`, `/api/onboarding` + `/api/dashboard` to `localhost:8003`
and `/api/documents` to `localhost:8004`, so run the four API entrypoints in
separate terminals:

```bash
# terminal 1 — public content
cd backend/content-service
PYTHONPATH=.. uvicorn app.main:app --reload --port 8001

# terminal 2 — admin
cd backend/admin-service
PYTHONPATH=.. uvicorn app.main:app --reload --port 8002

# terminal 3 — user service
cd backend/user-service
PYTHONPATH=.. uvicorn app.main:app --reload --port 8003
```

`PYTHONPATH=..` makes the sibling `shared/` package importable; inside Docker
each image sets `PYTHONPATH=/srv/service:/srv` instead. On Windows PowerShell,
prefix `$env:ADMIN_API_KEY="docvault-admin-dev-key";` in the admin terminal.

## Docker image notes

- **Backend**: each service owns a multi-stage `python:3.12-slim` Dockerfile
  inside its folder. Dependencies go into a virtualenv in the builder; the
  runtime image copies only the virtualenv, `shared/` and that service's
  `app/`. No compilers, pip cache or source build tools ship in the final image,
  and each container runs as a non-root `app` user.
- **Layer caching**: `requirements.txt` is copied and installed before the
  source is copied, so code changes do not reinstall dependencies (the three
  backend images share those cached layers). The frontend copies
  `package.json` + `package-lock.json` before the source and uses `npm ci`.
- **Frontend**: multi-stage `node:20-alpine` build → `nginx:1.27-alpine`
  runtime. Only static files and the nginx config are shipped; gzip and
  immutable caching for hashed assets are enabled.
- **Backend images**: `docvault-content-api:local`, `docvault-admin-api:local`
  and `docvault-user-api:local`, built from `backend/<service>/Dockerfile` with
  `backend/` as the build context so `shared/` can be copied in.

## Verification

```bash
docker compose config
curl http://localhost:8001/health
curl http://localhost:8002/health
curl http://localhost:8003/health
curl http://localhost:8080/healthz
curl http://localhost:8080/api/content/landing
curl http://localhost:8080/api/auth/captcha
curl -i http://localhost:8080/api/vaults        # 401 without a session
```

The admin API should reject requests without a key:

```bash
curl -i http://localhost:8080/api/admin/content/overview
# HTTP/1.1 401 Unauthorized
```







now we have backend as microservice so we have authentication service include content preview form database to frontend homepage privact and other pages it is one docker container service so like that we have admin service right now so make it in one single dockerfile with individuale service so we have admin service right user service where we show frontend content and user login registration and authentication forogot password otp share this all in one container two service we do login register thing letter but make this two service sperated indipendent container which we have right now common so make seprate two service admin and user in user right now we have only frontend content show and admin have all admin thing in one container
