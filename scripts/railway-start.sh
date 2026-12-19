#!/bin/sh
set -eu

if [ "${DJANGO_ENV:-}" = "production" ] && [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL is required in production." >&2
  exit 1
fi

python manage.py migrate --noinput
python manage.py seed_btb
python manage.py ensure_superuser
exec gunicorn config.wsgi:application \
  --bind "0.0.0.0:${PORT:-8000}" \
  --workers "${WEB_CONCURRENCY:-2}" \
  --timeout 60 \
  --access-logfile - \
  --error-logfile -
