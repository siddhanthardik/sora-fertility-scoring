# SORA Fertility — Phase 2 Test Report

**Branch:** `restructure/sora-consumer-platform`  
**Date:** 2026-12-03  

---

## 1. Automated Unit & Integration Tests (`node --test landing/tests/commerce.test.mjs`)

- **Result:** **13/13 PASSED** (`4` suites, `0` failures, `0` skipped)
- **Covered Cases:**
  - **Products:** Published products listed; draft products excluded from listing and slug lookup; invalid product IDs rejected (`404`).
  - **Checkout:** Valid checkout creates `pending` order with authoritative server price (`49900` paise / `INR`); invalid email rejected (`400`); draft product rejected (`404`); duplicate rapid checkout submissions safely reuse recent pending order.
  - **Payments & Webhooks:** Valid checkout signature accepted and grants 1 entitlement; invalid signature rejected (`400`) with order remaining `pending`; wrong order ID, wrong amount, and wrong currency rejected; `payment.failed` webhook does not grant entitlement; `payment.captured` grants entitlement and duplicate webhook event ID is idempotent (`duplicate: true`); `refund.created` sets order `refunded` and revokes entitlement (`status: "revoked"`); invalid webhook signature rejected.
  - **Fulfillment:** Authorized purchaser with valid token accesses fulfillment; unpaid/missing token (`401`), invalid token (`401`), and cross-order token guessing (`403`) are rejected.

---

## 2. Build & ESLint Results

- **Production Build (`npm --prefix landing run build`):** **PASSED** (exit code `0`, `70/70` static/dynamic pages generated).
- **ESLint (all 22 Phase 2 files):** **PASSED** (`0` errors, `0` warnings).

---

## 3. Live Server, Regression & Tracking Exclusion Tests (`http://localhost:3099`)

- `/products` -> `200`, `/products/sample-fertility-foundations-guide` -> `200`, `/products/sample-draft-unpublished-guide` -> `404`
- `/checkout?product=sample-fertility-foundations-guide` -> `200` (`ssr-adsense: false`)
- `/order/success` -> `200` (`ssr-adsense: false`), `/order/failed` -> `200` (`ssr-adsense: false`)
- `GET /api/commerce/products` -> `200` (`3` published sample products)
- `GET /api/commerce/orders/SORA-FAKE?token=badtoken` -> `401 Invalid or expired access token.`
- `POST /api/billing/razorpay/webhook` (invalid signature) -> `400 Invalid webhook signature`
- **Regression:**
  - `POST /api/assess` (`X-Sora-Access-Mode: public-consumer`) -> `200`, `success: true`
  - `POST /api/pcos-assessment` -> `200`, `success: true`
  - `/fertility-assessment`, `/pcos-assessment`, `/tools/period-calculator`, `/clinic/login`, `/crm` -> all `200`

---

## 4. Browser Verification (`1440x900`, `768x1024`, `375x812`)

- `/products`: All 3 sample product cards, INR formatting, `"Development Sample"` badges, and category filter tabs rendered cleanly with zero horizontal overflow across desktop, tablet, and mobile.
- `/products/sample-fertility-foundations-guide`: Rendered title, INR price, `"What you will receive"`, `"Intended audience"`, `"Educational Disclaimer"`, and `"Continue to Checkout"` link.
- `/checkout?product=sample-fertility-foundations-guide`: Rendered 2-column desktop / stacked mobile layout with zero horizontal overflow, email validation alert on invalid input, and `0` GTM/Meta/AdSense requests.
- `/order/success` (without valid token): Verified access is blocked (`role="alert"`) and `0` GTM/Meta/AdSense requests fire.
- **Console Errors & HTTP >= 400:** `0` console errors and `0` failed HTTP (`>=400`) requests observed.
