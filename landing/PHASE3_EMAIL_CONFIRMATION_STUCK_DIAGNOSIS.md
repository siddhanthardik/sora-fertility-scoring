# SORA Phase 3 — Email Confirmation Stuck State Diagnosis

**Project:** `D:\SORA`  
**App:** `landing/`  
**Branch:** `restructure/sora-consumer-platform`  
**Staging:** `sora-staging` (`ivkxtuoaxbcerrckbwwt`)  
**Date:** 2026-12-04  

---

## 1. Exact Root Cause

The stuck `"Confirming your email address and signing you in..."` screen is a **client-side React 19 Strict Mode lifecycle bug** in [`landing/src/app/my-account/confirm/page.js`](src/app/my-account/confirm/page.js) (lines 16–108), **not** a Supabase Auth or server API failure.

Specifically, `ConfirmAccountContent` combines a `useRef` one-shot guard (`startedRef`) with a `cancelled` cleanup flag across an `async` `fetch`:

1. **Mount 1 (React Dev Strict Mode):**
   - `startedRef.current` is `false`, so it sets `startedRef.current = true`.
   - Extracts the confirmation token/code, scrubs the URL via `window.history.replaceState(...)`, and calls `fetch("/api/my-account/confirm", { method: "POST", ... })`.
2. **Strict Mode Simulated Unmount (while `fetch` is in flight):**
   - React 19 Strict Mode runs the `useEffect` cleanup function: `cancelled = true;`.
3. **Mount 2 (Strict Mode Remount):**
   - Line 17 (`if (startedRef.current) return;`) **exits immediately**, so Mount 2 performs no fetch and schedules no state updates.
4. **Mount 1 `fetch` Resolves (`200 OK`):**
   - The server succeeds and sets the `httpOnly` session cookies, **but** line 83 (`if (cancelled) return;`) sees `cancelled === true` from Strict Mode's cleanup and **returns silently** before calling `setStatus("success")`, `router.replace("/my-journey")`, or any error/fallback state.
   - As a result, the component stays permanently on its initial `status = "verifying"` state (`"Confirming your email address and signing you in..."`).

---

## 2. Observed Evidence

1. **Live Next.js Staging Server Log (`task-812.log`):**
   ```text
   POST /api/my-account/register 200 in 2.8s (next.js: 87ms, application-code: 2.7s)
   GET /my-account/confirm 200 in 1548ms (next.js: 515ms, application-code: 1033ms)
   POST /api/my-account/confirm 200 in 1917ms (next.js: 1024ms, application-code: 893ms)
   ```
   - `GET /my-account/confirm` served `200`.
   - The browser **did** extract the confirmation parameters and **did** send `POST /api/my-account/confirm`.
   - `POST /api/my-account/confirm` validated the user with Supabase Auth, upserted `consumer_profiles`, set the `sora_consumer_at` / `sora_consumer_rt` `httpOnly` cookies, and returned **`200`** in `1917ms`.
   - There is **no** subsequent `GET /my-journey` request in the server log because `if (cancelled) return;` aborted client-side state transition and navigation right after `res.json()`.

2. **Code Trace (`landing/src/app/my-account/confirm/page.js`):**
   - Lines 17–18: `if (startedRef.current) return; startedRef.current = true;`
   - Lines 48, 83, 98, 105–107: `let cancelled = false;` -> `if (cancelled) return;` -> `return () => { cancelled = true; };`
   - Because `startedRef.current` prevents Mount 2 from running while `cancelled` discards Mount 1's response, any `fetch` that takes longer than the synchronous Strict Mode mount-unmount-remount cycle (~0ms vs 1917ms) is guaranteed to discard its own result.

3. **Server-Side Confirmation (`confirm/route.js` & `consumer-auth.js`):**
   - `POST /api/my-account/confirm` calls `confirmConsumerAuth(body, { anonClient })`, sets `sora_consumer_at` and `sora_consumer_rt` (`httpOnly`, `SameSite=Lax`, `Path=/`), and returns `{ success: true, authenticated: true, redirectTo: "/my-journey", user: { id, email } }`. No server-side errors occurred.

---

## 3. Recommended Fix

Update [`landing/src/app/my-account/confirm/page.js`](src/app/my-account/confirm/page.js):
1. **Remove the `cancelled` flag that discards the in-flight one-shot confirmation result.** Keep `startedRef` (with a separate `mountedRef` only if needed, or better yet, let the `startedRef`-guarded one-shot confirmation complete its `setStatus(...)` and navigation without cancelling on Strict Mode's simulated unmount!).
2. **Use `window.location.assign(targetUrl)` (or `router.replace` + `router.refresh` with `window.location.assign` fallback)** once `POST /api/my-account/confirm` returns `200` so the browser performs a clean navigation to `/my-journey` with the newly set `httpOnly` cookies and zero stale client router state.
3. **Ensure all error/network-failure branches** transition `status` out of `"verifying"` into `"fallback"` or `"error"` so the UI can never hang in the loading state.
4. **Add a regression test** in `landing/tests/journey.test.mjs` verifying `confirm/page.js` does not combine a `startedRef` early-return guard with a `cancelled` cleanup guard that drops the confirmation response.
