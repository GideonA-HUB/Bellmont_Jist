# Railway variables

Add these on the **web** service in the Railway dashboard. Do not commit real values to GitHub.

This project is deployed from the Railway dashboard. No Railway command line is required.

## Dashboard setup

1. Push this repository to GitHub, including the latest deployment files.
2. In Railway, create a project from that GitHub repository.
3. Set the web service root to the repository root so Railway uses the root `Dockerfile`.
4. Add a **PostgreSQL** database to the same project.
5. Add a volume on the web service, mounted at `/app/media`.
6. Open the web service **Variables** tab and add the variables below.
7. Generate a public Railway domain.
8. Deploy.
9. Open `/admin/` on that domain and sign in with the super administrator email and password.

Railway already provides `PORT`, `RAILWAY_PUBLIC_DOMAIN`, and `RAILWAY_PRIVATE_DOMAIN`. Leave those as they are. The image already sets `MEDIA_ROOT=/app/media` and `FRONTEND_DIST=/app/frontend_dist`.

## Required now

| Variable | Value to enter | Notes |
| --- | --- | --- |
| `DJANGO_ENV` | `production` | Turns on production security. |
| `DEBUG` | `False` | Must stay false in production. |
| `DATABASE_URL` | reference to the Postgres `DATABASE_URL` | In Railway, use **Add Reference** and choose the Postgres service. If you type it, the usual value is `${{Postgres.DATABASE_URL}}` when the database service is named `Postgres`. |
| `DATABASE_SSL` | `False` | Railway private database connections do not need SSL. |
| `DJANGO_SECRET_KEY` | a long random string | Use at least 50 random characters. |
| `AUTH_COOKIE_SECURE` | `True` | Required for HTTPS login cookies. |
| `DJANGO_SUPERUSER_EMAIL` | your admin email | Example: `admin@yourdomain.com`. Created automatically on deploy. |
| `DJANGO_SUPERUSER_PASSWORD` | a strong password | At least 10 characters, with upper case, lower case, a number, and a symbol. Do not use a password similar to the email. |

After the first successful deploy, sign in at `https://YOUR-RAILWAY-DOMAIN/admin/` with that email and password.

The deploy creates the administrator only if the email does not already exist. Changing the password variable later does not change an existing admin password. Change it from Django admin after the first login.

If these two superuser variables are missing, the production deploy stops and does not start the website.

## Add these when the domain is purchased

| Variable | Value to enter | Notes |
| --- | --- | --- |
| `CUSTOM_DOMAIN` | `bellmonttrust.com` | No `https://` and no trailing slash. The app also allows `www.bellmonttrust.com`. Replace the example with the domain you purchase. |
| `FRONTEND_URL` | `https://bellmonttrust.com` | Used in verification and password-reset emails. Include `https://`. |
| `CUSTOM_DOMAINS` | leave empty, or extra hosts | Optional. Comma-separated extra hosts if you add more domains later. |

Then:

1. Open the web service **Settings → Networking → Custom Domain**.
2. Add the purchased domain, and add `www` if you want that address too.
3. Copy the DNS records Railway shows into the domain registrar.
4. Redeploy after saving `CUSTOM_DOMAIN` and `FRONTEND_URL`.

`ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, and `CSRF_TRUSTED_ORIGINS` do not need to be set by hand. The app adds the Railway domain and the custom domain automatically.

Until the custom domain is live, the Railway URL continues to work.

## Optional, but needed for real email and uploads

| Variable | Value to enter | Notes |
| --- | --- | --- |
| `CLOUDINARY_CLOUD_NAME` | from Cloudinary | Needed for persistent logo and KYC uploads if you do not rely only on the media volume. |
| `CLOUDINARY_API_KEY` | from Cloudinary | |
| `CLOUDINARY_API_SECRET` | from Cloudinary | |
| `EMAIL_HOST` | SMTP host | Without this, emails are only written to Railway logs. |
| `EMAIL_PORT` | `587` | |
| `EMAIL_HOST_USER` | SMTP username | |
| `EMAIL_HOST_PASSWORD` | SMTP password | |
| `EMAIL_USE_TLS` | `True` | |
| `DEFAULT_FROM_EMAIL` | `Bellmont Trust Bank <noreply@yourdomain.com>` | Use an address on the purchased domain. |

## Do not set

- `PORT` — Railway sets this
- `VITE_API_URL` — production uses the same domain for the website and the API
- `RAILWAY_PUBLIC_DOMAIN` — Railway sets this
