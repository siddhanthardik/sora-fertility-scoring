# SORA Phase 3 — Email Confirmation Callback Audit

**Branch:** `restructure/sora-consumer-platform`  
**Application:** `http://localhost:3000`  
**Staging Supabase Project:** `sora-staging` (`ivkxtuoaxbcerrckbwwt`)  
**Date:** 2026-12-04  

---

## Conclusion

**`CONFIRMATION CALLBACK BUG FOUND`**

---

## 1. Root Cause Summary

1. **Missing `emailRedirectTo` in Registration (`register/route.js`):**
   - In [`landing/src/app/api/my-account/register/route.js`](src/app/api/my-account/register/route.js) (lines 53–61), `anonClient.auth.signUp()` passes `options: { data: { display_name } }` **without `emailRedirectTo`**.
   - As a result, Supabase Auth falls back to the project's **Site URL** (`http://localhost:3000` in `sora-staging`), redirecting the user to `/` after verifying the email.
2. **No Confirmation Callback Route or Hash Handler:**
   - Inspected `landing/src/app/api/my-account/` (`forgot-password`, `login`, `logout`, `register`, `reset-password`) and `landing/src/app/my-account/` (`forgot-password`, `login`, `register`, `reset-password`).
   - There is **no** `/my-account/confirm` page, **no** `/api/my-account/confirm` or `/api/my-account/callback` handler, and **no** client-side hash fragment handler on `/`.
3. **SORA Session Is Never Established:**
   - SORA's authentication ([`consumer-auth.js`](src/lib/consumer-auth.js) and [`auth-context.js`](src/lib/journey/auth-context.js)) relies exclusively on server-set `httpOnly` cookies (`sora_consumer_at` and `sora_consumer_rt`).
   - Because URL hash fragments (`#access_token=...&refresh_token=...&type=signup`) are never sent to Next.js servers and no client script reads them to exchange for cookies, **the user is NOT authenticated in SORA** after clicking the confirmation link, and the tokens remain exposed in the browser URL bar/history on `/`.

---

## 2. Detailed Inspection Findings

- **Is the user confirmed in Supabase Auth?**
  - **Yes.** Supabase's `/auth/v1/verify` endpoint marks the user's email as confirmed in `auth.users` before redirecting to `http://localhost:3000/` with `#access_token=...&refresh_token=...&type=signup`. The user can sign in manually via `/my-account/login`, but automatic post-confirmation login and confirmation feedback fail.
- **Is the user authenticated in SORA after clicking the email link?**
  - **No.** Neither `sora_consumer_at` nor `sora_consumer_rt` is set. Navigating to `/my-journey` triggers [`src/proxy.js`](src/proxy.js) to redirect to `/my-account/login?next=%2Fmy-journey`.
- **Additional Note on `consumer_profiles.consent_accepted_at`:**
  - In `register/route.js` (lines 70–92), `consumer_profiles` (including `consent_accepted_at`) is only upserted when `signUp()` returns an immediate `session`. When email confirmation is enabled (`mailer_autoconfirm: false`), `register/route.js` skips the profile upsert, and `login/route.js` later upserts `consumer_profiles` without `consent_accepted_at`.
- **Can the confirmation callback safely establish a SORA session?**
  - **Yes.** A dedicated `/my-account/confirm` client page + `POST /api/my-account/confirm` server endpoint can verify the Supabase token (or PKCE `code`) server-side via `anonClient.auth.getUser(accessToken)` (or `exchangeCodeForSession(code)`), immediately scrub the URL hash, upsert `consumer_profiles`, and set `httpOnly`, `SameSite=Lax` cookies via `setConsumerSessionCookies()`.

---

## 3. Recommended Fix (Not Yet Applied)

1. **Set `emailRedirectTo` in `landing/src/app/api/my-account/register/route.js`:**
   - Compute `origin` from `request.headers.get("host")` (using `http` for `localhost`/`127.0.0.1` and `https` otherwise, matching `forgot-password/route.js`) and pass `emailRedirectTo: "${proto}://${host}/my-account/confirm"` inside `signUp({ options: { emailRedirectTo, data: ... } })`.
2. **Add `/my-account/confirm` (`landing/src/app/my-account/confirm/page.js`):**
   - On mount, read `access_token` / `refresh_token` / `expires_in` / `type` from `window.location.hash` (or `code` / `token_hash` from `searchParams`), **immediately clear the URL hash** with `window.history.replaceState(null, "", window.location.pathname)`, and `POST` to `/api/my-account/confirm`.
   - Show a clear confirmation-success state and redirect to `/my-journey` (if session cookies were established) or `/my-account/login?confirmed=1` (if no tokens were present or exchange failed).
3. **Add `POST /api/my-account/confirm` (`landing/src/app/api/my-account/confirm/route.js`):**
   - Validate `accessToken` via `anonClient.auth.getUser(accessToken)` (or `exchangeCodeForSession(code)`), ensure `consumer_profiles` is upserted, set `sora_consumer_at` and `sora_consumer_rt` `httpOnly` cookies via `setConsumerSessionCookies()`, and return `{ success: true }`.
4. **Update `sora-staging` Supabase URL Configuration:**
   - Add `http://localhost:3000/my-account/confirm` (alongside `http://localhost:3000/my-account/reset-password`) to **Authentication -> URL Configuration -> Redirect URLs**.
