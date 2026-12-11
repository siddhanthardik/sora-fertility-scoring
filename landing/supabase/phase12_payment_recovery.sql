-- Phase 12: Universal Payment Recovery Automation (Additive, Non-Destructive Migration)
-- Target: Review before executing against staging/production. DO NOT execute automatically.
-- Adds server-side recovery tracking for unpaid/failed/abandoned consumer digital orders.

CREATE TABLE IF NOT EXISTS public.consumer_payment_recoveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE REFERENCES public.consumer_orders(id) ON DELETE CASCADE,
  customer_email TEXT NOT NULL,
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('payment_failed', 'abandoned_checkout', 'manual_admin')),
  recovery_status TEXT NOT NULL DEFAULT 'pending_delay' CHECK (
    recovery_status IN (
      'pending_delay',
      'eligible',
      'sending',
      'sent',
      'delivered',
      'bounced',
      'failed',
      'recovered',
      'cancelled',
      'expired'
    )
  ),
  failed_payment_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  failure_reason TEXT,
  eligible_after TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  recovery_token_hash TEXT UNIQUE,
  token_expires_at TIMESTAMPTZ,
  email_sent_at TIMESTAMPTZ,
  resend_message_id TEXT,
  resend_delivery_status TEXT,
  recovered_at TIMESTAMPTZ,
  retry_count INTEGER NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS consumer_payment_recoveries_status_eligible_idx
  ON public.consumer_payment_recoveries (recovery_status, eligible_after);

CREATE INDEX IF NOT EXISTS consumer_payment_recoveries_email_idx
  ON public.consumer_payment_recoveries (lower(customer_email));

ALTER TABLE public.consumer_payment_recoveries ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.consumer_payment_recoveries FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.consumer_payment_recoveries TO service_role;

NOTIFY pgrst, 'reload schema';
