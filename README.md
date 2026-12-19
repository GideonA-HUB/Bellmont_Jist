# Bellmont Trust Bank

Bellmont Trust Bank (BTB) is a full-stack digital banking platform with a public website and an authenticated customer portal.

This repository ships as a **sandbox**. Account opening, balances, transfers, deposits, cards, and loans are operational records inside the application. They are not live deposit-taking, card issuing, or money transmission. A deposit does not increase an available balance until an authorized officer verifies it. Card numbers, CVVs, and PINs are not invented or stored.

## Features

- Public marketing site with SEO metadata, robots.txt, and sitemap
- Multi-step registration, email verification, login, logout, password reset, optional authenticator MFA
- Timezone-aware dashboard clock using the browser IANA timezone
- Double-entry ledger with Decimal amounts, row locks, and idempotent transfers
- Local transfers, international wire requests, deposits, cards, loans, notifications, and support tickets
- Django admin for customers, KYC, ledger records, deposits, cards, loans, content, and site assets
- Site asset uploads through a normal file field, stored in Cloudinary when credentials are configured
- ReDoc, Swagger, and OpenAPI schema
- Docker Compose, Pytest, and GitHub Actions

## Stack

- Backend: Python, Django, Django REST Framework, PostgreSQL, Pytest, drf-spectacular, Cloudinary, Gunicorn
- Frontend: React, Vite, TypeScript, Bootstrap grid, Tailwind CSS, Zustand, React Router, Axios
- Local fallback: SQLite is used only when `DATABASE_URL` is empty, so development can start without PostgreSQL

## Project structure

```text
backend/     Django project and apps
frontend/    React application
.github/     CI workflow
docker-compose.yml
```

## Installation

1. Copy `.env.example` to `.env` and set a strong `DJANGO_SECRET_KEY`.
2. Create a virtual environment and install backend requirements.
3. Install frontend packages.

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_btb
python manage.py createsuperuser
python manage.py runserver
```

```bash
cd frontend
npm install
npm run dev
```

The site runs at `http://localhost:5173`. The API runs at `http://localhost:8000`. In development, Vite proxies `/api` and `/media` to Django.

## Database

Set `DATABASE_URL` for PostgreSQL, for example:

```text
DATABASE_URL=postgres://btb:btb@localhost:5432/btb
```

Railway should provide this value for the production database. On Railway, keep `DATABASE_SSL=False`.

## Environment variables

See `.env.example` for local development. For Railway, add the variables in `RAILWAY_VARIABLES.md`. The production deploy creates the first super administrator from `DJANGO_SUPERUSER_EMAIL` and `DJANGO_SUPERUSER_PASSWORD`.

Never commit `.env`.

## Docker

```bash
docker compose up --build
```

Compose starts PostgreSQL, migrates, seeds reference data, and serves the API on port 8000 and the frontend on port 5173.

## Tests

```bash
cd backend
pytest -q
```

```bash
cd frontend
npm test
npm run typecheck
npm run build
```

## API documentation

- Schema: `/api/schema/`
- Swagger: `/api/docs/`
- ReDoc: `/api/redoc/`

Authenticated requests use `Authorization: Bearer <access token>`. Refresh tokens are stored in an HttpOnly cookie scoped to `/api/v1/auth`. Money-moving endpoints require an `Idempotency-Key` header.

## Admin

Open `/admin/`. Site Assets accepts a normal image upload for `favicon`, `logo_primary`, `logo_light`, and `logo_dark`. Preview the image, replace it, or save a new file. The React app loads those assets from `/api/v1/site-assets/` and falls back to the BTB wordmark if a file is missing.

Verify a pending deposit from Django admin. That action posts the ledger credit. Card approval creates a pending-issuer record without a card number. Loan approval and disbursement are separate administrative actions.

## Deployment

Deploy Bellmont Trust Bank as **one Railway project** with one web service and one PostgreSQL database. The root `Dockerfile` builds the React app, then Django serves the website, API, admin, and static files from the same public URL.

Use the Railway dashboard:

1. Create a project from this GitHub repository.
2. Add a PostgreSQL database to the same project.
3. On the web service, add the variables listed in `RAILWAY_VARIABLES.md`.
4. Generate a public domain, then deploy.
5. Open `/admin/` and sign in with `DJANGO_SUPERUSER_EMAIL` and `DJANGO_SUPERUSER_PASSWORD`. The deploy creates that administrator automatically.

When the domain is purchased, set `CUSTOM_DOMAIN` and `FRONTEND_URL`, then attach the domain in Railway networking.

The public site and API share one origin, so the production frontend calls `/api/v1/` on the same host. Health checks use `/api/v1/health/`.

GitHub Actions installs dependencies, lints, tests, checks migrations, and builds the frontend. A direct Railway deploy runs only on `main` and only when `RAILWAY_TOKEN` is configured. A failed check stops that pipeline.

## Architecture notes

- Timestamps are stored in UTC and rendered in the customer's detected timezone.
- Customer balances are cached on the account and must reconcile to ledger lines.
- External local transfers and wires place a hold. They settle only after an authorized sandbox confirmation.
- Cross-currency wires are rejected until a verified exchange-rate provider is integrated.
- Payment gateway deposits are rejected until a provider is configured.

## Roles

`python manage.py seed_btb` creates groups for Super Administrator, Banking Administrator, Transaction Officer, Customer Support Officer, Compliance Officer, and Content Manager. Assign staff users to those groups in Django admin.
