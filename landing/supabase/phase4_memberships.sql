-- Phase 4: Consumer Membership Subscriptions & Server-Side Entitlements
-- Target: sora-staging (DO NOT execute automatically or against production)
-- Compatible with Phase 2 (consumer_entitlements) and Phase 3 (auth.users / consumer_profiles).
-- Razorpay / payment activation is explicitly deferred to the final phase.

-- 1. Configurable Membership Plans
CREATE TABLE IF NOT EXISTS public.membership_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  tier_code TEXT NOT NULL DEFAULT 'free',
  description TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  benefits JSONB NOT NULL DEFAULT '[]'::jsonb,
  access_rules JSONB NOT NULL DEFAULT '{}'::jsonb,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS membership_plans_active_order_idx
  ON public.membership_plans(is_active, display_order ASC);

-- 2. User Memberships (Server-managed; users can read own only)
CREATE TABLE IF NOT EXISTS public.user_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES public.membership_plans(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (
    status IN ('active', 'expired', 'revoked', 'pending')
  ),
  source TEXT NOT NULL DEFAULT 'admin_grant' CHECK (
    source IN ('default_free', 'admin_grant', 'future_webhook')
  ),
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NULL,
  revoked_at TIMESTAMPTZ NULL,
  notes TEXT NULL,
  granted_by TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT user_memberships_dates_check CHECK (expires_at IS NULL OR expires_at > starts_at)
);

CREATE INDEX IF NOT EXISTS user_memberships_user_status_idx
  ON public.user_memberships(user_id, status, created_at DESC);

-- Enforce at most one active membership per user
CREATE UNIQUE INDEX IF NOT EXISTS user_memberships_one_active_idx
  ON public.user_memberships(user_id)
  WHERE status = 'active';

-- 3. Membership Audit Events / History
CREATE TABLE IF NOT EXISTS public.membership_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  membership_id UUID NULL REFERENCES public.user_memberships(id) ON DELETE SET NULL,
  plan_id UUID NULL REFERENCES public.membership_plans(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'granted',
      'activated',
      'renewed',
      'expired',
      'revoked',
      'plan_changed',
      'entitlement_granted',
      'entitlement_revoked'
    )
  ),
  actor_type TEXT NOT NULL DEFAULT 'superadmin' CHECK (
    actor_type IN ('system', 'superadmin', 'webhook')
  ),
  actor_id TEXT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS membership_events_user_created_idx
  ON public.membership_events(user_id, created_at DESC);

-- 4. Extend Phase 2 consumer_entitlements safely for membership entitlements
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'consumer_entitlements'
  ) THEN
    ALTER TABLE public.consumer_entitlements
      ALTER COLUMN product_id DROP NOT NULL;

    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'consumer_entitlements'
        AND column_name = 'membership_id'
    ) THEN
      ALTER TABLE public.consumer_entitlements
        ADD COLUMN membership_id UUID NULL REFERENCES public.user_memberships(id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'consumer_entitlements'
        AND column_name = 'plan_id'
    ) THEN
      ALTER TABLE public.consumer_entitlements
        ADD COLUMN plan_id UUID NULL REFERENCES public.membership_plans(id) ON DELETE SET NULL;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'consumer_entitlements'
        AND column_name = 'feature_key'
    ) THEN
      ALTER TABLE public.consumer_entitlements
        ADD COLUMN feature_key TEXT NULL;
    END IF;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS consumer_entitlements_membership_idx
  ON public.consumer_entitlements(membership_id);

-- 5. Enable Row Level Security & Restrict Privileges
ALTER TABLE public.membership_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membership_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.membership_plans, public.user_memberships, public.membership_events
  FROM PUBLIC, anon, authenticated;

-- Public & authenticated can read active membership plans only
GRANT SELECT ON public.membership_plans TO anon, authenticated;
-- Authenticated users can read ONLY their own memberships, events, and entitlements
GRANT SELECT ON public.user_memberships, public.membership_events TO authenticated;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'consumer_entitlements'
  ) THEN
    GRANT SELECT ON public.consumer_entitlements TO authenticated;
  END IF;
END $$;

-- Service role retains full server-side administrative control
GRANT ALL ON public.membership_plans, public.user_memberships, public.membership_events
  TO service_role;

-- 6. Strict Read-Only Consumer RLS Policies (No client self-grant/update/delete)
DROP POLICY IF EXISTS "Public can view active membership plans" ON public.membership_plans;
CREATE POLICY "Public can view active membership plans"
  ON public.membership_plans FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "Users can view own memberships" ON public.user_memberships;
CREATE POLICY "Users can view own memberships"
  ON public.user_memberships FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view own membership events" ON public.membership_events;
CREATE POLICY "Users can view own membership events"
  ON public.membership_events FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'consumer_entitlements'
  ) THEN
    DROP POLICY IF EXISTS "Users can view own entitlements" ON public.consumer_entitlements;
    CREATE POLICY "Users can view own entitlements"
      ON public.consumer_entitlements FOR SELECT
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END $$;

-- 7. Seed Initial Plans (No fabricated pricing)
INSERT INTO public.membership_plans (slug, name, tier_code, description, is_active, benefits, access_rules, display_order)
VALUES
  (
    'free',
    'SORA Free Account',
    'free',
    'Private personal fertility journal, basic cycle records, daily check-ins, and free educational tools.',
    true,
    '[
      "Private personal profile and data export",
      "Cycle date logging and basic calendar view",
      "Daily symptom, mood, and energy journal",
      "Basic chronological timeline",
      "Free educational guides and calculators"
    ]'::jsonb,
    '{"tier":"free","features":["basic_profile","basic_cycle","basic_journal","basic_timeline","free_guides"]}'::jsonb,
    1
  ),
  (
    'premium',
    'SORA+ Membership',
    'premium',
    'Expanded cycle pattern insights, appointment preparation summaries, and member-only fertility education guides.',
    true,
    '[
      "Everything in SORA Free Account",
      "Server-verified cycle length & symptom pattern insights",
      "Structured appointment preparation summary",
      "Member-only fertility & IVF preparation guides"
    ]'::jsonb,
    '{"tier":"premium","features":["basic_profile","basic_cycle","basic_journal","basic_timeline","free_guides","advanced_cycle_insights","appointment_prep_summary","member_learning_guides"]}'::jsonb,
    2
  )
ON CONFLICT (slug) DO NOTHING;

NOTIFY pgrst, 'reload schema';
