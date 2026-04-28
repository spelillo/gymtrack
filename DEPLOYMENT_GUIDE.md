# Deployment Guide

## Recommended stack

- Frontend: Netlify
- Backend API: Railway
- Database: Neon Postgres
- Upload storage: Railway volume mounted into the API service
- DNS: Cloudflare or your registrar

This setup keeps the frontend free to host, keeps the backend cheap to start, and preserves uploaded profile images with a persistent volume.

## Frontend on Netlify

This repo includes [netlify.toml](/Users/seanpelillo/Documents/GymTrack/netlify.toml) so Netlify can build the frontend correctly.

### Netlify settings

- Build command: `npm run build:client`
- Publish directory: `dist/public`

### Netlify environment variables

- `VITE_API_BASE_URL=https://your-api-service.up.railway.app`

### Notes

- SPA routing is handled by the redirect rule in `netlify.toml`.
- The frontend should point only to the backend base URL, not to a full `/api/...` path.

## Backend on Railway

This repo includes [railway.json](/Users/seanpelillo/Documents/GymTrack/railway.json) for Railway config-as-code.

### Railway service settings

- Root directory: `/`
- Build command: `npm run build:server`
- Start command: `npm run start:server`
- Healthcheck path: `/api/health`

### Railway environment variables

- `DATABASE_URL`
- `SESSION_SECRET`
- `ENCRYPTION_KEY`
- `OPENAI_API_KEY`
- `GMAIL_EMAIL`
- `GMAIL_APP_PASSWORD`
- `FRONTEND_URL=https://your-netlify-site.netlify.app`
- `SERVE_FRONTEND=false`
- `UPLOADS_DIR=/data/uploads`

### Railway volume

Create one volume and mount it at:

- `/data`

Because the app writes uploads under `UPLOADS_DIR`, setting `UPLOADS_DIR=/data/uploads` will keep profile images persistent across restarts and deploys.

## Database on Neon

### Neon setup

- Create a Postgres database
- Copy the connection string into `DATABASE_URL` on Railway
- Run schema sync with `npm run db:push` from your local machine after setting `DATABASE_URL`

## Deploy order

1. Create the Neon database.
2. Create the Railway backend service.
3. Add backend environment variables.
4. Create and mount the Railway volume at `/data`.
5. Deploy the Railway backend and verify `https://your-api-service.../api/health`.
6. Create the Netlify frontend site from this repo.
7. Set `VITE_API_BASE_URL` in Netlify to the Railway backend URL.
8. Redeploy the frontend.
9. Update `FRONTEND_URL` in Railway to the final Netlify URL if it changed.

## Smoke test checklist

- Landing page loads from Netlify
- Sign up works
- Login works
- Workout plans load
- Create workout session works
- Profile image upload works
- Profile image still exists after backend restart/redeploy
- `/api/health` reports healthy

## Current caveats

- Backend file uploads are now stored on disk, so the Railway volume is important.
- If you move the backend to a provider without persistent disk, uploads should be migrated to object storage such as Cloudflare R2.
- `npm run check` still has pre-existing repo type errors outside the deployment work; `npm run build` is the current verification path.
