# SORA Fertility — Phase 2 Deployment Checklist

**Branch:** `restructure/sora-consumer-platform`  
**Status:** Ready for staging migration & Razorpay test-mode verification (not yet deployed)

---

## 1. Database Migration (Supabase)

- [ ] Review and apply `landing/supabase/phase2_consumer_commerce.sql` to the target Supabase project.
- [ ] Verify all 7 tables (`consumer_products`, `consumer_orders`, `consumer_order_items`, `consumer_payments`, `consumer_entitlements`, `consumer_access_tokens`, `consumer_webhook_events`) have RLS enabled.
- [ ] Verify private storage bucket `consumer-products` (`public = false`) exists and upload approved digital product PDFs.
- [ ] Insert approved `consumer_products` rows with `status = 'published'`, integer `price_paise`, and `currency = 'INR'`.

## 2. Required Environment Variables (Names Only)

- `SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`
- `NEXT_PUBLIC_RAZORPAY_KEY_ID`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (for order confirmation emails)

## 3. Razorpay Webhook & Live-Mode Checks

- [ ] Configure Razorpay webhook endpoint to `https://<domain>/api/billing/razorpay/webhook`.
- [ ] Subscribe to `payment.captured`, `payment.failed`, `refund.created`, and `payment.refunded`.
- [ ] Run an end-to-end Razorpay test-mode purchase and refund before switching to live keys.
- [ ] Confirm `SORA_ENABLE_DEV_SAMPLE_CATALOG` is **not** set in production.
