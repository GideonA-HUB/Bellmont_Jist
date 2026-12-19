# Railway project

This directory defines one Railway project for Bellmont Trust Bank:

- `web`: a single service that builds the React app and serves it with the Django API
- `postgres`: the production database
- `media`: a persistent volume for uploaded files when Cloudinary is not configured

Dashboard deployment does not need the Railway command line. Follow `RAILWAY_VARIABLES.md`.

If the Railway command line is available later:

```bash
npm install
railway login
railway link
railway config plan
railway config apply
```

Set the super administrator, custom domain, Cloudinary, and email variables in Railway after the first apply. The generated `DJANGO_SECRET_KEY` is sealed on first apply.
