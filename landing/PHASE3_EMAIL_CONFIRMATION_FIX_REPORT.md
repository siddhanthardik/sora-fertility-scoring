# SORA Phase 3 — Email Confirmation Callback Fix Report

**Branch:** `restructure/sora-consumer-platform`  
**Target Staging Project:** `sora-staging` (`ivkxtuoaxbcerrckbwwt`, `https://ivkxtuoaxbcerrckbwwt.supabase.co`)  
**Date:** 2026-12-04  

---

## Status

**`IMPLEMENTATION COMPLETE — READY FOR STAGING RETEST`**

---

## 1. Root Cause Addressed

1. `POST /api/my-account/register` previously called `anonClient.auth.signUp()` without `emailRedirectTo`, causing Supabase Auth to fall back to the project Site URL (`http://localhost:3000/`) and leave confirmation tokens in the homepage URL hash.
2. There was no `/my-account/confirm` callback page or `POST /api/my-account/confirm` handler to exchange/verify the Supabase confirmation response and establish SORA's `httpOnly` session cookies (`sora_consumer_at`, `sora_consumer_rt`).

---

## 2. Files Changed

- **Modified:**
  - `landing/src/lib/consumer-auth.js` — Added `getConfiguredSiteUrl()`, `sanitizeConsumerRedirectPath()`, and `confirmConsumerAuth()`.
  - `landing/src/app/api/my-account/register/route.js` — Configured `emailRedirectTo: `${getConfiguredSiteUrl()}/my-account/confirm`` in `signUp()`.
  - `landing/src/app/my-account/login/page.js` — Added confirmation-success banner when redirected with `?confirmed=1`.
  - `landing/tests/journey.test.mjs` — Added 5 security and confirmation flow unit/integration tests.
- **Created:**
  - `landing/src/app/my-account/confirm/page.js` — Client confirmation handler supporting PKCE `code`, `token_hash`, and implicit hash tokens, with immediate URL hash/param scrubbing and clear verifying/success/fallback/error states.
  - `landing/src/app/api/my-account/confirm/route.js` — Server confirmation endpoint validating codes/tokens with Supabase Auth, upserting `consumer_profiles` using only the validated `user.id`, and setting `httpOnly` session cookies.

---

## 3. Authentication Flow Implemented

1. **Trusted Redirect Configuration (`getConfiguredSiteUrl`):**
   - Uses `NEXT_PUBLIC_SITE_URL` / `SITE_URL` when explicitly configured with a valid `https:` (or `http://localhost` / `http://127.0.0.1`) origin.
   - Falls back to `http://localhost:3000` when `NODE_ENV !== "production"` or when `NEXT_PUBLIC_SUPABASE_URL` targets staging (`ivkxtuoaxbcerrckbwwt`), and `https://sorafertility.com` in production.
   - Never constructs `emailRedirectTo` from untrusted `Host` or `X-Forwarded-Proto` headers.
2. **Client Callback (`/my-account/confirm`):**
   - Reads `code` / `token_hash` / `type` / `next` from query params and `access_token` / `refresh_token` / `expires_in` / `type` from `window.location.hash`.
   - Immediately scrubs sensitive hash/query parameters from the URL via `window.history.replaceState(null, "", window.location.pathname)`.
   - Submits to `POST /api/my-account/confirm`, then redirects authenticated users to `/my-journey` (or safe `/my-journey/...` path), or directs fallback/unauthenticated users to `/my-account/login?confirmed=1`.
3. **Server Verification (`POST /api/my-account/confirm`):**
   - Supports PKCE (`exchangeCodeForSession(code)`), OTP (`verifyOtp({ token_hash, type })`), and implicit (`getUser(accessToken)`) flows.
   - Ignores any browser-supplied `userId` / `user_id`; uses only the `user.id` returned by Supabase Auth to upsert `consumer_profiles`.
   - Sets `sora_consumer_at` and `sora_consumer_rt` cookies (`httpOnly: true`, `SameSite=Lax`, `Path=/`, `Secure` in production) via `setConsumerSessionCookies()`.
   - Never returns `access_token` or `refresh_token` in JSON and never logs tokens or credentials.
   - Rejects open redirect targets (`//...`, `http(s)://...`, `\`, non-journey paths) via `sanitizeConsumerRedirectPath()`.

---

## 4. Verification Results

- **Phase 3 Tests (`node --test landing/tests/journey.test.mjs`):** **14/14 PASSED** (`4` suites, `0` failures), covering:
  - Trusted `getConfiguredSiteUrl` resolution (`http://localhost:3000` for staging, `https://sorafertility.com` for production)
  - Valid PKCE `code` confirmation & ignoring spoofed `userId`
  - Valid implicit `accessToken` confirmation & `httpOnly; SameSite=Lax` cookie attributes
  - Missing (`400`), invalid, and expired (`401`) code/token rejection
  - Open redirect rejection, immediate `window.history.replaceState` URL scrubbing, zero token leakage in JSON, and `register/route.js` header independence
- **ESLint (`npx eslint` on all 6 changed/added files from `landing/`):** **0 errors, 0 warnings**. *(Note: repo-wide `npm --prefix landing run lint` still reports 148 pre-existing errors / 9 warnings in unrelated legacy files such as `blog/[slug]/page.js`, `pcos-assessment`, `superadmin`, `terms-of-service`, and `tools/*`.)*
- **Production Build & TypeScript (`npm --prefix landing run build`):** **Exited 0** (`Compiled successfully`, `Running TypeScript ... Finished TypeScript in 2.3s`, `96/96` static pages generated including `/my-account/confirm` and `/api/my-account/confirm`). *(Standalone `tsconfig.json` is not used in this JavaScript Next.js app.)*

---

## 5. Required Manual Supabase Configuration (`sora-staging`)

Before retesting email confirmation in staging:
1. Open **`sora-staging`** (`ivkxtuoaxbcerrckbwwt`) **Authentication -> URL Configuration -> Redirect URLs**.
2. Add:
   - `http://localhost:3000/my-account/confirm`
   - (And verify `http://localhost:3000/my-account/reset-password` is also present for password recovery.)
3. Restart `landing/scripts/start-staging.ps1` so the running Next.js server picks up the new routes, then test registration + email confirmation in the browser.
