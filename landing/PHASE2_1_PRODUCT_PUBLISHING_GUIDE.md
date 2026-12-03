# SORA Fertility — Phase 2.1 Digital Product Publishing Guide

**Target Table:** `public.consumer_products`  
**Private Storage Bucket:** `consumer-products` (`public = false`)  
**Audience:** SORA Administrators (No public admin endpoint is exposed for product publishing)

---

## 1. Required Product Fields

| Column | Type / Constraint | Notes |
|---|---|---|
| `slug` | `TEXT UNIQUE NOT NULL` | URL-safe lowercase slug (e.g. `fertility-foundations-guide`) |
| `title` | `TEXT NOT NULL` | Display title |
| `short_description` | `TEXT NOT NULL` | Card summary shown on `/products` |
| `description` | `TEXT NOT NULL` | Full description shown on `/products/[slug]` and `/order/success` |
| `category` | `TEXT NOT NULL` | Must be one of: `'Fertility Education'`, `'IVF Preparation'`, `'PCOS Education'`, `'Fertility Planning'`, `'Pregnancy Preparation'` |
| `product_type` | `TEXT NOT NULL` | Must be one of: `'digital_guide'`, `'programme'`, `'toolkit'` |
| `price_paise` | `INTEGER NOT NULL >= 0` | Authoritative price in integer minor units (e.g. `49900` = ₹499) |
| `currency` | `TEXT NOT NULL DEFAULT 'INR'` | 3-letter ISO currency code (`'INR'` for India Phase 2) |
| `status` | `TEXT NOT NULL DEFAULT 'draft'` | `'draft'` (hidden), `'published'` (live), or `'archived'` (hidden) |
| `cover_image_url` | `TEXT` | Public image path (e.g. `/hero-fertility.jpg` or public CDN URL) |
| `what_you_receive` | `JSONB` | Array of bullet strings, e.g. `'["PDF Guide", "Checklist"]'::jsonb` |
| `intended_audience` | `TEXT` | Clear audience description |
| `storage_bucket` | `TEXT DEFAULT 'consumer-products'` | Keep `'consumer-products'` |
| `storage_object_path` | `TEXT` | Path inside `consumer-products` bucket (never exposed in `/api/commerce/products`) |

---

## 2. Step-by-Step Publishing Procedure (Staging / Production)

### Step A — Upload the Paid PDF to Private Storage
1. Open Supabase Dashboard -> **Storage** -> **`consumer-products`** (confirm **Public: No**).
2. Upload the approved PDF file (e.g., `guides/your-guide-name.pdf`).
3. Copy the exact object path (`guides/your-guide-name.pdf`). Do **not** create public storage policies.

### Step B — Insert as `draft` First & Validate
Run in the Supabase SQL Editor (replace values with your approved product details):

```sql
INSERT INTO public.consumer_products (
  slug, title, short_description, description,
  category, product_type, price_paise, currency,
  status, cover_image_url, what_you_receive,
  intended_audience, storage_bucket, storage_object_path
) VALUES (
  'your-guide-slug',
  'Your Approved Guide Title',
  'Concise summary for the product card.',
  'Detailed educational overview.',
  'Fertility Education',
  'digital_guide',
  49900,
  'INR',
  'draft',
  '/hero-fertility.jpg',
  '["Downloadable PDF guide", "Appointment preparation checklist"]'::jsonb,
  'Individuals seeking structured reproductive-health education.',
  'consumer-products',
  'guides/your-guide-name.pdf'
);
```

Verify the `draft` row is **NOT** returned by `GET /api/commerce/products` or `/products/your-guide-slug` (must return `404`).

### Step C — Publish & Verify
1. Update `status` to `'published'`:
   ```sql
   UPDATE public.consumer_products
   SET status = 'published', updated_at = NOW()
   WHERE slug = 'your-guide-slug';
   ```
2. Verify:
   - `GET /api/commerce/products` returns the product with `price_paise: 49900`, `currency: "INR"`, and **no** `storage_object_path`.
   - `/products` and `/products/your-guide-slug` render the product card and detail page.
   - `/checkout?product=your-guide-slug` displays the exact ₹499 INR server price.
   - After a verified test-mode Razorpay purchase, `/order/success` unlocks the 300-second signed PDF download URL via `/api/commerce/fulfillment/[orderRef]`.
