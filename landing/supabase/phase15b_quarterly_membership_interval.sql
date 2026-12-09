-- Phase 15B: Quarterly Membership Billing Interval & Benefit Reset Support
-- Additive, idempotent migration. DO NOT execute automatically against production.
-- Preserves existing 'monthly' and legacy 'yearly'/'annual' values for historical rows.

DO $$
DECLARE
  v_conname TEXT;
BEGIN
  -- 1. Extend public.consumer_entitlements.billing_interval to allow 'quarterly'
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'consumer_entitlements'
      AND column_name = 'billing_interval'
  ) THEN
    FOR v_conname IN
      SELECT c.conname
      FROM pg_constraint c
      INNER JOIN pg_class t ON t.oid = c.conrelid
      INNER JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public'
        AND t.relname = 'consumer_entitlements'
        AND c.contype = 'c'
        AND pg_get_constraintdef(c.oid) ILIKE '%billing_interval%'
    LOOP
      EXECUTE format('ALTER TABLE public.consumer_entitlements DROP CONSTRAINT IF EXISTS %I', v_conname);
    END LOOP;

    ALTER TABLE public.consumer_entitlements
      ADD CONSTRAINT consumer_entitlements_billing_interval_check
      CHECK (
        billing_interval IS NULL
        OR billing_interval IN ('monthly', 'quarterly', 'yearly')
      );
  END IF;

  -- 2. Conditionally extend Phase 10 membership_consultation_benefit_rules.reset_period
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'membership_consultation_benefit_rules'
      AND column_name = 'reset_period'
  ) THEN
    FOR v_conname IN
      SELECT c.conname
      FROM pg_constraint c
      INNER JOIN pg_class t ON t.oid = c.conrelid
      INNER JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public'
        AND t.relname = 'membership_consultation_benefit_rules'
        AND c.contype = 'c'
        AND pg_get_constraintdef(c.oid) ILIKE '%reset_period%'
    LOOP
      EXECUTE format(
        'ALTER TABLE public.membership_consultation_benefit_rules DROP CONSTRAINT IF EXISTS %I',
        v_conname
      );
    END LOOP;

    ALTER TABLE public.membership_consultation_benefit_rules
      ADD CONSTRAINT membership_consultation_benefit_rules_reset_period_check
      CHECK (reset_period IN ('membership_term', 'monthly', 'quarterly', 'annual'));
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
