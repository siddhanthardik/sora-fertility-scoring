-- Phase 19: Technical SEO Canonical Domain Migration (www.sorafertility.com -> sorafertility.com)
-- Additive/controlled update for seo_global_settings.
-- Preserves gsc_site_url, ga4_property_id, custom page_meta records, and all user-managed SEO fields.
-- Review and execute against Supabase SQL editor / CLI during deployment.

UPDATE public.seo_global_settings
SET
  canonical_domain = 'https://sorafertility.com',
  organization_schema = jsonb_set(
    jsonb_set(
      COALESCE(organization_schema, '{}'::jsonb),
      '{url}',
      '"https://sorafertility.com"'::jsonb,
      true
    ),
    '{logo}',
    '"https://sorafertility.com/sora-logo.png"'::jsonb,
    true
  ),
  website_schema = jsonb_set(
    COALESCE(website_schema, '{}'::jsonb),
    '{url}',
    '"https://sorafertility.com"'::jsonb,
    true
  ),
  updated_at = NOW()
WHERE id = 'default'
  AND (
    canonical_domain IS NULL
    OR canonical_domain = 'https://www.sorafertility.com'
    OR canonical_domain = 'http://www.sorafertility.com'
  );
