-- Phase 8: First-Login Fertility Profile Onboarding (Additive Migration)
-- Target: Review before executing against staging/production. DO NOT execute automatically.
-- Extends public.consumer_profiles without duplicating profile tables or existing columns.

ALTER TABLE public.consumer_profiles
  ADD COLUMN IF NOT EXISTS fertility_goal TEXT
    CHECK (fertility_goal IS NULL OR fertility_goal IN (
      'trying_to_conceive',
      'planning_future',
      'understanding_health',
      'tracking_pcos',
      'not_sure'
    )),
  ADD COLUMN IF NOT EXISTS last_period_start DATE,
  ADD COLUMN IF NOT EXISTS usual_cycle_length INTEGER
    CHECK (usual_cycle_length IS NULL OR (usual_cycle_length >= 14 AND usual_cycle_length <= 90)),
  ADD COLUMN IF NOT EXISTS shortest_cycle_length INTEGER
    CHECK (shortest_cycle_length IS NULL OR (shortest_cycle_length >= 14 AND shortest_cycle_length <= 90)),
  ADD COLUMN IF NOT EXISTS longest_cycle_length INTEGER
    CHECK (longest_cycle_length IS NULL OR (longest_cycle_length >= 14 AND longest_cycle_length <= 90)),
  ADD COLUMN IF NOT EXISTS cycle_regularity TEXT
    CHECK (cycle_regularity IS NULL OR cycle_regularity IN (
      'very_regular',
      'mostly_regular',
      'sometimes_irregular',
      'frequently_irregular',
      'not_sure'
    )),
  ADD COLUMN IF NOT EXISTS usual_period_duration TEXT
    CHECK (usual_period_duration IS NULL OR usual_period_duration IN (
      '1_3',
      '4_5',
      '6_7',
      'more_than_7',
      'varies',
      'dont_know'
    )),
  ADD COLUMN IF NOT EXISTS tracks_ovulation_tests BOOLEAN,
  ADD COLUMN IF NOT EXISTS tracks_basal_temperature BOOLEAN,
  ADD COLUMN IF NOT EXISTS tracks_cervical_mucus BOOLEAN,
  ADD COLUMN IF NOT EXISTS tracks_symptoms BOOLEAN,
  ADD COLUMN IF NOT EXISTS fertility_onboarding_completed BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS fertility_onboarding_completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS fertility_onboarding_deferred_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS fertility_onboarding_version INTEGER NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'consumer_profiles_cycle_range_check'
  ) THEN
    ALTER TABLE public.consumer_profiles
      ADD CONSTRAINT consumer_profiles_cycle_range_check
      CHECK (
        shortest_cycle_length IS NULL
        OR longest_cycle_length IS NULL
        OR longest_cycle_length >= shortest_cycle_length
      );
  END IF;
END $$;

-- Preserve strict owner-only RLS
ALTER TABLE public.consumer_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own profile" ON public.consumer_profiles;
CREATE POLICY "Users manage own profile" ON public.consumer_profiles
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

NOTIFY pgrst, 'reload schema';
