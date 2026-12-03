# SORA — Staging Product Catalogue Source Report

**Branch:** `restructure/sora-consumer-platform`  
**Staging Project:** `sora-staging` (`ivkxtuoaxbcerrckbwwt`)  
**Date:** 2026-12-03  
**Scope:** Read-only investigation (no code, env, or DB records modified)

---

## 1. Executive Finding: Source of the 3 Sample Products

- **Database State (`sora-staging`):** A read-only `GET https://ivkxtuoaxbcerrckbwwt.supabase.co/rest/v1/consumer_products?select=id,slug,title,status,price_paise,currency` returned **HTTP `200`** with `[]` (**0 rows**). No sample products exist in the `sora-staging` `consumer_products` table.
- **Actual Source:** The 3 products returned by `GET http://localhost:3000/api/commerce/products` (`[Sample] Fertility Foundations Digital Guide`, `[Sample] IVF Preparation Companion`, `[Sample] PCOS & Cycle Awareness Handbook`) come from the hardcoded **`DEV_SAMPLE_PRODUCTS`** fallback array in `landing/src/lib/commerce/catalog.js` (lines 7–97).

---

## 2. Exact Fallback Conditions (`landing/src/lib/commerce/catalog.js`)

In `listPublishedProducts()` (lines 107–142):
1. First queries `supabaseAdmin.from("consumer_products").select("*").eq("status", "published")`.
2. Only returns database rows if `!error && Array.isArray(data) && data.length > 0` (line 127).
3. When `consumer_products` has `0` published rows (or is unreachable), it checks `allowSampleCatalogFallback()` (lines 99–104):
   ```js
   function allowSampleCatalogFallback() {
     return (
       process.env.NODE_ENV !== "production" ||
       process.env.SORA_ENABLE_DEV_SAMPLE_CATALOG === "true"
     );
   }
   ```
4. Both conditions are true in local staging (`next dev` sets `NODE_ENV=development`, and `.env.staging.local` sets `SORA_ENABLE_DEV_SAMPLE_CATALOG=true`).
5. In production (`next start`, `NODE_ENV=production`) without `SORA_ENABLE_DEV_SAMPLE_CATALOG=true`, `allowSampleCatalogFallback()` returns `false` and `listPublishedProducts()` returns `[]`.

---

## 3. Draft / Unpublished Product Exclusion

- **Database Queries:** `listPublishedProducts()`, `getPublishedProductBySlug()`, and `getPublishedProductByIdOrSlug()` all filter `.eq("status", "published")`, and RLS on `consumer_products` enforces `USING (status = 'published')` for `anon`/`authenticated`.
- **Fallback Array:** `DEV_SAMPLE_PRODUCTS` includes a 4th item (`sample-draft-unpublished-guide`, `status: "draft"`), which is filtered out by `.filter(p => p.status === "published")`. Confirmed `GET /api/commerce/products` returns only the 3 `published` items.

---

## 4. Sample Product Safeguards & Watchpoints

- **Visual Labelling:** Each sample product title is prefixed `[Sample]`, includes `metadata: { is_sample: true }`, and renders a `"Development Sample"` badge on `/products` (`ClientProducts.js:76`) and `/products/[slug]` (`[slug]/page.js:48`).
- **Production Safety:** Sample products cannot appear in production (`NODE_ENV === "production"`) unless `SORA_ENABLE_DEV_SAMPLE_CATALOG=true` is explicitly set.
- **Staging Checkout Foreign-Key Limitation:** Because `sample-*` UUIDs (`00000000-0000-4000-8000-000000000101..103`) are hardcoded in memory and do **not** exist in `sora-staging.public.consumer_products`, attempting a real DB-backed `createPendingOrder()` (`consumer_order_items.product_id REFERENCES consumer_products(id)`) for a hardcoded sample product will fail with a PostgreSQL foreign-key constraint error until at least one real product row is inserted into `consumer_products`.
- **Checkout UI Note:** `ClientCheckout.js` does not currently render the `"Development Sample"` badge if a sample slug is passed.

---

## 5. Price Storage & INR Paise Verification

- `consumer_products.price_paise` is `INTEGER NOT NULL CHECK (price_paise >= 0)` with `currency = 'INR'`.
- Sample values (`49900`, `99900`, `59900`) are stored in integer paise.
- `formatPriceMinorUnits()` (`src/lib/commerce/format.js:15-24`) divides `amountPaise` by `100` to render `₹499`, `₹999`, `₹599`.
- `createConsumerCheckout()` (`src/lib/commerce/service.js:61-106`) enforces `product.currency === "INR"` and integer `price_paise > 0`, passing `amount: product.price_paise` directly to Razorpay `orders.create()`.

---

## 6. How an Administrator Can Safely Add & Publish Real Products

1. Upload any downloadable PDF asset to the private **`consumer-products`** Supabase Storage bucket (e.g., `guides/fertility-foundations.pdf`).
2. Insert the product row into **`public.consumer_products`** in `sora-staging` (initially with `status = 'draft'` to review, then update to `status = 'published'`):
   - Required fields: `slug`, `title`, `short_description`, `description`, `category` (one of the 5 allowed categories), `product_type` (`digital_guide` | `programme` | `toolkit`), `price_paise` (integer paise, e.g. `49900` for ₹499), `currency = 'INR'`, `status = 'published'`, `storage_bucket = 'consumer-products'`, `storage_object_path`.
3. As soon as **at least 1** `published` row exists in `consumer_products`, `listPublishedProducts()` automatically returns the live Supabase rows instead of `DEV_SAMPLE_PRODUCTS`.
4. To test empty-catalog behavior in staging without sample fallback, set `SORA_ENABLE_DEV_SAMPLE_CATALOG=false` and test under `next build && next start` (`NODE_ENV=production`).
