-- Phase 6: SORA Digital Store Enhancements (Additive & Backward-Compatible)
-- Target: sora-staging first. DO NOT execute automatically against production.
-- Extends Phase 2 consumer_products / consumer_orders / consumer_entitlements without duplicating tables.

-- 1. Extend consumer_products with display_order, is_available, and workbook/bundle product types
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'consumer_products'
  ) THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'consumer_products'
        AND column_name = 'display_order'
    ) THEN
      ALTER TABLE public.consumer_products
        ADD COLUMN display_order INTEGER NOT NULL DEFAULT 0;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'consumer_products'
        AND column_name = 'is_available'
    ) THEN
      ALTER TABLE public.consumer_products
        ADD COLUMN is_available BOOLEAN NOT NULL DEFAULT true;
    END IF;

    ALTER TABLE public.consumer_products
      DROP CONSTRAINT IF EXISTS consumer_products_product_type_check;

    ALTER TABLE public.consumer_products
      ADD CONSTRAINT consumer_products_product_type_check CHECK (
        product_type IN ('digital_guide', 'workbook', 'programme', 'toolkit', 'bundle')
      );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS consumer_products_display_order_idx
  ON public.consumer_products(status, is_available, display_order ASC, created_at DESC);

-- 2. Refund Records (linked to existing consumer_orders & consumer_payments)
CREATE TABLE IF NOT EXISTS public.consumer_refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.consumer_orders(id) ON DELETE CASCADE,
  payment_id UUID NULL REFERENCES public.consumer_payments(id) ON DELETE SET NULL,
  provider TEXT NOT NULL DEFAULT 'razorpay',
  razorpay_refund_id TEXT UNIQUE NULL,
  amount_paise INTEGER NOT NULL CHECK (amount_paise >= 0),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (char_length(currency) = 3),
  reason TEXT NULL,
  status TEXT NOT NULL DEFAULT 'processed' CHECK (
    status IN ('pending', 'processed', 'failed')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS consumer_refunds_order_id_idx
  ON public.consumer_refunds(order_id, created_at DESC);

-- 3. Secure Download Access Logs (for auditability and basic abuse monitoring)
CREATE TABLE IF NOT EXISTS public.consumer_download_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entitlement_id UUID NULL REFERENCES public.consumer_entitlements(id) ON DELETE SET NULL,
  order_id UUID NULL REFERENCES public.consumer_orders(id) ON DELETE SET NULL,
  product_id UUID NULL REFERENCES public.consumer_products(id) ON DELETE SET NULL,
  user_id UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  customer_email TEXT NOT NULL,
  access_channel TEXT NOT NULL DEFAULT 'library' CHECK (
    access_channel IN ('library', 'guest_token')
  ),
  ip_hash TEXT NULL,
  user_agent TEXT NULL,
  downloaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS consumer_download_logs_entitlement_idx
  ON public.consumer_download_logs(entitlement_id, downloaded_at DESC);
CREATE INDEX IF NOT EXISTS consumer_download_logs_order_idx
  ON public.consumer_download_logs(order_id, downloaded_at DESC);
CREATE INDEX IF NOT EXISTS consumer_download_logs_user_idx
  ON public.consumer_download_logs(user_id, downloaded_at DESC);

-- 4. Enable Row Level Security & Restrict Privileges
ALTER TABLE public.consumer_refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consumer_download_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.consumer_refunds, public.consumer_download_logs
  FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.consumer_download_logs TO authenticated;
GRANT ALL ON public.consumer_refunds, public.consumer_download_logs TO service_role;

DROP POLICY IF EXISTS "Users can view own download logs" ON public.consumer_download_logs;
CREATE POLICY "Users can view own download logs"
  ON public.consumer_download_logs FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

NOTIFY pgrst, 'reload schema';
