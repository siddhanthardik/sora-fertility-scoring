-- Phase 8C.1 — Migration B: Assessments & SORA Settings
-- Depends on: 01_clinic_registry_and_auth.sql (public.clinic_registry)
-- Target: sora-staging (ivkxtuoaxbcerrckbwwt)

CREATE TABLE IF NOT EXISTS public.assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id TEXT REFERENCES public.clinic_registry(clinic_id) ON DELETE CASCADE,
  patient_name TEXT NOT NULL,
  patient_email TEXT NOT NULL,
  patient_phone TEXT,
  age INTEGER NOT NULL,
  bmi NUMERIC,
  payload JSONB NOT NULL,
  fertistat_score INTEGER NOT NULL,
  risk_band TEXT NOT NULL,
  flagged_factors JSONB DEFAULT '[]'::jsonb,
  pdf_url TEXT,
  status TEXT DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'consultation_booked', 'archived')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS assessments_clinic_id_idx ON public.assessments(clinic_id);
CREATE INDEX IF NOT EXISTS assessments_created_at_idx ON public.assessments(created_at DESC);

ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;

-- No anon/authenticated RLS policies on public.assessments:
-- patient PHI/assessment payloads are accessible only via server-side service role.

CREATE TABLE IF NOT EXISTS public.sora_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.sora_settings ENABLE ROW LEVEL SECURITY;

-- No anon/authenticated RLS policies on public.sora_settings:
-- managed exclusively by Superadmin server-side routes using service role.

INSERT INTO public.sora_settings (key, value)
VALUES ('widgetHostUrl', '"http://localhost:3000"'::jsonb)
ON CONFLICT (key) DO NOTHING;

NOTIFY pgrst, 'reload schema';
