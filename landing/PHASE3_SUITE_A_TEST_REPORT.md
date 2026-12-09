# SORA Phase 3 — Suite A Unauthenticated Security Test Report

**Target:** `http://localhost:3000` (Staging launcher `landing/scripts/start-staging.ps1` -> `sora-staging` `ivkxtuoaxbcerrckbwwt`)  
**Branch:** `restructure/sora-consumer-platform`  
**Date:** 2026-12-04  

---

## Result

**`SUITE A PASSED`**

All 18 unauthenticated checks (8 private journey pages, 8 protected API endpoints, and 2 consumer auth pages for tracking exclusion) passed without errors.

---

## 1. Private Journey Pages (Unauthenticated Redirect Check)

| Test URL | Actual HTTP Status & Redirect | Expected Result | Status | Error Details |
|---|---|---|---|---|
| `http://localhost:3000/my-journey` | `307` -> `/my-account/login?next=%2Fmy-journey` | Redirect to `/my-account/login` | **PASS** | None |
| `http://localhost:3000/my-journey/cycle` | `307` -> `/my-account/login?next=%2Fmy-journey%2Fcycle` | Redirect to `/my-account/login` | **PASS** | None |
| `http://localhost:3000/my-journey/journal` | `307` -> `/my-account/login?next=%2Fmy-journey%2Fjournal` | Redirect to `/my-account/login` | **PASS** | None |
| `http://localhost:3000/my-journey/medications` | `307` -> `/my-account/login?next=%2Fmy-journey%2Fmedications` | Redirect to `/my-account/login` | **PASS** | None |
| `http://localhost:3000/my-journey/reports` | `307` -> `/my-account/login?next=%2Fmy-journey%2Freports` | Redirect to `/my-account/login` | **PASS** | None |
| `http://localhost:3000/my-journey/appointments` | `307` -> `/my-account/login?next=%2Fmy-journey%2Fappointments` | Redirect to `/my-account/login` | **PASS** | None |
| `http://localhost:3000/my-journey/timeline` | `307` -> `/my-account/login?next=%2Fmy-journey%2Ftimeline` | Redirect to `/my-account/login` | **PASS** | None |
| `http://localhost:3000/my-journey/settings` | `307` -> `/my-account/login?next=%2Fmy-journey%2Fsettings` | Redirect to `/my-account/login` | **PASS** | None |

---

## 2. Protected Journey API Endpoints (Unauthenticated Rejection Check)

| Test URL | Actual HTTP Status & Body | Expected Result | Status | Error Details |
|---|---|---|---|---|
| `http://localhost:3000/api/my-journey/overview` | `401` (`{"success":false,"message":"Authentication required."}`) | HTTP `401` | **PASS** | None |
| `http://localhost:3000/api/my-journey/profile` | `401` (`{"success":false,"message":"Authentication required."}`) | HTTP `401` | **PASS** | None |
| `http://localhost:3000/api/my-journey/cycle` | `401` (`{"success":false,"message":"Authentication required."}`) | HTTP `401` | **PASS** | None |
| `http://localhost:3000/api/my-journey/journal` | `401` (`{"success":false,"message":"Authentication required."}`) | HTTP `401` | **PASS** | None |
| `http://localhost:3000/api/my-journey/medications` | `401` (`{"success":false,"message":"Authentication required."}`) | HTTP `401` | **PASS** | None |
| `http://localhost:3000/api/my-journey/appointments` | `401` (`{"success":false,"message":"Authentication required."}`) | HTTP `401` | **PASS** | None |
| `http://localhost:3000/api/my-journey/documents` | `401` (`{"success":false,"message":"Authentication required."}`) | HTTP `401` | **PASS** | None |
| `http://localhost:3000/api/my-journey/export` | `401` (`{"success":false,"message":"Authentication required."}`) | HTTP `401` | **PASS** | None |

---

## 3. Consumer Auth Pages (Tracking & Indexing Exclusion Check)

| Test URL | Actual HTTP Status & HTML Inspection | Expected Result | Status | Error Details |
|---|---|---|---|---|
| `http://localhost:3000/my-account/login` | `200`; `adsense: false`, `gtm: false`, `meta: false`, `noindex: true` | `200`, no AdSense/GTM/Meta Pixel scripts | **PASS** | None |
| `http://localhost:3000/my-account/register` | `200`; `adsense: false`, `gtm: false`, `meta: false`, `noindex: true` | `200`, no AdSense/GTM/Meta Pixel scripts | **PASS** | None |
