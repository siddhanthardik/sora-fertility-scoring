-- Phase 2: Isolated Consumer Digital Commerce Schema (India / INR / Razorpay)
-- Completely isolated from clinic_registry, assessments, leads, and sora_packages.
-- Do not apply automatically to production; review and run via Supabase SQL editor / CLI.

-- 1. Consumer Digital Products Catalog
CREATE TABLE IF NOT EXISTS public.consumer_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  short_description TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN (
      'Fertility Education',
      'IVF Preparation',
      'PCOS Education',
      'Fertility Planning',
      'Pregnancy Preparation'
    )
  ),
  product_type TEXT NOT NULL DEFAULT 'digital_guide' CHECK (
    product_type IN ('digital_guide', 'programme', 'toolkit')
  ),
  price_paise INTEGER NOT NULL CHECK (price_paise >= 0),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (char_length(currency) = 3),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  cover_image_url TEXT,
  what_you_receive JSONB NOT NULL DEFAULT '[]'::jsonb,
  intended_audience TEXT,
  storage_bucket TEXT DEFAULT 'consumer-products',
  storage_object_path TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS consumer_products_status_idx ON public.consumer_products(status);
CREATE INDEX IF NOT EXISTS consumer_products_category_idx ON public.consumer_products(category);

-- 2. Consumer Orders (supports guest checkout now and user_id in Phase 3)
CREATE TABLE IF NOT EXISTS public.consumer_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_ref TEXT UNIQUE NOT NULL,
  user_id UUID NULL,
  customer_email TEXT NOT NULL,
  customer_name TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'paid', 'failed', 'cancelled', 'refunded')
  ),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (char_length(currency) = 3),
  subtotal_paise INTEGER NOT NULL CHECK (subtotal_paise >= 0),
  total_paise INTEGER NOT NULL CHECK (total_paise >= 0),
  provider TEXT NOT NULL DEFAULT 'razorpay',
  razorpay_order_id TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS consumer_orders_email_idx ON public.consumer_orders(lower(customer_email));
CREATE INDEX IF NOT EXISTS consumer_orders_user_id_idx ON public.consumer_orders(user_id);
CREATE INDEX IF NOT EXISTS consumer_orders_status_idx ON public.consumer_orders(status);

-- 3. Immutable Order Items Snapshot
CREATE TABLE IF NOT EXISTS public.consumer_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.consumer_orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.consumer_products(id) ON DELETE RESTRICT,
  product_slug TEXT NOT NULL,
  product_title TEXT NOT NULL,
  unit_price_paise INTEGER NOT NULL CHECK (unit_price_paise >= 0),
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (char_length(currency) = 3),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS consumer_order_items_order_id_idx ON public.consumer_order_items(order_id);

-- 4. Consumer Payments
CREATE TABLE IF NOT EXISTS public.consumer_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.consumer_orders(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'razorpay',
  razorpay_order_id TEXT NOT NULL,
  razorpay_payment_id TEXT UNIQUE NOT NULL,
  amount_paise INTEGER NOT NULL CHECK (amount_paise >= 0),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (char_length(currency) = 3),
  status TEXT NOT NULL CHECK (
    status IN ('created', 'authorized', 'captured', 'failed', 'refunded')
  ),
  verified_via TEXT NOT NULL CHECK (verified_via IN ('signature', 'webhook', 'api')),
  raw_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS consumer_payments_order_id_idx ON public.consumer_payments(order_id);

-- 5. Consumer Entitlements (ready for one-time, free, and future Phase 4 membership)
CREATE TABLE IF NOT EXISTS public.consumer_entitlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NULL,
  customer_email TEXT NOT NULL,
  order_id UUID REFERENCES public.consumer_orders(id) ON DELETE SET NULL,
  product_id UUID NOT NULL REFERENCES public.consumer_products(id) ON DELETE RESTRICT,
  access_type TEXT NOT NULL DEFAULT 'one_time' CHECK (
    access_type IN ('one_time', 'membership', 'free')
  ),
  plan_code TEXT NULL,
  billing_interval TEXT NULL CHECK (billing_interval IS NULL OR billing_interval IN ('monthly', 'yearly')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked', 'expired')),
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NULL,
  revoked_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (order_id, product_id)
);

CREATE INDEX IF NOT EXISTS consumer_entitlements_email_idx ON public.consumer_entitlements(lower(customer_email));
CREATE INDEX IF NOT EXISTS consumer_entitlements_user_id_idx ON public.consumer_entitlements(user_id);

-- 6. Hashed Guest Access Tokens (never store plaintext tokens)
CREATE TABLE IF NOT EXISTS public.consumer_access_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.consumer_orders(id) ON DELETE CASCADE,
  customer_email TEXT NOT NULL,
  token_hash TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  last_accessed_at TIMESTAMPTZ NULL,
  revoked_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS consumer_access_tokens_order_id_idx ON public.consumer_access_tokens(order_id);

-- 7. Idempotent Webhook Event Log
CREATE TABLE IF NOT EXISTS public.consumer_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL DEFAULT 'razorpay',
  provider_event_id TEXT UNIQUE NOT NULL,
  event_type TEXT NOT NULL,
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  processing_status TEXT NOT NULL DEFAULT 'processed' CHECK (
    processing_status IN ('processed', 'ignored', 'failed')
  ),
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security on all consumer commerce tables
ALTER TABLE public.consumer_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consumer_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consumer_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consumer_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consumer_entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consumer_access_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consumer_webhook_events ENABLE ROW LEVEL SECURITY;

-- Public can read ONLY published products
DROP POLICY IF EXISTS "Public can view published consumer products" ON public.consumer_products;
CREATE POLICY "Public can view published consumer products"
  ON public.consumer_products FOR SELECT
  USING (status = 'published');

-- Orders, order items, payments, entitlements, access tokens, and webhook events
-- have no public anon SELECT/INSERT/UPDATE/DELETE policies; all access is mediated
-- server-side via service role with signature/token verification.
-- Phase 3 will add auth.uid() = user_id policies when consumer auth is introduced.

-- Private storage bucket for paid digital product files
INSERT INTO storage.buckets (id, name, public)
VALUES ('consumer-products', 'consumer-products', false)
ON CONFLICT (id) DO NOTHING;

NOTIFY pgrst, 'reload schema';
