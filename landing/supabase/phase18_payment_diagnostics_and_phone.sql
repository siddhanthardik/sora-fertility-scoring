-- Phase 18: Payment Failure Diagnostics, Mobile Number Collection & Checkout Conversion Analytics
-- Additive, non-destructive migration.
-- Target: Review and test in STAGING before applying to production. DO NOT execute automatically.

-- 1. Customer phone, attribution & reconciliation tracking on consumer_orders
ALTER TABLE public.consumer_orders
  ADD COLUMN IF NOT EXISTS customer_phone TEXT,
  ADD COLUMN IF NOT EXISTS customer_phone_country_code TEXT,
  ADD COLUMN IF NOT EXISTS phone_consent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_reconciled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS attribution JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS consumer_orders_phone_idx
  ON public.consumer_orders (customer_phone)
  WHERE customer_phone IS NOT NULL;

-- 2. Detailed Razorpay failure diagnostics, reference IDs & attempt tracking on consumer_payments
ALTER TABLE public.consumer_payments
  DROP CONSTRAINT IF EXISTS consumer_payments_verified_via_check;

ALTER TABLE public.consumer_payments
  ADD CONSTRAINT consumer_payments_verified_via_check
  CHECK (verified_via IN ('signature', 'webhook', 'api', 'checkout_callback'));

ALTER TABLE public.consumer_payments
  ADD COLUMN IF NOT EXISTS payment_method TEXT,
  ADD COLUMN IF NOT EXISTS error_code TEXT,
  ADD COLUMN IF NOT EXISTS error_description TEXT,
  ADD COLUMN IF NOT EXISTS error_source TEXT,
  ADD COLUMN IF NOT EXISTS error_step TEXT,
  ADD COLUMN IF NOT EXISTS error_reason TEXT,
  ADD COLUMN IF NOT EXISTS bank_reference_id TEXT,
  ADD COLUMN IF NOT EXISTS event_source TEXT CHECK (
    event_source IS NULL OR event_source IN ('checkout_callback', 'webhook', 'reconciliation', 'server_api')
  ),
  ADD COLUMN IF NOT EXISTS attempt_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS failed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS attempt_number INTEGER NOT NULL DEFAULT 1 CHECK (attempt_number >= 1);

CREATE INDEX IF NOT EXISTS consumer_payments_order_attempt_idx
  ON public.consumer_payments (order_id, attempt_number ASC);

-- 3. Optional diagnostic error summary on consumer_webhook_events
ALTER TABLE public.consumer_webhook_events
  ADD COLUMN IF NOT EXISTS error_summary JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 4. Non-sensitive Checkout Conversion Funnel Analytics (Phase 6)
CREATE TABLE IF NOT EXISTS public.consumer_checkout_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id TEXT,
  event_name TEXT NOT NULL CHECK (
    event_name IN (
      'product_page_viewed',
      'checkout_started',
      'razorpay_order_created',
      'razorpay_checkout_opened',
      'payment_attempted',
      'payment_failed',
      'payment_captured',
      'purchase_completed'
    )
  ),
  order_ref TEXT,
  product_slug TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  utm_content TEXT,
  landing_page TEXT,
  referrer_category TEXT,
  device_category TEXT,
  browser_category TEXT,
  is_in_app_browser BOOLEAN NOT NULL DEFAULT FALSE,
  in_app_browser_name TEXT,
  amount_paise INTEGER CHECK (amount_paise IS NULL OR amount_paise >= 0),
  currency TEXT DEFAULT 'INR',
  dedupe_key TEXT UNIQUE,
  event_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS consumer_checkout_events_name_ts_idx
  ON public.consumer_checkout_events (event_name, event_timestamp DESC);

CREATE INDEX IF NOT EXISTS consumer_checkout_events_order_ref_idx
  ON public.consumer_checkout_events (order_ref)
  WHERE order_ref IS NOT NULL;

ALTER TABLE public.consumer_checkout_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.consumer_checkout_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.consumer_checkout_events TO service_role;

NOTIFY pgrst, 'reload schema';
