# SORA Fertility — Wave 2, Batch D (Membership & Commerce) Visual Review

**Stitch Project:** `SORA Fertility Redesign` (`projects/4852751252885096001`)  
**Design System:** `SORA Warm Botanical Editorial` (`assets/12366701825955301591`)  
**Export Location:** `landing/design-review/wave-2/batch-d-commerce/`  

---

## 1. Screen Inventory & Export Status (14 / 14 Retrieved)

| # | Route | Device | Stitch Screen ID | Exported Preview | Status |
|---|---|---|---|---|---|
| 1 | `/membership` | Desktop | `cc78583821f541d199fa0bca01872b64` | `01-membership-desktop.png` | Retrieved & Inspected |
| 2 | `/membership` | Mobile | `67201d299c5947f788892b039d5e92a6` | `02-membership-mobile.png` | Retrieved & Inspected |
| 3 | `/membership/plans` | Desktop | `3ff7a741f7df449395a48abf30b2625a` | `03-membership-plans-desktop.png` | Retrieved & Inspected |
| 4 | `/membership/plans` | Mobile | `a9006212e75740ef8e0248b4cccc1c87` | `04-membership-plans-mobile.png` | Retrieved & Inspected |
| 5 | `/products` | Desktop | `3bc08f100c9245028d13530debf7b4e5` | `05-products-listing-desktop.png` | Retrieved & Inspected |
| 6 | `/products` | Mobile | `e30215c59ae649efa8e45bb1b718cb23` | `06-products-listing-mobile.png` | Retrieved & Inspected |
| 7 | `/products/[slug]` | Desktop | `5e1016747fe049d6b58bfb2d09103fa2` | `07-product-detail-desktop.png` | Retrieved & Inspected |
| 8 | `/products/[slug]` | Mobile | `9a66192168ec47699b91d687e1d38390` | `08-product-detail-mobile.png` | Retrieved & Inspected |
| 9 | `/checkout` | Desktop | `7e2c4bc701b9407ca0e96b1a1ca8c19b` | `09-checkout-desktop.png` | Retrieved & Inspected |
| 10 | `/checkout` | Mobile | `2afecdf4b7334be99ab79e981a731685` | `10-checkout-mobile.png` | Retrieved & Inspected |
| 11 | `/order/success` | Desktop | `60c93b4079a84f23b5a4f0f3c60ee8a8` | `11-order-success-desktop.png` | Retrieved & Inspected |
| 12 | `/order/success` | Mobile | `e77e27bbc7ca4d9db62c52971e038e36` | `12-order-success-mobile.png` | Retrieved & Inspected |
| 13 | `/order/failed` | Desktop | `1a0a68c23810476589069ab810a7a1f0` | `13-order-failed-desktop.png` | Retrieved & Inspected |
| 14 | `/order/failed` | Mobile | `5125afb9ab204262adf0eda0cfd47936` | `14-order-failed-mobile.png` | Retrieved & Inspected |

---

## 2. Design Decisions & Preserved Application Functionality

1. **Header & Footer Consistency:** All 7 desktop screens (`01`, `03`, `05`, `07`, `09`, `11`, `13`) use the unified `TopNavBar` (`Fertility Journey | PCOS | Free Tools | Learn | My Journey` with `8px` solid rose button) and 3-column `SiteFooter` (`Explore`, `Company & Account`, `Legal`). All 7 mobile screens stack cleanly at `390px`.
2. **Honest Membership Presentation (`/membership`, `/membership/plans`):**
   - Preserves the exact `free` vs. `premium` (`SORA+ Membership`) tier structure and server-enforced entitlement framing without fabricated prices, countdowns, or aggressive upsells.
   - `/membership` includes the `Transparent Staging Notice` explaining that online subscription billing is deferred and SORA+ access is audited server-side.
   - `/membership/plans` uses a clean 3-column entitlement comparison table on desktop (`03`) rather than repetitive pricing cards.
3. **Curated Digital Guides Storefront (`/products`, `/products/[slug]`):**
   - Preserves `PRODUCT_CATEGORIES` (`All`, `Fertility Education`, `IVF Preparation`, `PCOS Education`, `Fertility Planning`, `Pregnancy Preparation`) and `PRODUCT_TYPE_LABELS` (`Digital Guide`, `Structured Programme`, `Planning Toolkit`), plus the graceful empty state (`05`).
   - `/products/[slug]` presents cover image, category/type, price, description, `What you will receive`, `Intended audience`, `Continue to Checkout →`, and `Educational Disclaimer` without fabricated reviews or author credentials.
4. **Checkout & Order States (`/checkout`, `/order/success`, `/order/failed`):**
   - `/checkout` preserves `Email Address *` and `Full Name (optional)` paired with the `Order Summary` panel and `Continue to Payment` CTA (no fake card inputs or pretend Razorpay success state).
   - `/order/success` presents calm verification confirmation + `Download Digital Guide (PDF)` without fabricated transaction IDs or shipping promises; implementation also preserves the loading (`Verifying your order status...`) and missing-token error state.
   - `/order/failed` clearly states that no digital product entitlement was activated and provides `Return to Digital Guides` + `Contact Support`.

---

## 3. Issues & Implementation Notes

1. **Button Color on `02-membership-mobile.png`:** `Start Free` rendered as solid charcoal `#242124` instead of the clean white/bordered `.sora-btn-secondary` used on `01` and `04`. Standardize on `.sora-btn-secondary` during implementation.
2. **Cover Image Crop on `06-products-listing-mobile.png`:** The first card's AI-generated thumbnail has a faint browser-bar sliver at the top edge; implementation will use real `product.cover_image_url || "/hero-fertility.jpg"` assets from Supabase.
3. **Conditional States to Preserve in Code:**
   - `/membership`: conditional `Your Current Status` banner when a consumer session is active.
   - `/checkout`: empty state when no `?product=` slug is provided (`Select a digital product`).
   - `/order/success`: loading state and missing/invalid `orderRef`/`token` error state (`Access cannot be granted from URL parameters alone`).
   - `/order/failed`: conditional `Reference: {orderRef}` display when `?order=` is present.

---

## 4. Recommendation

**Recommendation: APPROVE BATCH D**

All 14 Membership & Commerce screens are complete, exported, and visually inspected. Application source code in `landing/src/` remains completely unchanged. Awaiting your approval before any further waves or implementation.
