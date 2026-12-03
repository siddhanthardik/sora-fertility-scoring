# SORA Fertility — Phase 2.1 Implementation Report

**Branch:** `restructure/sora-consumer-platform`  
**Date:** 2026-12-03  
**Objective:** Transition `/products` and `/api/commerce/products` to a strictly database-backed catalogue with sample products disabled by default and never exposed in staging or production.

---

## 1. Files Changed

### Modified
- `landing/src/lib/commerce/catalog.js` — Disabled sample products by default; restricted `allowSampleCatalogFallback()` strictly to `NODE_ENV === "development"` AND `SORA_ENABLE_DEV_SAMPLE_CATALOG === "true"` AND `!isStagingOrProductionSupabase()`; returned `[]` / `null` directly when `supabaseAdmin` returns a valid response; added `toPublicProductDTO()` to strip `storage_object_path`, `storage_bucket`, and `metadata`; replaced `.or()` in `getPublishedProductByIdOrSlug()` with UUID-validated `.eq("id" | "slug", identifier)`.
- `landing/src/app/api/commerce/products/route.js` — Applied `toPublicProductDTO()` projection so `storage_object_path` and internal fields are never exposed.
- `landing/src/app/products/page.js` — Passed `toPublicProductDTO` projections to `ClientProducts`.
- `landing/src/app/products/ClientProducts.js` — Redesigned the empty-catalogue state in the Warm Clinical palette (`#FAF7F2`, `#FFFFFF`, `#B85D6F`, `#5E7C6B`, `#242124`) with a message that digital guides are being prepared and links to `/tools` and `/blog`; hid empty category tabs when no products exist.
- `landing/src/app/products/products.module.css` — Added Warm Clinical empty-state card, icon wrap, sage pill, and CTA styles.
- `landing/src/app/checkout/page.js` — Passed `toPublicProductDTO(product)` so `storage_object_path` is never serialized into client props.
- `landing/.env.staging.local.example` — Set `SORA_ENABLE_DEV_SAMPLE_CATALOG=false` by default.
- `landing/tests/commerce.test.mjs` — Added tests for empty DB catalogue, sample fallback disabled by default, sample fallback blocked in staging/production, and `toPublicProductDTO` stripping `storage_object_path`.

### Created
- `landing/PHASE2_1_IMPLEMENTATION_REPORT.md` — This report.
- `landing/PHASE2_1_PRODUCT_PUBLISHING_GUIDE.md` — Administrator procedure for uploading PDFs to `consumer-products` and publishing `consumer_products` rows.

---

## 2. Verification Results

- **Automated Tests (`node --test landing/tests/commerce.test.mjs`):** **16/16 PASSED** (`4` suites, `0` failures).
- **ESLint (`npm --prefix landing run lint -- ...` on all 6 modified JS/MJS files):** **PASSED** (`0` errors, `0` warnings).
- **Production Build (`npm --prefix landing run build`):** **PASSED** (exit code `0`, `70/70` pages).

---

## 3. Compliance & Remaining Blockers

- **Safety Confirmed:** `.env.local` and `.env.staging.local` were not modified; no SQL migrations or DB inserts/deletes were run; no files were uploaded; no payments or deployments occurred.
- **Remaining Blocker for Live Storefront:** `sora-staging.public.consumer_products` currently has `0` rows, so `/products` renders the new empty-catalogue state and `/api/commerce/products` returns `{ success: true, products: [] }` until an administrator publishes genuine products using `PHASE2_1_PRODUCT_PUBLISHING_GUIDE.md`.
