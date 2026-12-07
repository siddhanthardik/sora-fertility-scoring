-- SORA Native SEO Command Centre — Staging Schema Reconciliation Migration
-- Target: sora-staging (ivkxtuoaxbcerrckbwwt.supabase.co) and future clean environments
--
-- Purpose:
--   Idempotently reconciles any existing v1/v2 SEO Command Centre tables with the
--   hardened v2 specification without dropping tables, altering existing data,
--   weakening RLS, or granting anon/authenticated privileges.
--
-- IMPORTANT: Do NOT execute without explicit review and approval.

-- ============================================================================
-- 1. Shared Functions
-- ============================================================================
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

-- ============================================================================
-- 2. Reconcile Missing Columns Safely (No-Op if Already Present)
-- ============================================================================
ALTER TABLE IF EXISTS public.seo_audit_history
  ADD COLUMN IF NOT EXISTS actor_verified_by TEXT NOT NULL DEFAULT 'superadmin_session',
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '90 days');

ALTER TABLE IF EXISTS public.seo_content_plans
  ADD COLUMN IF NOT EXISTS actor_verified_by TEXT NOT NULL DEFAULT 'superadmin_session';

ALTER TABLE IF EXISTS public.seo_action_log
  ADD COLUMN IF NOT EXISTS actor_verified_by TEXT NOT NULL DEFAULT 'superadmin_session';

-- ============================================================================
-- 3. Idempotent Hardened Constraints (Only Added If Missing)
-- ============================================================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_seo_audit_pages_crawled_cap') THEN
    ALTER TABLE public.seo_audit_history
      ADD CONSTRAINT chk_seo_audit_pages_crawled_cap CHECK (pages_crawled >= 0 AND pages_crawled <= 150);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_seo_audit_pages_data_size') THEN
    ALTER TABLE public.seo_audit_history
      ADD CONSTRAINT chk_seo_audit_pages_data_size CHECK (octet_length(pages_data::text) <= 2097152);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_seo_keyword_nonempty') THEN
    ALTER TABLE public.seo_keyword_projects
      ADD CONSTRAINT chk_seo_keyword_nonempty CHECK (length(trim(keyword)) > 0 AND length(keyword) <= 200);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_seo_keyword_gsc_bounds') THEN
    ALTER TABLE public.seo_keyword_projects
      ADD CONSTRAINT chk_seo_keyword_gsc_bounds CHECK (
        (gsc_clicks IS NULL OR gsc_clicks >= 0)
        AND (gsc_impressions IS NULL OR gsc_impressions >= 0)
        AND (gsc_ctr IS NULL OR (gsc_ctr >= 0 AND gsc_ctr <= 1))
        AND (gsc_position IS NULL OR gsc_position >= 0)
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_seo_competitor_domain_safe') THEN
    ALTER TABLE public.seo_competitors
      ADD CONSTRAINT chk_seo_competitor_domain_safe CHECK (
        domain ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$'
        AND domain !~* '\.(local|internal|localhost|arpa)$'
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_seo_action_log_no_secrets') THEN
    ALTER TABLE public.seo_action_log
      ADD CONSTRAINT chk_seo_action_log_no_secrets CHECK (
        octet_length(details::text) <= 65536
        AND details::text !~* '"(access_token|refresh_token|client_secret|private_key|password|email|phone|assessment_answers)"'
      );
  END IF;
END $$;

-- ============================================================================
-- 4. Indexes
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_seo_audit_history_domain_created
  ON public.seo_audit_history (target_domain, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_seo_audit_history_expires_at
  ON public.seo_audit_history (expires_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_seo_keyword_projects_keyword_norm
  ON public.seo_keyword_projects (LOWER(TRIM(keyword)));
CREATE INDEX IF NOT EXISTS idx_seo_keyword_projects_cluster_priority
  ON public.seo_keyword_projects (topic_cluster, priority);
CREATE INDEX IF NOT EXISTS idx_seo_content_plans_status_updated
  ON public.seo_content_plans (status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_seo_action_log_created
  ON public.seo_action_log (created_at DESC);

-- ============================================================================
-- 5. Triggers
-- ============================================================================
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

-- ============================================================================
-- 6. RLS & Explicit Privileges Verification
-- ============================================================================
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

-- Verification query (read-only):
-- SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' AND tablename LIKE 'seo_%';
-- SELECT table_name, grantee, privilege_type FROM information_schema.role_table_grants
--   WHERE table_schema = 'public' AND table_name LIKE 'seo_%' ORDER BY table_name, grantee;

-- ============================================================================
-- 7. Documented Rollback Plan (Reconcile-Only Additions; Preserves Existing Data)
-- ============================================================================
-- DROP TRIGGER IF EXISTS trg_seo_content_plans_transition ON public.seo_content_plans;
-- DROP TRIGGER IF EXISTS trg_seo_competitors_updated_at ON public.seo_competitors;
-- DROP TRIGGER IF EXISTS trg_seo_content_plans_updated_at ON public.seo_content_plans;
-- DROP TRIGGER IF EXISTS trg_seo_keyword_projects_updated_at ON public.seo_keyword_projects;
-- ALTER TABLE public.seo_action_log DROP CONSTRAINT IF EXISTS chk_seo_action_log_no_secrets;
-- ALTER TABLE public.seo_competitors DROP CONSTRAINT IF EXISTS chk_seo_competitor_domain_safe;
-- ALTER TABLE public.seo_keyword_projects DROP CONSTRAINT IF EXISTS chk_seo_keyword_gsc_bounds;
-- ALTER TABLE public.seo_keyword_projects DROP CONSTRAINT IF EXISTS chk_seo_keyword_nonempty;
-- ALTER TABLE public.seo_audit_history DROP CONSTRAINT IF EXISTS chk_seo_audit_pages_data_size;
-- ALTER TABLE public.seo_audit_history DROP CONSTRAINT IF EXISTS chk_seo_audit_pages_crawled_cap;
-- DROP INDEX IF EXISTS idx_seo_keyword_projects_keyword_norm;
-- DROP INDEX IF EXISTS idx_seo_audit_history_expires_at;
