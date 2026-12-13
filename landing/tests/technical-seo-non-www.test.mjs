import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  CANONICAL_PUBLIC_ORIGIN,
  DEFAULT_GLOBAL_SEO_SETTINGS,
  normalizeSoraCanonicalDomain,
} from "../src/lib/seo-command/global-settings.js";
import { resolveMetadataFromRecords } from "../src/lib/seo.js";
import { resolveCanonicalShareUrl } from "../src/lib/social-share.js";
import { CANONICAL_SITEMAP_ORIGIN, buildSitemapEntries } from "../src/app/sitemap.js";
import robots from "../src/app/robots.js";
import nextConfig from "../next.config.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const landingRoot = path.resolve(__dirname, "..");

test("A. Canonical URL generation uses https://sorafertility.com (non-www) and normalizes legacy www defaults", () => {
  assert.equal(CANONICAL_PUBLIC_ORIGIN, "https://sorafertility.com");
  assert.equal(DEFAULT_GLOBAL_SEO_SETTINGS.canonical_domain, "https://sorafertility.com");
  assert.equal(normalizeSoraCanonicalDomain("https://www.sorafertility.com/"), "https://sorafertility.com");
  assert.equal(normalizeSoraCanonicalDomain("http://www.sorafertility.com"), "https://sorafertility.com");

  const homeMeta = resolveMetadataFromRecords({
    pageRoute: "/",
    defaultTitle: "SORA Fertility",
    defaultDescription: "Desc",
  });
  assert.equal(homeMeta.alternates.canonical, "https://sorafertility.com");

  const aboutMeta = resolveMetadataFromRecords({
    pageRoute: "/about",
    defaultTitle: "About",
    defaultDescription: "Desc",
    defaultCanonical: "https://www.sorafertility.com/about",
  });
  assert.equal(aboutMeta.alternates.canonical, "https://sorafertility.com/about");
  assert.equal(aboutMeta.openGraph.url, "https://sorafertility.com/about");

  // Social share normalizes www -> non-www and strips tracking query params
  assert.equal(
    resolveCanonicalShareUrl("https://www.sorafertility.com/blog/test-post?fbclid=123"),
    "https://sorafertility.com/blog/test-post"
  );
});

test("B & C. Dynamic blog and product pages use https://sorafertility.com canonicals and guard unpublished items", () => {
  const blogSrc = fs.readFileSync(path.join(landingRoot, "src/app/blog/[slug]/page.js"), "utf8");
  assert.equal(/www\.sorafertility\.com/.test(blogSrc), false);
  assert.match(blogSrc, /const canonicalUrl = `https:\/\/sorafertility\.com\$\{routePath\}`/);
  assert.match(blogSrc, /\.eq\("published", true\)/);

  const productSrc = fs.readFileSync(path.join(landingRoot, "src/app/products/[slug]/page.js"), "utf8");
  assert.equal(/www\.sorafertility\.com/.test(productSrc), false);
  assert.match(productSrc, /const canonicalUrl = `https:\/\/sorafertility\.com\$\{routePath\}`/);
  assert.match(productSrc, /url: `https:\/\/sorafertility\.com\/products\/\$\{product\.slug\}`/);
});

test("D & E & F. Sitemap uses non-www origin, deduplicates URLs, excludes private routes, and fails loudly on DB error", () => {
  assert.equal(CANONICAL_SITEMAP_ORIGIN, "https://sorafertility.com");

  const entries = buildSitemapEntries({
    posts: [
      { slug: "low-amh-guide", published: true, updated_at: "2026-12-01T00:00:00Z" },
      { slug: "low-amh-guide", published: true, updated_at: "2026-12-01T00:00:00Z" },
      { slug: "draft-post", published: false, updated_at: "2026-12-01T00:00:00Z" },
    ],
    products: [
      { slug: "pcos-handbook", status: "published", updated_at: "2026-12-01T00:00:00Z" },
      { slug: "pcos-handbook", status: "published", updated_at: "2026-12-01T00:00:00Z" },
      { slug: "hidden-prod", status: "draft", updated_at: "2026-12-01T00:00:00Z" },
    ],
  });

  const urls = entries.map((e) => e.url);
  assert.equal(urls.every((u) => u.startsWith("https://sorafertility.com")), true);
  assert.equal(urls.some((u) => u.includes("www.sorafertility.com")), false);
  assert.equal(urls.filter((u) => u === "https://sorafertility.com/blog/low-amh-guide").length, 1);
  assert.equal(urls.filter((u) => u === "https://sorafertility.com/products/pcos-handbook").length, 1);
  assert.equal(urls.includes("https://sorafertility.com/blog/draft-post"), false);
  assert.equal(urls.includes("https://sorafertility.com/products/hidden-prod"), false);
  assert.equal(urls.some((u) => /\/(superadmin|clinic|my-journey|checkout|api)/.test(u)), false);

  const sitemapSrc = fs.readFileSync(path.join(landingRoot, "src/app/sitemap.js"), "utf8");
  assert.match(sitemapSrc, /throw new Error\(/);
});

test("G. Robots.txt points to https://sorafertility.com/sitemap.xml and host https://sorafertility.com", () => {
  const r = robots();
  assert.equal(r.sitemap, "https://sorafertility.com/sitemap.xml");
  assert.equal(r.host, "https://sorafertility.com");
});

test("H & I. next.config.mjs redirects www.sorafertility.com -> https://sorafertility.com/:path* permanently and blog category filters canonicalize to /blog", async () => {
  const redirects = await nextConfig.redirects();
  assert.ok(Array.isArray(redirects) && redirects.length > 0);
  const wwwRedirect = redirects.find((r) =>
    Array.isArray(r.has) && r.has.some((h) => h.type === "host" && h.value === "www.sorafertility.com")
  );
  assert.ok(wwwRedirect, "Must define www.sorafertility.com -> sorafertility.com redirect");
  assert.equal(wwwRedirect.destination, "https://sorafertility.com/:path*");
  assert.equal(wwwRedirect.permanent, true);

  // Ensure reverse redirect (non-www -> www) is removed
  const reverseRedirect = redirects.find((r) =>
    Array.isArray(r.has) && r.has.some((h) => h.type === "host" && h.value === "sorafertility.com")
  );
  assert.equal(reverseRedirect, undefined);

  const blogIndexSrc = fs.readFileSync(path.join(landingRoot, "src/app/blog/page.js"), "utf8");
  assert.match(blogIndexSrc, /selectedCategory\s*\?\s*\{\s*index:\s*false,\s*follow:\s*true\s*\}/);
  assert.match(blogIndexSrc, /https:\/\/sorafertility\.com\/blog/);
});

test("J. Important public landing pages and tools use non-www canonicals and allow indexing", () => {
  const publicFiles = [
    "src/app/page.js",
    "src/app/fertility-assessment/page.js",
    "src/app/pcos-assessment/page.js",
    "src/app/ivf-clinics/page.js",
    "src/app/products/page.js",
    "src/app/tools/layout.js",
    "src/app/tools/bmi-calculator/layout.js",
    "src/app/tools/due-date-calculator/layout.js",
    "src/app/tools/egg-freezing-planner/layout.js",
    "src/app/tools/ovulation-calculator/layout.js",
    "src/app/tools/period-calculator/layout.js",
  ];

  for (const rel of publicFiles) {
    const src = fs.readFileSync(path.join(landingRoot, rel), "utf8");
    assert.equal(/www\.sorafertility\.com/.test(src), false, `${rel} must not contain www.sorafertility.com`);
    assert.equal(/index:\s*false/.test(src), false, `${rel} must not set noindex`);
  }
});
