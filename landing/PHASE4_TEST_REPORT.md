# SORA Phase 4 — Test Report

**Branch:** `restructure/sora-consumer-platform`  
**Target:** `http://localhost:3000` -> `sora-staging` (`ivkxtuoaxbcerrckbwwt`)  
**Date:** 2026-12-04  

---

## 1. Automated & Regression Test Results

| Suite | Command | Result | Details |
|---|---|---|---|
| **Phase 4 Membership & Entitlements** | `node --test landing/tests/membership.test.mjs` | **9/9 PASSED** (`2` suites, `0` failures) | Free access allowed, free denied premium, active premium allowed, expired denied, revoked denied, plan/grant validation, user-scoped queries, admin grant/revoke + audit events, insights math, read-only consumer RLS & admin guard checks |
| **Phase 2 Commerce Regression** | `node --test landing/tests/commerce.test.mjs` | **16/16 PASSED** (`4` suites, `0` failures) | Zero regressions |
| **Phase 3 Fertility Journey Regression** | `node --test landing/tests/journey.test.mjs` | **14/14 PASSED** (`4` suites, `0` failures) | Zero regressions |
| **ESLint (17 Phase 4 files)** | `npx eslint ...` (from `landing/`) | **0 errors, 0 warnings** | Exited `0` |
| **Production Build** | `npm --prefix landing run build` | **PASSED (exit 0)** | `Compiled successfully in 100s`, `Finished TypeScript in 2.5s`, `104/104` static pages |

---

## 2. Route & Security Smoke Tests (`http://localhost:3000`)

| Method & Path | Expected | Actual Status | Result |
|---|---|---|---|
| `GET /membership` | `200` | `200` | **PASS** |
| `GET /membership/plans` | `200` | `200` | **PASS** |
| `GET /my-journey/membership` (unauth) | `307` -> `/my-account/login` | `307` (`loc:/my-account/login?next=%2Fmy-journey%2Fmembership`) | **PASS** |
| `GET /api/membership/plans` | `200` | `200` | **PASS** |
| `GET /api/membership/content?scope=free` | `200` | `200` | **PASS** |
| `GET /api/membership/content?scope=premium` (unauth) | `401` | `401` | **PASS** |
| `GET /api/membership/overview` (unauth) | `401` | `401` | **PASS** |
| `GET /api/my-journey/premium-insights` (unauth) | `401` | `401` | **PASS** |
| `GET /api/superadmin/memberships/plans` (unauth) | `401` | `401` | **PASS** |
| `POST /api/superadmin/memberships/grants` (unauth) | `401` | `401` | **PASS** |
| `GET /superadmin/memberships` | `200` | `200` | **PASS** |

---

## 3. Pending Live Staging DB Checks

End-to-end live DB plan seeding and superadmin grant/revoke persistence in `sora-staging` depend on manually applying `landing/supabase/phase4_memberships.sql` in the `sora-staging` SQL Editor first (not executed automatically per Phase 4 safety rules).
