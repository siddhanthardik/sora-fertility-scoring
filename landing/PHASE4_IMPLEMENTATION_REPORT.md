# SORA Fertility — Phase 4 Implementation Report

**Branch:** `restructure/sora-consumer-platform`  
**Target Staging Project:** `sora-staging` (`ivkxtuoaxbcerrckbwwt`)  
**Date:** 2026-12-04  

---

## 1. Overview

Phase 4 implements **Consumer Membership Subscriptions & Server-Side Entitlements** without Razorpay/payment activation (deferred to the final phase). Access to premium features is enforced exclusively on the server via PostgreSQL RLS, read-only consumer grants, and server-side entitlement evaluation.

---

## 2. Files Created & Modified

### Created
- `landing/supabase/phase4_memberships.sql` — Phase 4 SQL migration (`membership_plans`, `user_memberships`, `membership_events`, backward-compatible `consumer_entitlements` extension, RLS policies, and `free`/`premium` plan seeds without fabricated pricing).
- `landing/src/lib/membership/validation.js` — Plan & grant payload validators, slug normalizer, default plan metadata, and free/member-only educational guide definitions.
- `landing/src/lib/membership/service.js` — Server-side entitlement evaluator (`evaluateMembershipAccess`), consumer membership state loader (`getConsumerMembershipState`), server feature gate (`requireConsumerFeatureAccess`), honest cycle/appointment insights builder (`buildCycleAndAppointmentInsights`), and admin grant/revoke/plan helpers.
- `landing/src/lib/membership/admin-auth.js` — Verified superadmin + same-origin guard (`authorizeMembershipAdmin`) wrapping `requireSuperadmin()` and `requireSameOrigin()`.
- `landing/src/app/api/membership/plans/route.js` — Public active plans API (`GET`).
- `landing/src/app/api/membership/overview/route.js` — Authenticated consumer membership status, entitlements, and audit history (`GET`).
- `landing/src/app/api/membership/content/route.js` — Free content + server-gated `scope=premium` member guides (`GET`).
- `landing/src/app/api/my-journey/premium-insights/route.js` — Server-gated cycle pattern & appointment prep summary (`GET`).
- `landing/src/app/api/superadmin/memberships/plans/route.js` — Verified superadmin plan CRUD & activation toggle (`GET`, `POST`, `PATCH`).
- `landing/src/app/api/superadmin/memberships/grants/route.js` — Verified superadmin consumer lookup, membership grant, revocation, and audit log (`GET`, `POST`, `PATCH`).
- `landing/src/app/membership/membership.module.css` — Warm Clinical styles for membership pages.
- `landing/src/app/membership/page.js` — Consumer Membership overview page.
- `landing/src/app/membership/plans/page.js` — Plans & access rules comparison page.
- `landing/src/app/my-journey/membership/page.js` — Authenticated My Journey membership status, lock states, server-gated insights, guides, and membership history.
- `landing/src/app/superadmin/memberships/page.js` — Superadmin Membership Management Console.
- `landing/tests/membership.test.mjs` — Phase 4 automated test suite (`9` tests).
- `landing/PHASE4_IMPLEMENTATION_REPORT.md`, `landing/PHASE4_DATABASE_MIGRATION_REVIEW.md`, `landing/PHASE4_TEST_REPORT.md`, `landing/PHASE4_STAGING_MIGRATION_PREFLIGHT.md`.

### Modified
- `landing/src/app/my-journey/JourneyShell.js` — Added `"Membership"` navigation item (`/my-journey/membership`).
- `landing/src/app/components/Navbar.js` — Added `"Membership"` link (`/membership`).
- `landing/src/lib/journey/auth-context.js` — Updated `next/server` import to `next/server.js` for Node ESM `--test` compatibility.

---

## 3. Access-Control & Admin Authorization Design

- **Server-Side Feature Gating:** `requireConsumerFeatureAccess(requiredFeature)` authenticates the consumer via `sora_consumer_at` / `sora_consumer_rt` cookies, queries `user_memberships` + `consumer_entitlements` using the user's RLS client, and evaluates `evaluateMembershipAccess(...)`:
  - Rejects unauthenticated callers with `401`.
  - Rejects free, expired (`expires_at <= now` or `status === "expired"`), and revoked (`revoked_at !== null` or `status === "revoked"`) callers with `403`.
  - Never trusts client-supplied plan names, membership IDs, prices, or entitlement flags.
- **No Self-Grant Path:** `anon` and `authenticated` roles have `SELECT` only on `user_memberships`, `membership_events`, and `consumer_entitlements`. All `INSERT`/`UPDATE`/`DELETE` privileges are revoked from `PUBLIC, anon, authenticated`.
- **Admin Authorization:** Uses existing HMAC-SHA256 signed `sora_superadmin` `httpOnly` cookie via `requireSuperadmin()` + `requireSameOrigin(request)`. Unauthorized callers receive `401`; cross-origin mutations receive `403`.
- **Razorpay Deferred:** No payment gateway routes or fake payment records were created; `user_memberships.source` (`'default_free' | 'admin_grant' | 'future_webhook'`) and `membership_events.actor_type` (`'system' | 'superadmin' | 'webhook'`) are ready for Phase 5 verified webhook activation.

---

## 4. Remaining Manual Steps

1. Apply `landing/supabase/phase4_memberships.sql` manually in the **`sora-staging`** (`ivkxtuoaxbcerrckbwwt`) SQL Editor.
2. Verify `membership_plans` contains seeded `free` and `premium` plans, and test admin grant/revoke via `/superadmin/memberships` against `sora-staging`.
