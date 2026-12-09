# SORA Phase 3 — Suite B Authentication Integration Test Report

**Application:** `http://localhost:3000`  
**Supabase Staging Project:** `sora-staging` (`https://ivkxtuoaxbcerrckbwwt.supabase.co`)  
**Branch:** `restructure/sora-consumer-platform`  
**Date:** 2026-12-04  

---

## Overall Status

**`SUITE B PARTIALLY PASSED`**

- **Passed:** Registration validation (`400`), Email confirmation callback & session establishment (visually verified + `14/14` unit/integration tests), Session persistence across refresh & new browser tab (manually verified), Logout cookie clearing (`Max-Age=0`, `HttpOnly`, `SameSite=lax`), Post-logout `/my-journey/*` redirects (`307`), Post-logout `/api/my-journey/*` rejections (`401`), Unknown email login (`401`), and Forgot/Reset-password API input/error validation (`400`/`401`/`200` non-enumerating).
- **Not Tested / Blocked:** Live valid login, wrong password on an existing account, duplicate registration, live staging token refresh (mocked unit test passed), and end-to-end password reset email link click (requires browser entry with disposable test credentials / inbox).

---

## 1. Staging Auth Prerequisites (`sora-staging`)

- **Email confirmation enabled:** **Yes** (`mailer_autoconfirm: false`, `disable_signup: false`, `email_enabled: true`).
- **Supabase built-in email delivery:** Verified working for signup confirmation email; subject to Supabase's built-in rate limits unless custom SMTP is configured.
- **Reset redirect URL (`http://localhost:3000/my-account/reset-password`):** Requires manual verification in `sora-staging` **Authentication -> URL Configuration -> Redirect URLs**.

---

## 2. Executed Test Cases

| Case | Flow & Input | Expected Result | Actual HTTP Status / Result | Status |
|---|---|---|---|---|
| **B-Reg-InvalidEmail** | `POST /api/my-account/register` (`not-an-email`) | `400` validation error | `400` `{"success":false,"message":"Please enter a valid email address."}` | **PASS** |
| **B-Reg-WeakPw** | `POST /api/my-account/register` (`weak`) | `400` password strength error | `400` `{"success":false,"message":"Password must be between 8 and 128 characters."}` | **PASS** |
| **B-Reg-NoConsent** | `POST /api/my-account/register` (`consentAccepted: false`) | `400` consent error | `400` `{"success":false,"message":"Please confirm you understand SORA's privacy policy and terms before registering."}` | **PASS** |
| **B-Reg-ConfirmCallback** | Signup email -> `/my-account/confirm` -> `POST /api/my-account/confirm` | Session established, URL scrubbed, redirect to `/my-journey` | Visually verified successful in browser after Strict Mode fix (`14/14` tests in `journey.test.mjs`) | **PASS** |
| **B-Session-Persist** | Refresh `/my-journey` and open `/my-journey` in a new browser tab | Authenticated session persists | Manually verified successful in browser | **PASS** |
| **B-Login-Unknown** | `POST /api/my-account/login` (unknown email) | `401` generic error | `401` `{"success":false,"message":"Invalid email or password."}` | **PASS** |
| **B-Logout-Cookies** | `POST /api/my-account/logout` | `200`, clears `sora_consumer_at` & `sora_consumer_rt` | `200` `{"success":true}`; `Set-Cookie`: `sora_consumer_at=<REDACTED>; Path=/; Max-Age=0; HttpOnly; SameSite=lax` and `sora_consumer_rt=<REDACTED>; Path=/; Max-Age=0; HttpOnly; SameSite=lax` | **PASS** |
| **B-Logout-Pages** | `GET /my-journey`, `/cycle`, `/reports`, `/settings` after logout | `307` redirect to `/my-account/login` | `307` -> `/my-account/login?next=...` on all 4 routes | **PASS** |
| **B-Logout-APIs** | `GET /api/my-journey/overview`, `/profile`, `/documents` after logout | `401` rejected | `401` `{"success":false,"message":"Authentication required."}` on all 3 endpoints | **PASS** |
| **B-ForgotPw-API** | `POST /api/my-account/forgot-password` (bad email / valid-format email) | `400` / non-enumerating `200` | `400` on invalid email; `200` `{"success":true,"message":"If an account exists for that email address, a password reset link has been sent."}` | **PASS** |
| **B-ResetPw-API** | `POST /api/my-account/reset-password` (weak pw / missing session / bad code) | `400` / `401` / `401` | `400` (weak password), `401` (missing session), `401` (`"Reset link is invalid or has expired."`) | **PASS** |

---

## 3. Not Tested / Blocked Cases

| Case | Status | Reason / Blocker |
|---|---|---|
| **Valid Login (`POST /api/my-account/login`)** | **NOT TESTED** | Requires entering disposable staging account credentials directly in the browser (credentials not shared in chat). |
| **Wrong Password (existing user)** | **NOT TESTED** | Requires an existing staging test account email. |
| **Duplicate Registration** | **NOT TESTED** | Requires re-submitting an existing staging test account email. |
| **End-to-End Password Recovery (email link -> password update -> re-login)** | **NOT TESTED / BLOCKED** | Requires disposable inbox delivery, confirming `http://localhost:3000/my-account/reset-password` in `sora-staging` Redirect URLs, and clicking the email link in the browser. |
| **Live Staging Token Refresh** | **NOT TESTED** | `getConsumerSession()` refresh logic passed mocked unit testing (`journey.test.mjs`), but live `sora-staging` refresh with an expired access token and active `sora_consumer_rt` cookie was not triggered here. |
