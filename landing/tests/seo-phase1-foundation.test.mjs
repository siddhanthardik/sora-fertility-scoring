import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildSitemapEntries,
  dynamic as sitemapDynamic,
} from "../src/app/sitemap.js";
import {
  normalizeCrawlUrl,
  normalizePathname,
  isThinContentExemptPath,
  runTechnicalCrawl,
  DEFAULT_CRAWL_MAX_PAGES,
} from "../src/lib/seo-command/crawler.js";
import {
  normalizeKeywordValue,
  upsertKeywordRecord,
} from "../src/lib/seo-command/keywords.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const landingRoot = path.resolve(__dirname, "..");
const PUBLIC_DNS_LOOKUP = async () => [{ address: "93.184.216.34", family: 4 }];

test("sitemap: dynamic export, includes published blogs/products, excludes drafts/private/invalid/duplicates", () => {
  assert.equal(sitemapDynamic, "force-dynamic");

  const entries = buildSitemapEntries({
    posts: [
      { slug: "fertile-window-guide", published: true, updated_at: "2026-12-01T00:00:00Z" },
      { slug: "fertile-window-guide", published: true, updated_at: "2026-12-02T00:00:00Z" }, // duplicate
      { slug: "draft-post", published: false },
      { slug: "../superadmin", published: true },
      { slug: "bad slug with space", published: true },
    ],
    products: [
      { slug: "practical-pcos-reversal-handbook", status: "published", metadata: { is_available: true } },
      { slug: "draft-ebook", status: "draft", metadata: { is_available: true } },
      { slug: "unavailable-guide", status: "published", metadata: { is_available: false } },
    ],
  });

  const urls = entries.map((e) => e.url);
  assert.equal(urls.includes("https://www.sorafertility.com/blog/fertile-window-guide"), true);
  assert.equal(urls.includes("https://www.sorafertility.com/products/practical-pcos-reversal-handbook"), true);
  assert.equal(urls.includes("https://www.sorafertility.com/membership/plans"), true);
  assert.equal(urls.some((u) => u.includes("draft-post") || u.includes("draft-ebook") || u.includes("unavailable-guide")), false);
  assert.equal(urls.some((u) => u.includes("superadmin") || u.includes("bad slug")), false);
  assert.equal(new Set(urls).size, urls.length, "Sitemap must not contain duplicate URLs");
});

test("crawler: URL normalization deduplicates root, trailing slashes, tracking params, and /blog?category=...", () => {
  assert.equal(normalizeCrawlUrl("https://www.sorafertility.com"), "https://www.sorafertility.com/");
  assert.equal(normalizeCrawlUrl("https://www.sorafertility.com/"), "https://www.sorafertility.com/");
  assert.equal(normalizeCrawlUrl("https://www.sorafertility.com/about/"), "https://www.sorafertility.com/about");
  assert.equal(
    normalizeCrawlUrl("https://www.sorafertility.com/blog?category=PCOS&utm_source=fb&fbclid=123#top"),
    "https://www.sorafertility.com/blog"
  );
  assert.equal(normalizePathname("/tools/"), "/tools");
  assert.equal(isThinContentExemptPath("/contact"), true);
  assert.equal(isThinContentExemptPath("/privacy-policy"), true);
  assert.equal(isThinContentExemptPath("/blog/some-article"), false);
  assert.equal(DEFAULT_CRAWL_MAX_PAGES, 100);
});

test("crawler: deduplicates / and /blog?category=*, reports completion vs limit, and applies site-wide score deductions", async () => {
  const pagesMap = {
    "https://www.sorafertility.com/robots.txt": { status: 200, contentType: "text/plain", body: "User-agent: *\nAllow: /\n" },
    "https://www.sorafertility.com/sitemap.xml": {
      status: 200,
      contentType: "application/xml",
      body: `<urlset>
        <url><loc>https://www.sorafertility.com</loc></url>
        <url><loc>https://www.sorafertility.com/blog</loc></url>
        <url><loc>https://www.sorafertility.com/contact</loc></url>
        <url><loc>https://www.sorafertility.com/orphan-guide</loc></url>
      </urlset>`,
    },
    "https://www.sorafertility.com/": {
      status: 200,
      contentType: "text/html",
      body: `<html><head><title>Shared Title</title><meta name="description" content="Shared Desc"><link rel="canonical" href="https://www.sorafertility.com"></head>
        <body><h1>Home</h1><a href="/">Root</a><a href="/blog">Blog</a><a href="/blog?category=PCOS">PCOS</a><a href="/blog?category=Fertility">Fertility</a><a href="/contact">Contact</a></body></html>`,
    },
    "https://www.sorafertility.com/blog": {
      status: 200,
      contentType: "text/html",
      body: `<html><head><title>Shared Title</title><meta name="description" content="Shared Desc"><link rel="canonical" href="https://www.sorafertility.com/blog"></head>
        <body><h1>Blog</h1><p>${"article ".repeat(350)}</p></body></html>`,
    },
    "https://www.sorafertility.com/contact": {
      status: 200,
      contentType: "text/html",
      body: `<html><head><title>Contact SORA</title><meta name="description" content="Contact desc"><link rel="canonical" href="https://www.sorafertility.com/contact"></head>
        <body><h1>Contact</h1><p>Short contact form copy.</p></body></html>`,
    },
    "https://www.sorafertility.com/orphan-guide": {
      status: 200,
      contentType: "text/html",
      body: `<html><head><title>Orphan Guide</title><meta name="description" content="Orphan desc"><link rel="canonical" href="https://www.sorafertility.com/orphan-guide"></head>
        <body><h1>Orphan</h1><p>${"guide ".repeat(350)}</p></body></html>`,
    },
  };

  const mockFetch = async (url) => {
    const entry = pagesMap[url];
    if (!entry) return { status: 404, ok: false, headers: new Headers({ "content-type": "text/html" }), text: async () => "" };
    return {
      status: entry.status,
      ok: entry.status >= 200 && entry.status < 300,
      headers: new Headers({ "content-type": entry.contentType }),
      text: async () => entry.body,
    };
  };

  // Full crawl completes
  const full = await runTechnicalCrawl({
    baseUrl: "https://www.sorafertility.com",
    maxPages: 100,
    delayMs: 0,
    lookupFn: PUBLIC_DNS_LOOKUP,
    fetchImpl: mockFetch,
  });

  assert.equal(full.pages.length, 4, "Should not crawl / twice or /blog?category=* separately");
  assert.equal(full.summary.crawlStatus, "completed");
  assert.equal(full.summary.reachedLimit, false);

  const contact = full.pages.find((p) => p.pathname === "/contact");
  assert.equal(contact.seoScore, 100, "Utility/form page /contact must not be penalized for thin content");

  const blog = full.pages.find((p) => p.pathname === "/blog");
  assert.equal(blog.seoScore, 87, "Duplicate title (-8) + duplicate description (-5) should equal 87");
  assert.ok(blog.scoreBreakdown.some((b) => b.reason === "Duplicate title" && b.deduction === 8));
  assert.ok(blog.scoreBreakdown.some((b) => b.reason === "Duplicate meta description" && b.deduction === 5));

  const orphan = full.pages.find((p) => p.pathname === "/orphan-guide");
  assert.equal(orphan.isOrphan, true);
  assert.equal(orphan.seoScore, 94, "Orphan page deduction (-6) should equal 94");

  // Limited crawl reports stopped_at_limit
  const limited = await runTechnicalCrawl({
    baseUrl: "https://www.sorafertility.com",
    maxPages: 2,
    delayMs: 0,
    lookupFn: PUBLIC_DNS_LOOKUP,
    fetchImpl: mockFetch,
  });
  assert.equal(limited.pages.length, 2);
  assert.equal(limited.summary.reachedLimit, true);
  assert.equal(limited.summary.crawlStatus, "stopped_at_limit");
  assert.equal(limited.summary.remainingQueueCount, 2);
});

test("keywords: case-insensitive and whitespace-normalized upsert updates existing rows without duplicates", async () => {
  assert.equal(normalizeKeywordValue("  Egg   Freezing  India  "), "Egg Freezing India");

  const store = [{ id: "kw-1", keyword: "Egg Freezing India", priority: "low", source: "manual" }];
  const mockSupabase = {
    from(table) {
      assert.equal(table, "seo_keyword_projects");
      return {
        select() {
          return {
            ilike(_col, val) {
              return {
                limit() {
                  const lower = String(val).toLowerCase();
                  return Promise.resolve({
                    data: store.filter((r) => r.keyword.toLowerCase() === lower),
                    error: null,
                  });
                },
              };
            },
          };
        },
        update(patch) {
          return {
            eq(_col, id) {
              return {
                select() {
                  return {
                    single() {
                      const idx = store.findIndex((r) => r.id === id);
                      store[idx] = { ...store[idx], ...patch };
                      return Promise.resolve({ data: store[idx], error: null });
                    },
                  };
                },
              };
            },
          };
        },
        insert(row) {
          return {
            select() {
              return {
                single() {
                  const created = { id: `kw-${store.length + 1}`, ...row };
                  store.push(created);
                  return Promise.resolve({ data: created, error: null });
                },
              };
            },
          };
        },
      };
    },
  };

  // Same keyword with different case and whitespace updates existing row instead of inserting duplicate
  const updated = await upsertKeywordRecord(mockSupabase, {
    keyword: "  egg   freezing india ",
    source: "gsc",
    priority: "high",
  });
  assert.equal(updated.error, null);
  assert.equal(store.length, 1);
  assert.equal(updated.data.id, "kw-1");
  assert.equal(updated.data.priority, "high");

  // New keyword inserts cleanly
  const created = await upsertKeywordRecord(mockSupabase, {
    keyword: "PCOS diet plan",
    source: "manual",
    priority: "medium",
  });
  assert.equal(created.error, null);
  assert.equal(store.length, 2);
  assert.equal(created.data.keyword, "PCOS diet plan");
});

test("metadata & single-H1: all 7 target routes wire buildMetadata with unique defaults, and product markdown demotes h1 to h2", () => {
  const targets = [
    ["src/app/book-appointment/layout.js", "/book-appointment"],
    ["src/app/contact/layout.js", "/contact"],
    ["src/app/cookie-policy/page.js", "/cookie-policy"],
    ["src/app/privacy-policy/page.js", "/privacy-policy"],
    ["src/app/terms-of-service/page.js", "/terms-of-service"],
    ["src/app/pcos-assessment/sample/layout.js", "/pcos-assessment/sample"],
    ["src/app/membership/plans/page.js", "/membership/plans"],
  ];

  const titles = new Set();
  for (const [relPath, expectedRoute] of targets) {
    const src = fs.readFileSync(path.join(landingRoot, relPath), "utf8");
    assert.ok(src.includes("buildMetadata"), `Expected buildMetadata in ${relPath}`);
    assert.ok(src.includes(`"${expectedRoute}"`), `Expected route ${expectedRoute} in ${relPath}`);
    const titleMatch = src.match(/buildMetadata\(\s*"[^"]+",\s*"([^"]+)"/);
    assert.ok(titleMatch, `Missing default title in ${relPath}`);
    assert.notEqual(titleMatch[1], "SORA Fertility | Your Reproductive-Health Companion");
    assert.equal(titles.has(titleMatch[1]), false, `Duplicate title found in ${relPath}`);
    titles.add(titleMatch[1]);
  }

  const productPageSrc = fs.readFileSync(path.join(landingRoot, "src/app/products/[slug]/page.js"), "utf8");
  const h1Matches = productPageSrc.match(/<h1\b/g) || [];
  assert.equal(h1Matches.length, 1, "Product detail page must contain only 1 <h1>");

  const mdSrc = fs.readFileSync(path.join(landingRoot, "src/app/products/[slug]/ProductDescriptionMarkdown.js"), "utf8");
  assert.match(mdSrc, /h1:\s*\(\{\s*children,\s*\.\.\.props\s*\}\)\s*=>\s*<h2\s*\{\.\.\.props\}>\{children\}<\/h2>/);
});
