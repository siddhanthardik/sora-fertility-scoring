-- SORA SEO Command Centre — Phase 2 Additive Migration
-- Adds:
--   1. public.seo_global_settings (website-wide SEO defaults, schema defaults, GSC/GA4 property IDs)
--   2. public.seo_google_credentials (server-side only encrypted Google OAuth refresh token storage)
--
-- Non-destructive, idempotent, preserves all existing seo_settings and Phase 5 tables.
-- Review before executing against staging/production. Do NOT execute automatically.

CREATE TABLE IF NOT EXISTS public.seo_global_settings (
  id TEXT PRIMARY KEY DEFAULT 'default' CHECK (id = 'default'),
  canonical_domain TEXT NOT NULL DEFAULT 'https://www.sorafertility.com',
  default_title_template TEXT NOT NULL DEFAULT '%s | SORA Fertility',
  default_meta_description TEXT NOT NULL DEFAULT 'Understand your reproductive health, explore free fertility planning tools, and keep your personal fertility journey organised in one place.',
  default_og_image TEXT NOT NULL DEFAULT '/sora-logo.png',
  sitemap_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  robots_allow_indexing BOOLEAN NOT NULL DEFAULT TRUE,
  robots_disallow_paths JSONB NOT NULL DEFAULT '["/api/", "/widget/", "/_next/"]'::jsonb,
  organization_schema JSONB NOT NULL DEFAULT '{
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": "SORA Fertility",
    "url": "https://www.sorafertility.com",
    "logo": "https://www.sorafertility.com/sora-logo.png"
  }'::jsonb,
  website_schema JSONB NOT NULL DEFAULT '{
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": "SORA Fertility",
    "url": "https://www.sorafertility.com"
  }'::jsonb,
  default_structured_data JSONB,
  gsc_site_url TEXT,
  ga4_property_id TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.seo_global_settings (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.seo_global_settings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.seo_global_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.seo_global_settings TO anon, authenticated;
GRANT ALL ON public.seo_global_settings TO service_role;

DROP POLICY IF EXISTS "Public can read global SEO settings" ON public.seo_global_settings;
CREATE POLICY "Public can read global SEO settings"
  ON public.seo_global_settings FOR SELECT
  USING (true);

-- Encrypted Google OAuth credential storage (STRICTLY server-side service_role only)
CREATE TABLE IF NOT EXISTS public.seo_google_credentials (
  id TEXT PRIMARY KEY DEFAULT 'default' CHECK (id = 'default'),
  provider TEXT NOT NULL DEFAULT 'google' CHECK (provider = 'google'),
  auth_mode TEXT NOT NULL DEFAULT 'oauth2' CHECK (auth_mode IN ('oauth2', 'service_account')),
  encrypted_refresh_token TEXT NOT NULL,
  scopes JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'connected' CHECK (status IN ('connected', 'expired', 'revoked', 'disconnected')),
  last_error TEXT,
  connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.seo_google_credentials ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.seo_google_credentials FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.seo_google_credentials TO service_role;

NOTIFY pgrst, 'reload schema';
