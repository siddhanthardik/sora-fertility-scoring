-- SORA Native SEO Command Centre (Zero-Subscription Architecture)
-- Phase 5 Migration: Proposed tables for native technical audits, free keyword intelligence,
-- human-gated medical content planning, public competitor comparison, and action logging.
--
-- IMPORTANT: Do NOT execute against production without explicit review and approval.
-- All tables enable Row Level Security (RLS) with zero anon/authenticated policies (service_role only).

CREATE TABLE IF NOT EXISTS public.seo_audit_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  audit_type TEXT NOT NULL DEFAULT 'technical' CHECK (audit_type IN ('technical', 'aeo', 'combined')),
  target_domain TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('running', 'completed', 'failed')),
  pages_crawled INTEGER NOT NULL DEFAULT 0,
  issues_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  pages_data JSONB NOT NULL DEFAULT '[]'::jsonb,
  aeo_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  initiated_by TEXT NOT NULL DEFAULT 'superadmin',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_seo_audit_history_domain_created
  ON public.seo_audit_history (target_domain, created_at DESC);

CREATE TABLE IF NOT EXISTS public.seo_keyword_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  keyword TEXT NOT NULL UNIQUE,
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('gsc', 'autocomplete', 'trends', 'manual', 'content_analysis')),
  search_intent TEXT NOT NULL DEFAULT 'informational' CHECK (search_intent IN ('informational', 'commercial', 'transactional', 'navigational')),
  topic_cluster TEXT,
  target_url TEXT,
  gsc_clicks INTEGER,
  gsc_impressions INTEGER,
  gsc_ctr NUMERIC(6,4),
  gsc_position NUMERIC(6,2),
  related_questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  content_gap_notes TEXT,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_seo_keyword_projects_cluster_priority
  ON public.seo_keyword_projects (topic_cluster, priority);

CREATE TABLE IF NOT EXISTS public.seo_content_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic TEXT NOT NULL,
  primary_query TEXT NOT NULL,
  search_intent TEXT NOT NULL DEFAULT 'informational' CHECK (search_intent IN ('informational', 'commercial', 'transactional', 'navigational')),
  target_url TEXT,
  status TEXT NOT NULL DEFAULT 'idea' CHECK (status IN ('idea', 'planned', 'drafted', 'reviewed', 'approved', 'published')),
  content_brief TEXT,
  suggested_headings JSONB NOT NULL DEFAULT '[]'::jsonb,
  required_medical_references JSONB NOT NULL DEFAULT '[]'::jsonb,
  internal_links JSONB NOT NULL DEFAULT '[]'::jsonb,
  reviewed_by TEXT,
  approved_by TEXT,
  approved_at TIMESTAMPTZ,
  published_blog_slug TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_seo_content_plans_status_updated
  ON public.seo_content_plans (status, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.seo_competitors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  domain TEXT NOT NULL UNIQUE,
  label TEXT,
  notes TEXT,
  last_crawled_at TIMESTAMPTZ,
  last_crawl_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.seo_action_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action_type TEXT NOT NULL,
  module TEXT NOT NULL,
  actor TEXT NOT NULL DEFAULT 'superadmin',
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'success' CHECK (status IN ('success', 'error', 'blocked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_seo_action_log_created
  ON public.seo_action_log (created_at DESC);

-- Enable Row Level Security on all SEO Command Centre tables
ALTER TABLE public.seo_audit_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seo_keyword_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seo_content_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seo_competitors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seo_action_log ENABLE ROW LEVEL SECURITY;

-- Restrict direct anon/authenticated access; access is exclusively via service_role
-- inside authorizeSuperadminRequest-protected /api/superadmin/seo/* routes.
REVOKE ALL ON public.seo_audit_history FROM anon, authenticated;
REVOKE ALL ON public.seo_keyword_projects FROM anon, authenticated;
REVOKE ALL ON public.seo_content_plans FROM anon, authenticated;
REVOKE ALL ON public.seo_competitors FROM anon, authenticated;
REVOKE ALL ON public.seo_action_log FROM anon, authenticated;
