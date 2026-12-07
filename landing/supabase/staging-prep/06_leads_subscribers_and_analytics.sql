-- Phase 8C.1 — Migration F: Leads, Subscribers & Analytics Events
-- Depends on: 01_clinic_registry_and_auth.sql (clinic_id text reference)
-- Target: sora-staging (ivkxtuoaxbcerrckbwwt)

CREATE TABLE IF NOT EXISTS public.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id TEXT,
  name TEXT NOT NULL DEFAULT 'Anonymous Patient',
  email TEXT NOT NULL,
  phone TEXT,
  country_code TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  triage_tier TEXT,
  pcos_risk_level TEXT,
  pdf_url TEXT,
  consultation_request BOOLEAN NOT NULL DEFAULT FALSE,
  preferred_date TEXT,
  preferred_time TEXT,
  consultation_notes TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS leads_clinic_id_idx ON public.leads(clinic_id);
CREATE INDEX IF NOT EXISTS leads_email_idx ON public.leads(lower(email));
CREATE INDEX IF NOT EXISTS leads_created_at_idx ON public.leads(created_at DESC);

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

-- No anon/authenticated RLS policies on public.leads:
-- patient inquiries and consultation requests are private and accessed server-side only.

CREATE TABLE IF NOT EXISTS public.subscribers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  source TEXT DEFAULT 'blog',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'unsubscribed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.subscribers ENABLE ROW LEVEL SECURITY;

-- No anon/authenticated RLS policies on public.subscribers:
-- managed via server-side /api/subscribe and /api/superadmin/subscribers.

CREATE TABLE IF NOT EXISTS public.sora_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id TEXT NOT NULL,
  event_name TEXT NOT NULL,
  tool_name TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS sora_events_created_at_idx ON public.sora_events(created_at DESC);
CREATE INDEX IF NOT EXISTS sora_events_event_name_idx ON public.sora_events(event_name);

ALTER TABLE public.sora_events ENABLE ROW LEVEL SECURITY;

-- No anon/authenticated RLS policies on public.sora_events:
-- ingested via /api/analytics/track and read via /api/superadmin/analytics using service role.

NOTIFY pgrst, 'reload schema';
