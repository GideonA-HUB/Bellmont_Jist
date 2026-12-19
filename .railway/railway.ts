import { defineRailway, postgres, preserve, project, service, volume } from "railway/iac";

export default defineRailway(() => {
  const database = postgres("postgres");
  const media = volume("media", { sizeMB: 1024 });

  const web = service("web", {
    build: {
      builder: "DOCKERFILE",
      dockerfilePath: "Dockerfile",
    },
    healthcheck: "/api/v1/health/",
    healthcheckTimeout: 300,
    volumeMounts: {
      "/app/media": media,
    },
    env: {
      DJANGO_ENV: "production",
      DEBUG: "False",
      DATABASE_URL: database.env.DATABASE_URL,
      DATABASE_SSL: "False",
      DJANGO_SECRET_KEY: { generator: "${{secret(64)}}", isSealed: true },
      AUTH_COOKIE_SECURE: "True",
      MEDIA_ROOT: "/app/media",
      FRONTEND_DIST: "/app/frontend_dist",
      DJANGO_SUPERUSER_EMAIL: preserve(),
      DJANGO_SUPERUSER_PASSWORD: preserve(),
      CUSTOM_DOMAIN: preserve(),
      CUSTOM_DOMAINS: preserve(),
      FRONTEND_URL: preserve(),
      CLOUDINARY_CLOUD_NAME: preserve(),
      CLOUDINARY_API_KEY: preserve(),
      CLOUDINARY_API_SECRET: preserve(),
      EMAIL_HOST: preserve(),
      EMAIL_PORT: preserve(),
      EMAIL_HOST_USER: preserve(),
      EMAIL_HOST_PASSWORD: preserve(),
      EMAIL_USE_TLS: preserve(),
      DEFAULT_FROM_EMAIL: preserve(),
    },
  });

  return project("bellmont-trust-bank", {
    variables: {
      ignore: ["RAILWAY_*"],
    },
    resources: [database, media, web],
  });
});
