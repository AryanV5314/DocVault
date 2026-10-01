# DocVault — containerized content stack

This repository now runs the **content-managed part of DocVault** as a small
microservice stack:

```
Browser
  │
  ▼
frontend (nginx :8080)  ── /api/content/* ──► content-api (FastAPI :8000, read-only)
  │                       └─ /api/admin/*   ──► admin-api   (FastAPI :8000, X-Admin-Key)
  │
  └── static React build
                     both APIs ──► MySQL 8 (docvault database, seeded from backend/mysql.sql)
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
| `frontend` | `docvault-frontend` | `8080` | React build + nginx gateway |

## Quick start

1. Create the environment file and change the secrets:

   ```bash
   cp .env.example .env
   ```

2. Build and start the stack:

   ```bash
   docker compose up -d --build
   ```

3. Open:

   - Public site: <http://localhost:8080>
   - Admin content console: <http://localhost:8080/admin/content>
   - Content API docs: <http://localhost:8001/docs>
   - Admin API docs: <http://localhost:8002/docs>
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

Vite proxies `/api/content` to `localhost:8001` and `/api/admin` to
`localhost:8002`, so run the two API entrypoints in separate terminals:

```bash
# terminal 1
cd backend
uvicorn app.public_app:app --reload --port 8001

# terminal 2
cd backend
uvicorn app.admin_app:app --reload --port 8002
```

On Windows PowerShell, prefix `$env:ADMIN_API_KEY="docvault-admin-dev-key";` in
the admin terminal. The containers select the same entrypoints through the
`APP_MODULE` environment variable.

## Docker image notes

- **Backend**: multi-stage `python:3.12-slim`. Dependencies are installed into
  a virtualenv in the builder; the runtime image copies only the virtualenv and
  `app/`. No compilers, pip cache or source build tools ship in the final image.
  Runs as a non-root `app` user.
- **Layer caching**: `requirements.txt` is copied and installed before `app/`
  is copied, so code changes do not reinstall dependencies. The frontend copies
  `package.json` + `package-lock.json` before the source and uses `npm ci`.
- **Frontend**: multi-stage `node:20-alpine` build → `nginx:1.27-alpine`
  runtime. Only static files and the nginx config are shipped; gzip and
  immutable caching for hashed assets are enabled.
- Both backend services use the same cached image with different `APP_MODULE`
  environment values (`app.public_app:app` vs `app.admin_app:app`).

## Verification

```bash
docker compose config
curl http://localhost:8001/health
curl http://localhost:8002/health
curl http://localhost:8080/healthz
curl http://localhost:8080/api/content/landing
```

The admin API should reject requests without a key:

```bash
curl -i http://localhost:8080/api/admin/content/overview
# HTTP/1.1 401 Unauthorized
```
