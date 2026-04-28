# GymTrack Migration Checklist

## Phase 0: Audit

- [ ] Back up the current production database
- [ ] Back up existing uploaded files/object storage assets
- [ ] Inventory current environment variables from Replit
- [ ] Confirm which payment flow is still active in production
- [ ] Confirm whether legacy backup route files can be removed

## Phase 1: Host-Agnostic Prep

- [x] Remove Replit-only Vite plugins
- [x] Remove Replit runtime metadata from the repo
- [x] Add frontend environment support for separate API hosting
- [x] Add a runtime URL helper for `/api` and `/objects`
- [x] Add a fetch shim for existing direct relative API calls
- [x] Add `.env.example`

## Phase 2: Storage Migration

- [x] Remove PayPal/free-trial gating and launch in free mode
- [x] Replace Replit object storage with filesystem-backed uploads
- [x] Update upload URL generation
- [x] Update object download/image serving behavior
- [ ] Migrate existing uploaded assets if needed
- [ ] Swap filesystem uploads to R2/S3/Supabase later if needed

## Phase 3: Deployment Split

- [x] Choose frontend host
- [x] Choose backend host
- [x] Add deploy configs and scripts for frontend/backend split
- [x] Document backend environment variables
- [x] Document frontend `VITE_API_BASE_URL`
- [ ] Deploy backend and verify `/api/health`
- [ ] Deploy frontend and verify auth, uploads, and subscriptions

## Phase 4: Hardening

- [ ] Remove insecure password recovery behavior
- [ ] Remove dead Stripe-era code if no longer used
- [ ] Prune backup route files
- [ ] Add smoke tests for auth, workouts, and subscriptions
- [ ] Document deployment steps for non-Replit hosting
