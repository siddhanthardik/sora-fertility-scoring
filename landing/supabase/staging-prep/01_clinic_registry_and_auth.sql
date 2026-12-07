-- Phase 8C.1 — Migration A: Clinic Registry & Authentication
-- Target: sora-staging (ivkxtuoaxbcerrckbwwt)
-- Safe, repeatable SQL; does not touch consumer or membership tables.

CREATE TABLE IF NOT EXISTS public.clinic_registry (
  clinic_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  owner_name TEXT DEFAULT '',
  owner_email TEXT NOT NULL,
  notification_email TEXT DEFAULT '',
  allowed_domains JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'trial',
  verification_status TEXT NOT NULL DEFAULT 'pending',
  plan TEXT NOT NULL DEFAULT 'starter',
  usage JSONB NOT NULL DEFAULT jsonb_build_object(
    'totalAssessments', 0,
    'totalReports', 0,
    'lastAssessmentAt', null
  ),
  password_hash TEXT,
  widget_token TEXT UNIQUE,
  reset_token TEXT,
  reset_token_expires TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT clinic_registry_status_check CHECK (status IN ('active', 'trial', 'paused', 'blocked')),
  CONSTRAINT clinic_registry_verification_status_check CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  CONSTRAINT clinic_registry_allowed_domains_array_check CHECK (jsonb_typeof(allowed_domains) = 'array'),
  CONSTRAINT clinic_registry_usage_object_check CHECK (jsonb_typeof(usage) = 'object')
);

ALTER TABLE public.clinic_registry
  ADD COLUMN IF NOT EXISTS password_hash TEXT,
  ADD COLUMN IF NOT EXISTS widget_token TEXT,
  ADD COLUMN IF NOT EXISTS reset_token TEXT,
  ADD COLUMN IF NOT EXISTS reset_token_expires TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS clinic_registry_owner_email_lower_uidx
  ON public.clinic_registry (lower(owner_email));
CREATE UNIQUE INDEX IF NOT EXISTS clinic_registry_widget_token_uidx
  ON public.clinic_registry (widget_token)
  WHERE widget_token IS NOT NULL;
CREATE INDEX IF NOT EXISTS clinic_registry_reset_token_idx
  ON public.clinic_registry (reset_token)
  WHERE reset_token IS NOT NULL;
CREATE INDEX IF NOT EXISTS clinic_registry_status_idx
  ON public.clinic_registry (status);
CREATE INDEX IF NOT EXISTS clinic_registry_verification_status_idx
  ON public.clinic_registry (verification_status);
CREATE INDEX IF NOT EXISTS clinic_registry_created_at_idx
  ON public.clinic_registry (created_at DESC);

ALTER TABLE public.clinic_registry ENABLE ROW LEVEL SECURITY;

-- No anon/authenticated RLS policies: all access is server-side via SUPABASE_SERVICE_ROLE_KEY
-- after verifying httpOnly clinic_session or sora_superadmin cookies.

CREATE OR REPLACE FUNCTION public.set_clinic_registry_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_clinic_registry_updated_at ON public.clinic_registry;
CREATE TRIGGER set_clinic_registry_updated_at
BEFORE UPDATE ON public.clinic_registry
FOR EACH ROW
EXECUTE FUNCTION public.set_clinic_registry_updated_at();

CREATE OR REPLACE FUNCTION public.increment_clinic_assessment(clinic_id_input TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.clinic_registry
  SET
    usage = jsonb_set(
      jsonb_set(
        COALESCE(usage, '{}'::jsonb),
        '{totalAssessments}',
        to_jsonb(COALESCE((usage->>'totalAssessments')::int, 0) + 1),
        true
      ),
      '{lastAssessmentAt}',
      to_jsonb(NOW()::text),
      true
    ),
    updated_at = NOW()
  WHERE clinic_id = clinic_id_input;
END;
$$;

NOTIFY pgrst, 'reload schema';
