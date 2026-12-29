# Money Mechanics — Project & Agent Instructions

This file documents the production environment, non-negotiable constraints, architecture conventions, and verification workflow for future upgrades to **Money Mechanics**. Follow these rules on every change.

---

## 1. Stack & Deployment Topology

| Layer | Technology | Hosting / URL |
| --- | --- | --- |
| **Backend** | Django 5.2 + DRF + SimpleJWT | Render (`https://moneymechanicsbackend.onrender.com`) |
| **Database** | PostgreSQL (Session Pooler, port `5432`) | Supabase Free Tier |
| **Frontend** | React 19 + Vite 6 + React Router 7 | Netlify (`https://moneymechanics.netlify.app`) |

---

## 2. Production Guardrails (Do Not Break)

### Render runs ASGI with `uvicorn`
- Render's dashboard Start Command runs:
  `python -m gunicorn backend.asgi:application -k uvicorn.workers.UvicornWorker`
- **Never remove `uvicorn`, `click`, or `h11`** from `backend/requirements.txt`, even though `Procfile` uses WSGI or code doesn't directly `import uvicorn`. Removing them breaks Render deploys with `ModuleNotFoundError: No module named 'uvicorn'`.

### Keep `DB_CONN_MAX_AGE=0` by default (Supabase Pooler + ASGI)
- Under ASGI (`UvicornWorker`), sync DRF views execute across threadpool threads. Any `conn_max_age > 0` holds Postgres connections open per thread and exhausts Supabase Free Tier's Session Pooler client limit (`MaxClientsInSessionMode`), causing **all** DB-backed endpoints (including `/api/token/` login) to fail with `500`.
- Always keep `DB_CONN_MAX_AGE` defaulting to **`0`** with `conn_health_checks=True` in `backend/backend/settings.py`.

### Keep Production Error Logging Enabled
- Keep the `LOGGING` config for `django.request` → `console` in `backend/backend/settings.py` so `500` tracebacks are always printed to Render logs when `DEBUG=False`.

### `ALLOWED_HOSTS` & CORS
- Always auto-append `RENDER_EXTERNAL_HOSTNAME` to `ALLOWED_HOSTS`.
- Keep `https://moneymechanics.netlify.app` in the default `CORS_ALLOWED_ORIGINS` alongside localhost dev origins (`http://localhost:5173`, `http://127.0.0.1:5173`).
- Keep `corsheaders.middleware.CorsMiddleware` immediately after `SecurityMiddleware` and spell `CORS_ALLOW_CREDENTIALS = True` accurately.

### Frontend `VITE_API_URL` Trailing Slash Normalization
- Netlify's `VITE_API_URL` may contain a trailing slash (`https://moneymechanicsbackend.onrender.com/`).
- Always strip trailing slashes from `baseURL` (`baseURL.replace(/\/+$/, "")`) in `frontend/src/api.js` so manual URLs like `${baseURL}/api/token/refresh/` never produce `//api/...` (`404`).

### `.env` & Secrets Hygiene
- Never read, print, or commit `.env` files (use `.env.example` templates for documentation).
- Keep the readability check (`_env_path.is_file() and os.access(_env_path, os.R_OK)`) before `load_dotenv()` in `backend/backend/settings.py` so `manage.py` runs cleanly in environments where `.env` is absent or restricted.
- Never log `validated_data`, credentials, or tokens in serializers/views.

---

## 3. Architecture & Domain Conventions

### Database & Query Efficiency (Supabase Free Tier)
- **Aggregate in Postgres, never pull unbounded history**: Use `TruncMonth`, `Sum`, `Count`, and `?month=YYYY-MM` filtering so overview/summary calls transfer ~1–2 KB instead of all historical rows.
- Preserve the composite index `note_author_date_idx` on `Note(author, -using_date)`.
- Every queryset and mutation (including `POST /api/notes/bulk-delete/`) **must** be scoped to `author=request.user`.
- Use in-memory caching on the frontend for previously visited months, and update local state/totals/cache immediately after mutations to avoid redundant round-trips.

### Domain Rules
- **`Note.amount` allows zero and negative values** (e.g., refunds, adjustments). Do not add `> 0` validation.
- **Categories**: Currently derived without extra DB columns via SQL `Case`/`When` on `Note.title` (`Lunch`, `Dinner`, `Transport`, everything else → `Others`). Keep `_category_expression()` in `backend/api/views.py` and `deriveCategory()` in `frontend/src/utils/date.js` in sync.
- **Local Dates**: Always use `getLocalTodayISO()` / `getCurrentMonthISO()` from `frontend/src/utils/date.js` instead of `new Date().toISOString().split("T")[0]` (which causes UTC off-by-one-day bugs).
- **UI & Error Handling**:
  - Keep the frontend lightweight (prefer pure CSS over heavy UI/chart libraries unless requested).
  - Never dump raw HTML error pages (`<!doctype html>...`) into UI error banners; show clean status codes and messages.
  - Ensure all list/table views remain readable on mobile (`<= 600px`) without truncating amounts or dates.
  - Keep `/insight` as **Monthly Overview** and `/insight/:month` as **Monthly Details** (with Gmail-style checkbox selection + bulk delete).

---

## 4. Required Verification Before Completing Any Upgrade

Run all checks before committing or finishing a task:

```bash
# Backend checks & tests (uses in-memory SQLite; does not touch Supabase)
DATABASE_URL=sqlite:///:memory: ./backend/venv/bin/python backend/manage.py check
DATABASE_URL=sqlite:///:memory: ./backend/venv/bin/python backend/manage.py makemigrations --check --dry-run
DATABASE_URL=sqlite:///:memory: ./backend/venv/bin/python backend/manage.py test api

# Frontend lint & production build
npm --prefix frontend run lint
npm --prefix frontend run build
```

Target: **0 Django issues, 0 migration drift, all API tests passing, 0 ESLint errors/warnings, clean Vite build.**

### Deploy Reminders to Call Out to the User
Whenever an upgrade introduces any of the following, explicitly call it out at the end of your response:
1. A new Django migration requiring `python manage.py migrate` on Supabase/Render.
2. Any new environment variable required on Render or Netlify.
3. Any change to API routes or auth flows that requires deploying backend and frontend together.
