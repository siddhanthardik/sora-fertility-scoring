# SORA Phase 3 — Suite B Final Report

**Application:** `http://localhost:3000`  
**Supabase Staging Project:** `sora-staging` (`https://ivkxtuoaxbcerrckbwwt.supabase.co`)  
**Branch:** `restructure/sora-consumer-platform`  
**Date:** 2026-12-04  

---

## Final Verdict

**`SUITE B PARTIALLY PASSED`**

All non-credential, callback, logout, cookie-security, forged-token rejection, and API validation checks have **PASSED**. The 5 remaining cases that require your existing disposable staging account credentials and inbox access remain **`NOT TESTED`** (exact browser steps provided below — never simulated).

---

## 1. Verified Passing Checks

| Area | Verification | Actual Result | Status |
|---|---|---|---|
| **Email Confirmation Callback** | Signup email -> `/my-account/confirm` -> `POST /api/my-account/confirm` | Visually verified in browser; URL scrubbed; `14/14` tests pass in `tests/journey.test.mjs` | **PASS** |
| **Session Persistence** | Refresh `/my-journey` & open in new tab | Manually verified in browser | **PASS** |
| **Logout Cookie Clearing** | `POST /api/my-account/logout` | `200`; `sora_consumer_at` & `sora_consumer_rt` cleared (`Max-Age=0; HttpOnly; SameSite=lax; Path=/`) | **PASS** |
| **Post-Logout Protection** | `/my-journey/*` & `/api/my-journey/*` after logout | `307` -> `/my-account/login?next=...` on pages; `401` on all APIs | **PASS** |
| **Session Isolation / Forged Cookie Rejection** | Requests to `/my-journey` and `/api/my-journey/{overview,profile,documents,export}` with forged `sora_consumer_at` / `sora_consumer_rt` cookies | `307` -> `/my-account/login` on page; `401` `{"success":false,"message":"Authentication required."}` on all 4 APIs; all journey queries enforce `auth.uid() = user_id` RLS | **PASS** |
| **Validation & Unknown Login** | `register` (bad email / weak pw / no consent), `login` (unknown email), `forgot-password` (bad/valid-format), `reset-password` (weak pw / missing session / bad code) | `400` / `401` / non-enumerating `200` as expected | **PASS** |

> **Cross-User Isolation Note:** Two-user live isolation (`User A` vs `User B` CRUD/document checks) is covered in **Suite E** of `PHASE3_STAGING_INTEGRATION_TEST_PLAN.md`. At the session/auth layer, forged tokens are rejected (`401`/`307`), `confirm` ignores browser-supplied `userId`, and all DB/Storage queries use per-request user JWTs with PostgreSQL RLS (`auth.uid() = user_id`).

---

## 2. Remaining Untested Cases (Manual Browser / Inbox Steps Required)

These 5 cases require your existing disposable staging account credentials or inbox access (not shared in chat):

| # | Case | Exact Browser / Inbox Steps | Expected Result | Status |
|---|---|---|---|---|
| **1** | **Valid Login** | Open `http://localhost:3000/my-account/login`, enter your confirmed staging email + password, and click **Sign In**. | `POST /api/my-account/login` returns `200`, sets `httpOnly` `sora_consumer_at` & `sora_consumer_rt` cookies, and redirects to `/my-journey`. | **NOT TESTED** |
| **2** | **Wrong Password (Existing Account)** | On `/my-account/login`, enter your existing staging email + an incorrect password and submit. | `POST /api/my-account/login` returns `401`; page shows `"Invalid email or password."` and sets no cookies. | **NOT TESTED** |
| **3** | **Duplicate Registration** | On `http://localhost:3000/my-account/register`, enter your existing confirmed staging email, a valid password, check consent, and submit. | Returns non-authenticated error or non-enumerating confirmation message without issuing session cookies or overwriting the existing user's profile. | **NOT TESTED** |
| **4** | **Access-Token Refresh** | While signed in on `/my-journey`, open DevTools -> **Application -> Cookies -> `http://localhost:3000`**, delete **`sora_consumer_at`** (keep **`sora_consumer_rt`**), then refresh `/my-journey`. | `getConsumerSession()` refreshes via `sora_consumer_rt`, sets a new `sora_consumer_at` cookie, and `/my-journey` stays loaded (`200`) without redirecting to login. | **NOT TESTED** |
| **5** | **Forgot -> Email -> Reset -> Login** | 1) Confirm `http://localhost:3000/my-account/reset-password` is in `sora-staging` **Authentication -> URL Configuration -> Redirect URLs**. 2) Submit your staging email on `/my-account/forgot-password`. 3) Open the email and click the reset link. 4) Enter a new password on `/my-account/reset-password` and submit. 5) Sign out if needed and sign in on `/my-account/login` with the new password. | Reset link opens `/my-account/reset-password`, password updates (`200`), and login with the new password succeeds (`200` -> `/my-journey`). | **NOT TESTED** |
