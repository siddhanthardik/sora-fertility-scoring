-- SORA Native SEO Command Centre (Zero-Subscription Architecture)
-- Phase 5 Migration (v2 — Hardened & Corrected)
--
-- Preserves phase5_native_seo_command_centre.sql untouched for comparison.
-- Safe to apply incrementally on staging where v1 tables may already exist.
-- IMPORTANT: Do NOT execute against production without explicit review and approval.

-- 1. Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.seo_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

-- 2. Editorial approval workflow trigger for medical/consumer content
CREATE OR REPLACE FUNCTION public.seo_enforce_content_plan_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status IN ('approved', 'published') THEN
      RAISE EXCEPTION 'Content plan cannot be created directly as %; must follow review workflow.', NEW.status;
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'reviewed' AND (NEW.reviewed_by IS NULL OR length(trim(NEW.reviewed_by)) = 0) THEN
      RAISE EXCEPTION 'reviewed_by is required when marking a content plan as reviewed.';
    END IF;

    IF NEW.status = 'approved' THEN
      IF OLD.status NOT IN ('reviewed', 'approved') THEN
        RAISE EXCEPTION 'Content plan must be reviewed before approval (current: %).', OLD.status;
      END IF;
      IF NEW.approved_by IS NULL OR length(trim(NEW.approved_by)) = 0 THEN
        RAISE EXCEPTION 'approved_by is required for approval.';
      END IF;
      NEW.approved_at := COALESCE(NEW.approved_at, NOW());
    END IF;

    IF NEW.status = 'published' THEN
      IF OLD.status NOT IN ('approved', 'published') THEN
        RAISE EXCEPTION 'Medical/consumer content cannot be published before human approval (current: %).', OLD.status;
      END IF;
      IF NEW.approved_by IS NULL OR length(trim(NEW.approved_by)) = 0 THEN
        RAISE EXCEPTION 'approved_by is required before publishing.';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 3. Tables
CREATE TABLE IF NOT EXISTS public.seo_audit_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  audit_type TEXT NOT NULL DEFAULT 'technical' CHECK (audit_type IN ('technical', 'aeo', 'combined')),
  target_domain TEXT NOT NULL CHECK (length(trim(target_domain)) > 0),
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('running', 'completed', 'failed')),
  pages_crawled INTEGER NOT NULL DEFAULT 0 CHECK (pages_crawled >= 0 AND pages_crawled <= 150),
  issues_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  pages_data JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (octet_length(pages_data::text) <= 2097152),
  aeo_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  initiated_by TEXT NOT NULL DEFAULT 'superadmin' CHECK (length(trim(initiated_by)) > 0),
  actor_verified_by TEXT NOT NULL DEFAULT 'superadmin_session',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '90 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.seo_audit_history
  ADD COLUMN IF NOT EXISTS actor_verified_by TEXT NOT NULL DEFAULT 'superadmin_session',
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '90 days');

CREATE INDEX IF NOT EXISTS idx_seo_audit_history_domain_created
  ON public.seo_audit_history (target_domain, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_seo_audit_history_expires_at
  ON public.seo_audit_history (expires_at);

CREATE TABLE IF NOT EXISTS public.seo_keyword_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  keyword TEXT NOT NULL CHECK (length(trim(keyword)) > 0 AND length(keyword) <= 200),
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('gsc', 'autocomplete', 'trends', 'manual', 'content_analysis')),
  search_intent TEXT NOT NULL DEFAULT 'informational' CHECK (search_intent IN ('informational', 'commercial', 'transactional', 'navigational')),
  topic_cluster TEXT,
  target_url TEXT,
  gsc_clicks INTEGER CHECK (gsc_clicks IS NULL OR gsc_clicks >= 0),
  gsc_impressions INTEGER CHECK (gsc_impressions IS NULL OR gsc_impressions >= 0),
  gsc_ctr NUMERIC(6,4) CHECK (gsc_ctr IS NULL OR (gsc_ctr >= 0 AND gsc_ctr <= 1)),
  gsc_position NUMERIC(6,2) CHECK (gsc_position IS NULL OR gsc_position >= 0),
  related_questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  content_gap_notes TEXT,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_seo_keyword_projects_keyword_norm
  ON public.seo_keyword_projects (LOWER(TRIM(keyword)));
CREATE INDEX IF NOT EXISTS idx_seo_keyword_projects_cluster_priority
  ON public.seo_keyword_projects (topic_cluster, priority);

CREATE TABLE IF NOT EXISTS public.seo_content_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic TEXT NOT NULL CHECK (length(trim(topic)) > 0),
  primary_query TEXT NOT NULL CHECK (length(trim(primary_query)) > 0),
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
  actor_verified_by TEXT NOT NULL DEFAULT 'superadmin_session',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.seo_content_plans
  ADD COLUMN IF NOT EXISTS actor_verified_by TEXT NOT NULL DEFAULT 'superadmin_session';

CREATE INDEX IF NOT EXISTS idx_seo_content_plans_status_updated
  ON public.seo_content_plans (status, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.seo_competitors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  domain TEXT NOT NULL UNIQUE CHECK (
    domain ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$'
    AND domain !~* '\.(local|internal|localhost|arpa)$'
  ),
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
  action_type TEXT NOT NULL CHECK (length(trim(action_type)) > 0),
  module TEXT NOT NULL CHECK (length(trim(module)) > 0),
  actor TEXT NOT NULL DEFAULT 'superadmin' CHECK (length(trim(actor)) > 0),
  actor_verified_by TEXT NOT NULL DEFAULT 'superadmin_session',
  details JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (
    octet_length(details::text) <= 65536
    AND details::text !~* '"(access_token|refresh_token|client_secret|private_key|password|email|phone|assessment_answers)"'
  ),
  status TEXT NOT NULL DEFAULT 'success' CHECK (status IN ('success', 'error', 'blocked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.seo_action_log
  ADD COLUMN IF NOT EXISTS actor_verified_by TEXT NOT NULL DEFAULT 'superadmin_session';

CREATE INDEX IF NOT EXISTS idx_seo_action_log_created
  ON public.seo_action_log (created_at DESC);

-- 4. Triggers
DROP TRIGGER IF EXISTS trg_seo_keyword_projects_updated_at ON public.seo_keyword_projects;
CREATE TRIGGER trg_seo_keyword_projects_updated_at
  BEFORE UPDATE ON public.seo_keyword_projects
  FOR EACH ROW EXECUTE FUNCTION public.seo_set_updated_at();

DROP TRIGGER IF EXISTS trg_seo_content_plans_updated_at ON public.seo_content_plans;
CREATE TRIGGER trg_seo_content_plans_updated_at
  BEFORE UPDATE ON public.seo_content_plans
  FOR EACH ROW EXECUTE FUNCTION public.seo_set_updated_at();

DROP TRIGGER IF EXISTS trg_seo_competitors_updated_at ON public.seo_competitors;
CREATE TRIGGER trg_seo_competitors_updated_at
  BEFORE UPDATE ON public.seo_competitors
  FOR EACH ROW EXECUTE FUNCTION public.seo_set_updated_at();

DROP TRIGGER IF EXISTS trg_seo_content_plans_transition ON public.seo_content_plans;
CREATE TRIGGER trg_seo_content_plans_transition
  BEFORE INSERT OR UPDATE ON public.seo_content_plans
  FOR EACH ROW EXECUTE FUNCTION public.seo_enforce_content_plan_transition();

-- 5. Row Level Security & Explicit Privileges
ALTER TABLE public.seo_audit_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seo_keyword_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seo_content_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seo_competitors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seo_action_log ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.seo_audit_history FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.seo_keyword_projects FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.seo_content_plans FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.seo_competitors FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.seo_action_log FROM PUBLIC, anon, authenticated;

GRANT ALL ON public.seo_audit_history TO service_role;
GRANT ALL ON public.seo_keyword_projects TO service_role;
GRANT ALL ON public.seo_content_plans TO service_role;
GRANT ALL ON public.seo_competitors TO service_role;
GRANT ALL ON public.seo_action_log TO service_role;

-- 6. Documented Rollback Procedure (DO NOT RUN AUTOMATICALLY)
-- DROP TRIGGER IF EXISTS trg_seo_content_plans_transition ON public.seo_content_plans;
-- DROP TRIGGER IF EXISTS trg_seo_competitors_updated_at ON public.seo_competitors;
-- DROP TRIGGER IF EXISTS trg_seo_content_plans_updated_at ON public.seo_content_plans;
-- DROP TRIGGER IF EXISTS trg_seo_keyword_projects_updated_at ON public.seo_keyword_projects;
-- DROP FUNCTION IF EXISTS public.seo_enforce_content_plan_transition();
-- DROP FUNCTION IF EXISTS public.seo_set_updated_at();
-- DROP TABLE IF EXISTS public.seo_action_log;
-- DROP TABLE IF EXISTS public.seo_competitors;
-- DROP TABLE IF EXISTS public.seo_content_plans;
-- DROP TABLE IF EXISTS public.seo_keyword_projects;
-- DROP TABLE IF EXISTS public.seo_audit_history;
