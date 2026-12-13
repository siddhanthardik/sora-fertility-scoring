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
    canonical_domain: "https://sorafertility.com",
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
  assert.equal(fallbackMeta.alternates.canonical, "https://sorafertility.com/contact");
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

test("SEO Command Centre cleanly removes GSC/GA4 integrations while preserving native SEO and AEO", () => {
  const removedPaths = [
    "src/app/api/superadmin/seo/gsc/route.js",
    "src/app/api/superadmin/seo/ga4/route.js",
    "src/app/api/superadmin/seo/google/auth/route.js",
    "src/app/api/superadmin/seo/google/callback/route.js",
    "src/app/api/superadmin/seo/google/disconnect/route.js",
    "src/lib/seo-command/gsc-client.js",
    "src/lib/seo-command/ga4-client.js",
    "src/lib/seo-command/google-auth.js",
  ];
  for (const rel of removedPaths) {
    assert.equal(fs.existsSync(path.join(landingRoot, rel)), false, `${rel} must be removed`);
  }

  const seoPageSrc = fs.readFileSync(path.join(landingRoot, "src/app/superadmin/seo/page.js"), "utf8");
  assert.equal(/\/api\/superadmin\/seo\/(gsc|ga4|google)/.test(seoPageSrc), false);
  assert.equal(/id:\s*"(gsc|ga4)"/.test(seoPageSrc), false);
  assert.match(seoPageSrc, /id:\s*"aeo",\s*label:\s*"AEO Intelligence"/);
  assert.match(seoPageSrc, /id:\s*"crawler",\s*label:\s*"Technical Crawler"/);
  assert.match(seoPageSrc, /id:\s*"settings",\s*label:\s*"SEO Settings"/);
  assert.match(seoPageSrc, /https:\/\/sorafertility\.com/);
});
