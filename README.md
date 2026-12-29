# Money Mechanics

Personal expense tracking web application built with **Django 5.2 + Django REST Framework + SimpleJWT** (backend), **Supabase Postgres** (database), and **React 19 + Vite 6** (frontend).

## Architecture

- **`backend/`**: Django REST API served with Gunicorn on Render.
  - `GET /api/health/` — public uptime check.
  - `POST /api/user/register/` — register user.
  - `POST /api/token/` & `POST /api/token/refresh/` — JWT auth.
  - `GET/POST /api/notes/` — list (paginated, supports `?month=YYYY-MM`) & create entries.
  - `GET/PUT/PATCH/DELETE /api/notes/<id>/` — retrieve, update, or delete an entry scoped to the authenticated user.
  - `GET /api/notes/summary/?month=YYYY-MM` — Postgres-aggregated monthly total, count, and category breakdown.
  - `GET /api/notes/history/` — Postgres-aggregated multi-month overview (`?months=12`, `?year=YYYY`, or `?all=true`).
  - `POST /api/notes/bulk-delete/` — delete multiple entries owned by the authenticated user in one query.
- **`frontend/`**: React SPA deployed on Netlify with automatic single-flight JWT refresh, local-timezone date handling, and server-side monthly filtering.

## Local Development

### Backend

```bash
cd backend
cp .env.example .env   # fill in DATABASE_URL and local settings
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

### Frontend

```bash
cd frontend
cp .env.example .env   # set VITE_API_URL=http://127.0.0.1:8000
npm install
npm run dev
```

## Testing & Verification

### Backend

```bash
cd backend
DATABASE_URL=sqlite:///:memory: venv/bin/python manage.py check
DATABASE_URL=sqlite:///:memory: venv/bin/python manage.py makemigrations --check --dry-run
DATABASE_URL=sqlite:///:memory: venv/bin/python manage.py test api
```

### Frontend

```bash
cd frontend
npm run lint
npm run build
```

## Deployment Notes

- **Backend (Render)**: Runs `python -m gunicorn backend.asgi:application -k uvicorn.workers.UvicornWorker`. Keep `uvicorn` in `backend/requirements.txt` and `DB_CONN_MAX_AGE=0` (default) so ASGI threads don't exhaust Supabase's session pooler limit. Ensure `SECRET_KEY` and `DATABASE_URL` are set; `RENDER_EXTERNAL_HOSTNAME` and `https://moneymechanics.netlify.app` are auto-configured for `ALLOWED_HOSTS` and CORS.
- **Frontend (Netlify)**: Build command `npm run build`, publish directory `dist`, env var `VITE_API_URL` pointing to your Render backend URL.
- **Upgrade Guidelines**: See [AGENTS.md](AGENTS.md) for production guardrails, domain rules, and required verification steps for future upgrades.
