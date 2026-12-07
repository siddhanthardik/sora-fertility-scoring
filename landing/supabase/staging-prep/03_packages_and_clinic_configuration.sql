-- Phase 8C.1 — Migration C: Packages & Clinic Configuration
-- Depends on: 01_clinic_registry_and_auth.sql (public.clinic_registry)
-- Target: sora-staging (ivkxtuoaxbcerrckbwwt)

ALTER TABLE public.clinic_registry
  ADD COLUMN IF NOT EXISTS feature_toggles JSONB NOT NULL DEFAULT '{"whiteLabeling": false, "customWebhooks": false, "csvExport": false}'::jsonb,
  ADD COLUMN IF NOT EXISTS widget_config JSONB NOT NULL DEFAULT '{"primaryColor": "#000000", "buttonText": "Start Assessment"}'::jsonb,
  ADD COLUMN IF NOT EXISTS report_settings JSONB NOT NULL DEFAULT '{"allowPremium": true, "whiteLabel": false, "customLogoUrl": null, "forceReportType": "user_choice"}'::jsonb;

CREATE TABLE IF NOT EXISTS public.sora_packages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  price_inr INTEGER NOT NULL DEFAULT 0,
  assessment_limit INTEGER,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.sora_packages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Packages are readable by everyone" ON public.sora_packages;
CREATE POLICY "Packages are readable by everyone"
  ON public.sora_packages FOR SELECT
  USING (true);

INSERT INTO public.sora_packages (id, name, price_inr, assessment_limit, features)
VALUES
  (
    'starter',
    'Starter',
    0,
    100,
    '["Up to 100 assessments / mo", "Basic PDF Reports", "Email Notifications"]'::jsonb
  ),
  (
    'growth',
    'Growth',
    4999,
    500,
    '["Up to 500 assessments / mo", "Widget Color Customization", "CSV Exports", "Priority Support"]'::jsonb
  ),
  (
    'enterprise',
    'Enterprise',
    9999,
    NULL,
    '["Unlimited assessments", "Full White-labeling", "Custom Webhooks", "Dedicated Account Manager"]'::jsonb
  )
ON CONFLICT (id) DO NOTHING;

NOTIFY pgrst, 'reload schema';
