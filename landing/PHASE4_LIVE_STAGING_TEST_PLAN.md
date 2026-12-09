# SORA Phase 4 — Live Staging Integration Test Plan

**Branch:** `restructure/sora-consumer-platform`  
**Target:** `http://localhost:3000` -> `sora-staging` (`ivkxtuoaxbcerrckbwwt`)  
**Date:** 2026-12-04  

---

## Safety & Data Preservation

- Uses two disposable staging test users (`phase4_a_<ts>@example.com` and `phase4_b_<ts>@example.com`) created via `sora-staging` Admin API (`email_confirm: true`) and authenticated through `POST /api/my-account/login` (`httpOnly` cookies).
- Preserves all existing user accounts and records (including existing `2026-11-22` cycle records).
- Cleans up only the temporary Phase 4 test records and the two disposable test accounts.
- Never prints secrets, tokens, passwords, or cookies.

---

## Live Integration Test Matrix

| # | Test Case | Expected Result |
|---|---|---|
| **1** | `GET /api/membership/plans` | `200`, returns real DB `free` and `premium` plans with `access_rules.features`. |
| **2** | New user without paid membership (`User A`) | `GET /api/membership/overview` -> `200`, `effectiveStatus: "free"`, `effectiveTier: "free"`. |
| **3** | Self-grant prevention | Direct Supabase RLS `INSERT` by `User A` into `user_memberships` and `consumer_entitlements` fails (`42501` / permission denied); `PATCH /api/my-journey/profile` with `plan_code`/`is_premium` does not grant premium. |
| **4** | Unauthorized admin API access | Unauthenticated `GET/POST/PATCH /api/superadmin/memberships/{plans,grants}` and consumer-cookie requests return `401`. |
| **5** | Authorized superadmin grant | Sign in via `POST /api/superadmin/session` (with `SORA_SUPERADMIN_PASSWORD` + `Origin: http://localhost:3000`), then `POST /api/superadmin/memberships/grants` for `User A` (`premium`, future `expiresAt`) -> `201`. |
| **6** | Membership overview reflects grant | `User A` `GET /api/membership/overview` -> `200`, `effectiveStatus: "active"`, `effectiveTier: "premium"`, `events` includes `granted`. |
| **7** | Server-side entitlement gating | Free `User B`: `GET /api/membership/content?scope=premium` -> `403`, `GET /api/my-journey/premium-insights` -> `403`. Active `User A`: both return `200` with unlocked guides and computed insights. |
| **8** | Revocation immediately removes access | Superadmin `PATCH /api/superadmin/memberships/grants` revokes `User A`'s membership -> `200`; `User A` `GET /api/my-journey/premium-insights` and `GET /api/membership/content?scope=premium` immediately return `403` (`membershipStatus: "revoked"`). |
| **9** | Expired membership denied | Grant `User A` a membership with `expiresAt` 2 seconds in the future (or past `expires_at` via admin), wait until past `expires_at`, verify `GET /api/my-journey/premium-insights` and `GET /api/membership/content?scope=premium` return `403` (`membershipStatus: "expired"`). |
| **10** | Cross-user isolation (`User A` vs `User B`) | `User B` (`GET /api/membership/overview`, direct RLS query for `User A`'s `user_id`) sees zero of `User A`'s memberships, entitlements, or events. |
| **11** | Phase 2 one-time entitlements unaffected | Existing `consumer_entitlements` table and Phase 2 regression suite remain intact; `product_id` nullable coexists with `one_time` schema. |
| **12** | Phase 3 journey functionality intact | `User A` creates, reads, and deletes a cycle record via `/api/my-journey/cycle` (`201`/`200`/`200`), and pre-existing `2026-11-22` cycle record count is unchanged. |
