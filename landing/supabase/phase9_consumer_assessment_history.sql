-- Phase 9: Consumer Assessment History & Saved Reports (Additive Migration)
-- Target: Review before executing against staging/production. DO NOT execute automatically.
-- Stores immutable snapshots of Fertility and PCOS assessment submissions per authenticated user.

CREATE TABLE IF NOT EXISTS public.consumer_assessment_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assessment_type TEXT NOT NULL CHECK (assessment_type IN ('fertility', 'pcos')),
  assessment_version TEXT NOT NULL DEFAULT '1.0',
  submission_key TEXT,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  result_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  result_summary TEXT NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS consumer_assessment_results_user_completed_idx
  ON public.consumer_assessment_results (user_id, completed_at DESC);

CREATE INDEX IF NOT EXISTS consumer_assessment_results_user_type_idx
  ON public.consumer_assessment_results (user_id, assessment_type, completed_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS consumer_assessment_results_dedup_idx
  ON public.consumer_assessment_results (user_id, assessment_type, submission_key)
  WHERE submission_key IS NOT NULL;

ALTER TABLE public.consumer_assessment_results ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.consumer_assessment_results FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.consumer_assessment_results TO authenticated;
GRANT ALL ON public.consumer_assessment_results TO service_role;

DROP POLICY IF EXISTS "Users manage own assessment results" ON public.consumer_assessment_results;
CREATE POLICY "Users manage own assessment results" ON public.consumer_assessment_results
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

NOTIFY pgrst, 'reload schema';
