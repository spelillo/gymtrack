# GymTrack Replit Migration Plan

## Current Architecture

This project is not a static website. It is a full-stack application with:

- `client/`: React + Vite frontend
- `server/`: Express API server
- `shared/`: shared TypeScript schema and types
- Postgres database access through Drizzle + Neon serverless driver
- Session-based authentication with `express-session`
- PayPal subscription flows
- Gmail-based transactional email
- OpenAI-powered workout features
- PDF generation on the server
- File upload/object access through Replit object storage integration

Because of that, GitHub Pages alone cannot host the full product.

## Replit-Specific Dependencies

The main Replit ties in this repo are:

1. `.replit`
   - Replit runtime and deployment metadata
   - Replit-managed port and workflow assumptions

2. `vite.config.ts`
   - `@replit/vite-plugin-runtime-error-modal`
   - `@replit/vite-plugin-cartographer`

3. `server/objectStorage.ts`
   - hardcoded Replit sidecar endpoint `http://127.0.0.1:1106`
   - Replit object storage token/credential flow

4. Deployment assumptions in `server/index.ts`
   - single Node process serves both API and built frontend
   - currently designed around Replit deployment behavior

## What Can Stay

The product theme and most of the core functionality can be preserved:

- visual design and branding in `client/src`
- React routing and page structure
- workout tracking flows
- goals, history, friends, and social data model
- AI workout logic
- database schema in `shared/schema.ts`
- most API route business logic in `server/routes.ts`

The cheapest path is to keep the app architecture mostly intact while swapping hosting providers and replacing Replit-only integrations.

## Recommended Target Architecture

### Option A: Lowest-risk, lowest rebuild cost

Keep the current split but host it on inexpensive services:

- Frontend: Vercel or Netlify
- Backend API: Render, Railway, Fly.io, or a small VPS
- Database: Neon Postgres
- File storage: Cloudflare R2, Supabase Storage, or AWS S3
- Domain/DNS: Cloudflare

This is the best fit if the goal is to reduce monthly cost without rewriting the product.

### Option B: Static frontend + separate backend

Move the React app to static hosting and point it at an API hosted elsewhere.

- Frontend: GitHub Pages, Netlify, or Cloudflare Pages
- Backend: separate Express deployment
- Database/storage/payments/email remain server-side

This is workable, but GitHub Pages is the least convenient because:

- SPA routing needs extra setup
- environment variable handling is limited
- no built-in backend/functions for the current workload
- uploads, auth, and payments still require a separate backend anyway

### Option C: Full rebuild into a serverless stack

Refactor into:

- frontend on Vercel/Netlify/Cloudflare Pages
- API routes or serverless functions
- managed auth/session strategy
- managed object storage

This can reduce ops over time, but it is a larger rewrite because the current app assumes a persistent Express server and session cookies.

## Recommended Direction

Use Option A first.

That means:

- keep React frontend
- keep Express backend
- keep Postgres
- replace Replit-specific storage and config
- deploy frontend and backend separately

This gets you off Replit fastest while keeping behavior and themes intact.

## Core Migration Workstreams

### 1. Clean up the repo

- Remove Replit-only packages from `package.json`
- Remove `.replit`
- Remove Replit Vite plugins from `vite.config.ts`
- Archive or delete backup route files if they are no longer needed:
  - `server/routes_backup.ts`
  - `server/routes_clean_backup.ts`
  - `server/routes_new.ts`
  - `server/routes_temp.ts`

### 2. Separate frontend and backend configuration

- Add a frontend API base URL environment variable
- Update client fetches so they do not assume same-origin `/api` forever
- Keep local development proxy or same-origin dev mode for convenience

Suggested result:

- frontend can deploy independently
- backend can live at `api.yourdomain.com`

### 3. Replace Replit object storage

Current blocker:

- `server/objectStorage.ts` depends on Replit sidecar auth and storage APIs

Replace with one of:

- Cloudflare R2
- Supabase Storage
- AWS S3

Preferred low-cost choice:

- Cloudflare R2 or Supabase Storage

Required work:

- replace upload URL generation
- replace object read/download route
- migrate stored object paths if existing uploads matter

### 4. Stabilize authentication

Current auth uses:

- `express-session`
- cookie-based login state

This can stay, but production hosting must support:

- secure cookies
- correct CORS settings if frontend/backend are on different subdomains
- persistent session storage

Recommended improvements:

- move sessions to Postgres via `connect-pg-simple`
- set explicit cookie settings for production
- add CORS configuration if frontend and backend are separated by origin

### 5. Externalize secrets and environment variables

Likely required env vars:

- `DATABASE_URL`
- `SESSION_SECRET`
- `OPENAI_API_KEY`
- `GMAIL_EMAIL`
- `GMAIL_APP_PASSWORD`
- `PAYPAL_CLIENT_ID`
- `PAYPAL_CLIENT_SECRET`
- `ENCRYPTION_KEY`
- storage provider credentials

Create:

- `.env.example`
- deployment-specific env docs

### 6. Review payment integration

The active routes are PayPal-based, but the repo still contains Stripe-era schema and backup code.

Tasks:

- verify whether Stripe is truly deprecated
- remove dead Stripe dependencies if not needed
- move PayPal client ID usage out of hardcoded frontend script URLs
- confirm sandbox vs production PayPal endpoints/config

### 7. Review email delivery

Current email is Gmail SMTP through Nodemailer.

This can work initially, but better long-term options are:

- Resend
- SendGrid
- Postmark

Migration can happen later if Gmail is currently acceptable.

### 8. Keep server-only features on the backend

These should remain on the API server:

- PDF generation
- AI workout generation
- password reset flows
- uploads
- subscription lifecycle actions

Do not try to move these into GitHub Pages.

### 9. Improve data and security before relaunch

Important findings from current code:

- encrypted original passwords appear to be stored in `profileImage` temporarily
- `/api/auth/get-password` suggests password retrieval behavior that should be removed
- there are duplicate password reset routes
- some legacy code paths and backups increase maintenance risk

Before production migration:

- remove password recovery by revealing original passwords
- use one-way reset tokens only
- separate profile image storage from credential-related fields
- prune dead routes and backups

## Suggested Migration Phases

### Phase 0: Audit and freeze

- inventory current production env vars
- confirm which features are actively used
- decide which old/experimental routes can be removed
- back up database and object files

### Phase 1: Make the app host-agnostic

- remove Replit Vite plugins
- add configurable API base URL
- add `.env.example`
- prepare storage abstraction for non-Replit provider

### Phase 2: Replace storage and deployment assumptions

- implement S3/R2/Supabase-compatible object storage service
- test uploads and image delivery
- verify sessions, auth, and CORS

### Phase 3: Deploy on new infrastructure

- deploy backend first
- connect database
- load secrets
- deploy frontend
- point frontend to backend URL

### Phase 4: Hardening

- remove legacy auth/password logic
- clean dead code
- verify PayPal production setup
- add basic smoke tests

## Cheapest Practical Hosting Stack

If cost is the main driver, this is the most sensible starting stack:

- Frontend: Netlify or Cloudflare Pages
- Backend: Render starter service or Railway
- Database: Neon
- Storage: Cloudflare R2
- DNS: Cloudflare

Alternative if you want everything under GitHub branding:

- Code: GitHub
- Frontend: GitHub Pages or Vercel connected to GitHub
- Backend: Railway/Render
- Database: Neon

## Recommended First Implementation Tasks

1. Remove Replit-only frontend tooling.
2. Introduce `VITE_API_BASE_URL` and route all frontend API calls through it.
3. Replace `server/objectStorage.ts` with an S3-compatible provider.
4. Add production-ready session and CORS config.
5. Add `.env.example` and deployment docs.
6. Remove insecure password-recovery behavior before launch.

## Bottom Line

This app does not need a full rebuild to leave Replit.

It does need:

- a frontend host
- a backend host
- a database host
- a new file storage provider
- cleanup of a few risky legacy patterns

The most cost-effective plan is to refactor it into a host-agnostic React + Express app, then deploy frontend and backend separately while preserving the existing product theme and most feature logic.
