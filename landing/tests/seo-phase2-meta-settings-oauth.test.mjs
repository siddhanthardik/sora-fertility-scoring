import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  validatePageMetaInput,
  resolveMetadataFromRecords,
} from "../src/lib/seo.js";
import {
  DEFAULT_GLOBAL_SEO_SETTINGS,
  validateGlobalSeoSettings,
} from "../src/lib/seo-command/global-settings.js";
import {
  encryptGoogleSecret,
  decryptGoogleSecret,
  saveGoogleRefreshToken,
  loadStoredGoogleCredential,
  disconnectGoogleCredential,
  getGoogleConnectionStatusAsync,
  getGoogleAccessToken,
} from "../src/lib/seo-command/google-auth.js";
import { getSearchConsoleDashboardData } from "../src/lib/seo-command/gsc-client.js";
import { getGa4DashboardData } from "../src/lib/seo-command/ga4-client.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const landingRoot = path.resolve(__dirname, "..");

test("Page Meta validation rejects empty title/description, invalid canonical, private routes, and invalid JSON-LD", () => {
  assert.equal(validatePageMetaInput({ page_route: "/about", meta_title: "", meta_description: "Desc" }).ok, false);
  assert.equal(validatePageMetaInput({ page_route: "/about", meta_title: "Title", meta_description: "" }).ok, false);
  assert.equal(
    validatePageMetaInput({ page_route: "/about", meta_title: "Title", meta_description: "Desc", canonical_url: "not-a-url" }).ok,
    false
  );
  assert.equal(
    validatePageMetaInput({ page_route: "/superadmin/seo", meta_title: "Title", meta_description: "Desc" }).ok,
    false
  );
  assert.equal(
    validatePageMetaInput({ page_route: "/about", meta_title: "Title", meta_description: "Desc", structured_data: "{bad json" }).ok,
    false
  );

  const ok = validatePageMetaInput({
    page_route: "/about/",
    meta_title: "About SORA Fertility",
    meta_description: "Learn about SORA Fertility's mission.",
    canonical_url: "https://www.sorafertility.com/about",
    og_title: "About SORA",
    og_image: "/sora-logo.png",
    noindex: false,
    nofollow: false,
    structured_data: '{"@context":"https://schema.org","@type":"AboutPage"}',
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.page_route, "/about");
  assert.equal(ok.value.structured_data["@type"], "AboutPage");
});

test("Metadata resolution applies page overrides over global defaults and never falls back to homepage metadata", () => {
  const globalSettings = {
    ...DEFAULT_GLOBAL_SEO_SETTINGS,
    canonical_domain: "https://www.sorafertility.com",
    default_og_image: "/custom-default-og.png",
  };

  // Without page override: uses route's own default title/description + global default OG image
  const fallbackMeta = resolveMetadataFromRecords({
    pageRoute: "/contact",
    defaultTitle: "Contact SORA Fertility",
    defaultDescription: "Contact SORA support.",
    globalSettings,
  });
  assert.equal(fallbackMeta.title, "Contact SORA Fertility");
  assert.equal(fallbackMeta.description, "Contact SORA support.");
  assert.equal(fallbackMeta.alternates.canonical, "https://www.sorafertility.com/contact");
  assert.equal(fallbackMeta.openGraph.images[0].url, "/custom-default-og.png");
  assert.deepEqual(fallbackMeta.robots, { index: true, follow: true });

  // With page override: page record takes precedence over both route defaults and global defaults
  const overrideMeta = resolveMetadataFromRecords({
    pageRoute: "/contact",
    defaultTitle: "Contact SORA Fertility",
    defaultDescription: "Contact SORA support.",
    globalSettings,
    pageRecord: {
      meta_title: "Custom Contact Title",
      meta_description: "Custom Contact Desc",
      canonical_url: "https://www.sorafertility.com/contact",
      og_title: "Custom OG Title",
      og_image: "https://www.sorafertility.com/contact-og.jpg",
      noindex: true,
      nofollow: true,
      ai_summary: "Contact SORA for help.",
    },
  });
  assert.equal(overrideMeta.title, "Custom Contact Title");
  assert.equal(overrideMeta.description, "Custom Contact Desc");
  assert.equal(overrideMeta.openGraph.title, "Custom OG Title");
  assert.equal(overrideMeta.openGraph.images[0].url, "https://www.sorafertility.com/contact-og.jpg");
  assert.deepEqual(overrideMeta.robots, { index: false, follow: false });
  assert.equal(overrideMeta.other["ai-summary"], "Contact SORA for help.");
});

test("All eligible static & dynamic public routes wire buildMetadata()", () => {
  const files = [
    "src/app/page.js",
    "src/app/about/page.js",
    "src/app/blog/page.js",
    "src/app/blog/[slug]/page.js",
    "src/app/book-appointment/layout.js",
    "src/app/contact/layout.js",
    "src/app/cookie-policy/page.js",
    "src/app/fertility-assessment/page.js",
    "src/app/ivf-clinics/page.js",
    "src/app/membership/page.js",
    "src/app/membership/plans/page.js",
    "src/app/pcos-assessment/page.js",
    "src/app/pcos-assessment/sample/layout.js",
    "src/app/privacy-policy/page.js",
    "src/app/products/page.js",
    "src/app/products/[slug]/page.js",
    "src/app/sample-report/layout.js",
    "src/app/terms-of-service/page.js",
    "src/app/tools/layout.js",
    "src/app/tools/bmi-calculator/layout.js",
    "src/app/tools/due-date-calculator/layout.js",
    "src/app/tools/egg-freezing-planner/layout.js",
    "src/app/tools/ovulation-calculator/layout.js",
    "src/app/tools/period-calculator/layout.js",
  ];
  for (const rel of files) {
    const src = fs.readFileSync(path.join(landingRoot, rel), "utf8");
    assert.ok(src.includes("buildMetadata"), `Expected ${rel} to use buildMetadata()`);
  }
});

test("Global SEO settings validation preserves existing values on partial save and validates domain/GA4/JSON-LD", () => {
  assert.equal(validateGlobalSeoSettings({ canonical_domain: "http://insecure.com" }).ok, false);
  assert.equal(validateGlobalSeoSettings({ ga4_property_id: "not-numeric" }).ok, false);
  assert.equal(validateGlobalSeoSettings({ organization_schema: "{invalid" }).ok, false);

  const existing = {
    ...DEFAULT_GLOBAL_SEO_SETTINGS,
    gsc_site_url: "https://www.sorafertility.com/",
    ga4_property_id: "412345678",
  };
  const partial = validateGlobalSeoSettings({ default_og_image: "/brand-og.png" }, existing);
  assert.equal(partial.ok, true);
  assert.equal(partial.value.default_og_image, "/brand-og.png");
  assert.equal(partial.value.gsc_site_url, "https://www.sorafertility.com/");
  assert.equal(partial.value.ga4_property_id, "412345678");
});

test("Google OAuth encrypted refresh-token persistence, refresh, revoked state, disconnect, and mocked GSC/GA4 retrieval", async () => {
  const env = {
    GOOGLE_CLIENT_ID: "cid-123",
    GOOGLE_CLIENT_SECRET: "csec-xyz",
    GOOGLE_REDIRECT_URI: "https://www.sorafertility.com/api/superadmin/seo/google/callback",
    GOOGLE_OAUTH_TOKEN_SECRET: "super-strong-encryption-secret-32-chars!!",
  };

  // Round-trip AES-256-GCM encryption
  const encrypted = encryptGoogleSecret("1//secret-refresh-token-abc", env);
  assert.ok(!encrypted.includes("1//secret-refresh-token-abc"));
  assert.equal(decryptGoogleSecret(encrypted, env), "1//secret-refresh-token-abc");

  // In-memory mock Supabase for seo_google_credentials
  let storedRow = null;
  const mockSupabase = {
    from(table) {
      assert.equal(table, "seo_google_credentials");
      return {
        upsert(row) {
          storedRow = { ...row };
          return Promise.resolve({ error: null });
        },
        select() {
          return {
            eq() {
              return {
                maybeSingle() {
                  return Promise.resolve({ data: storedRow, error: null });
                },
              };
            },
          };
        },
        update(patch) {
          return {
            eq() {
              if (storedRow) storedRow = { ...storedRow, ...patch };
              return Promise.resolve({ error: null });
            },
          };
        },
        delete() {
          return {
            eq() {
              storedRow = null;
              return Promise.resolve({ error: null });
            },
          };
        },
      };
    },
  };

  // 1. Disconnected initially
  const globalSettings = {
    ...DEFAULT_GLOBAL_SEO_SETTINGS,
    gsc_site_url: "https://www.sorafertility.com/",
    ga4_property_id: "987654321",
  };
  const discStatus = await getGoogleConnectionStatusAsync({ env, supabase: mockSupabase, globalSettings });
  assert.equal(discStatus.connected, false);
  assert.equal(discStatus.credentialState, "disconnected");

  // 2. Save encrypted refresh token
  const saved = await saveGoogleRefreshToken({
    refreshToken: "1//persisted-refresh-token",
    scope: "https://www.googleapis.com/auth/webmasters.readonly https://www.googleapis.com/auth/analytics.readonly",
    supabase: mockSupabase,
    env,
  });
  assert.equal(saved.ok, true);
  assert.ok(!JSON.stringify(storedRow).includes("1//persisted-refresh-token"));

  // 3. Connected status never exposes refresh token
  const connStatus = await getGoogleConnectionStatusAsync({ env, supabase: mockSupabase, globalSettings });
  assert.equal(connStatus.connected, true);
  assert.equal(connStatus.gscConfigured, true);
  assert.equal(connStatus.ga4Configured, true);
  assert.equal(connStatus.storedInDatabase, true);
  assert.ok(!JSON.stringify(connStatus).includes("1//persisted-refresh-token"));

  // 4. Mocked GSC & GA4 retrieval using DB-stored refresh token
  const mockFetch = async (url) => {
    if (url.includes("oauth2.googleapis.com/token")) {
      return { ok: true, status: 200, json: async () => ({ access_token: "ya29.db-access" }) };
    }
    if (url.includes("/searchAnalytics/query")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ rows: [{ keys: ["fertility test"], clicks: 25, impressions: 400, ctr: 0.0625, position: 4.2 }] }),
      };
    }
    if (url.includes(":runReport")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ rows: [{ dimensionValues: [{ value: "/blog" }], metricValues: [{ value: "55" }, { value: "48" }, { value: "0.74" }, { value: "120" }, { value: "4" }] }] }),
      };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };

  const gscRes = await getSearchConsoleDashboardData({ env, fetchImpl: mockFetch, supabase: mockSupabase, globalSettings });
  assert.equal(gscRes.connected, true);
  assert.equal(gscRes.data.queries[0].query, "fertility test");

  const ga4Res = await getGa4DashboardData({ env, fetchImpl: mockFetch, supabase: mockSupabase, globalSettings });
  assert.equal(ga4Res.connected, true);
  assert.equal(ga4Res.data.summary.sessions, 55);

  // 5. Revoked token (invalid_grant) marks credential revoked cleanly
  const revokedFetch = async () => ({
    ok: false,
    status: 400,
    json: async () => ({ error: "invalid_grant", error_description: "Token has been expired or revoked." }),
  });
  await assert.rejects(
    () => getGoogleAccessToken({ env, fetchImpl: revokedFetch, supabase: mockSupabase }),
    /expired or revoked/i
  );
  const loadedAfterRevoke = await loadStoredGoogleCredential({ supabase: mockSupabase, env });
  assert.equal(loadedAfterRevoke.status, "revoked");
  const statusAfterRevoke = await getGoogleConnectionStatusAsync({ env, supabase: mockSupabase, globalSettings });
  assert.equal(statusAfterRevoke.connected, false);
  assert.equal(statusAfterRevoke.credentialState, "revoked");

  // 6. Disconnect removes stored credential
  const discRes = await disconnectGoogleCredential({ supabase: mockSupabase });
  assert.equal(discRes.ok, true);
  assert.equal(storedRow, null);
});
