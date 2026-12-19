FROM node:22-alpine AS frontend
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
ENV VITE_API_URL=
RUN npm run build

FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV DJANGO_ENV=production
ENV DEBUG=False
ENV FRONTEND_DIST=/app/frontend_dist

WORKDIR /app
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ .
COPY --from=frontend /frontend/dist /app/frontend_dist
COPY scripts/railway-start.sh /app/railway-start.sh
RUN chmod +x /app/railway-start.sh \
    && DJANGO_SECRET_KEY=build-only-collectstatic python manage.py collectstatic --noinput

EXPOSE 8000
CMD ["/app/railway-start.sh"]
