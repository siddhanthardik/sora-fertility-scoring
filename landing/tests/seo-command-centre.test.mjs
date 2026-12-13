import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import {
  classifySearchIntent,
  inferTopicClusterAndTarget,
  fetchGoogleAutocompleteSuggestions,
} from "../src/lib/seo-command/keywords.js";

import {
  normalizeCompetitorDomain,
  analyzeCompetitorDomain,
} from "../src/lib/seo-command/competitors.js";

import { sanitizeActionDetails } from "../src/lib/seo-command/logger.js";

import {
  isPrivateOrReservedIp,
  isCrawlerExcludedPath,
  assertSafePublicUrl,
  readResponseTextWithLimit,
  safeFetchWithRedirects,
  parseRobotsTxt,
  isAllowedByRobots,
  runTechnicalCrawl,
} from "../src/lib/seo-command/crawler.js";

import { analyzePageAeo } from "../src/lib/seo-command/aeo-analyzer.js";

const PUBLIC_DNS_LOOKUP = async () => [{ address: "93.184.216.34", family: 4 }];

test("crawler: SSRF IP blocking, DNS rebinding protection, private route blocking, and redirect validation", async () => {
  for (const privateIp of [
    "127.0.0.1",
    "10.0.0.1",
    "172.16.5.4",
    "192.168.1.10",
    "169.254.169.254",
    "100.64.0.1",
    "::1",
    "fc00::1",
    "fe80::1",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "64:ff9b::7f00:1",
    "2001::1",
    "2002:7f00:1::",
    "2001:db8::1",
    "100::1",
  ]) {
    assert.equal(isPrivateOrReservedIp(privateIp), true, `Expected ${privateIp} to be blocked`);
  }
  assert.equal(isPrivateOrReservedIp("93.184.216.34"), false);

  const validated = await assertSafePublicUrl("https://www.sorafertility.com/tools", {
    lookupFn: PUBLIC_DNS_LOOKUP,
  });
  assert.equal(validated.resolvedRecords[0].address, "93.184.216.34");

  await assert.rejects(
    () =>
      readResponseTextWithLimit(
        { headers: new Headers({ "content-length": "99999999" }), text: async () => "" },
        1024
      ),
    /exceeds limit/i
  );

  const oversizedStream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode("a".repeat(600)));
      controller.enqueue(new TextEncoder().encode("b".repeat(600)));
      controller.close();
    },
  });
  await assert.rejects(
    () => readResponseTextWithLimit({ headers: new Headers(), body: oversizedStream }, 1024),
    /streaming size limit/i
  );

  for (const privPath of ["/superadmin", "/clinic/billing", "/order/success", "/my-journey", "/api/health"]) {
    assert.equal(isCrawlerExcludedPath(privPath), true, `Expected ${privPath} to be excluded`);
  }

  await assert.rejects(
    () =>
      assertSafePublicUrl("https://www.sorafertility.com/tools", {
        lookupFn: async () => [{ address: "169.254.169.254", family: 4 }],
      }),
    /private\/reserved IP/i
  );

  await assert.rejects(
    () =>
      assertSafePublicUrl("https://evil.example.com/", {
        lookupFn: PUBLIC_DNS_LOOKUP,
      }),
    /Hostname not in approved domain list/i
  );

  await assert.rejects(
    () =>
      assertSafePublicUrl("https://www.sorafertility.com/superadmin", {
        lookupFn: PUBLIC_DNS_LOOKUP,
      }),
    /Private or excluded route blocked/i
  );

  const redirectMockFetch = async () => ({
    status: 302,
    headers: new Headers({ location: "https://169.254.169.254/latest/meta-data" }),
  });

  await assert.rejects(
    () =>
      safeFetchWithRedirects("https://www.sorafertility.com/tools", {
        lookupFn: PUBLIC_DNS_LOOKUP,
        fetchImpl: redirectMockFetch,
      }),
    /Hostname not in approved domain list/i
  );
});

test("crawler: robots.txt compliance, specific user-agent, wildcards, rate limit, duplicate/canonical/broken-link/orphan detection", async () => {
  const rules = parseRobotsTxt(
    "User-agent: *\nDisallow: /private-draft/\nDisallow: /*.json$\nAllow: /tools/\n\nUser-agent: SORA-Native-SEO-Crawler\nDisallow: /private-draft/\nDisallow: /api/*.json$\nAllow: /tools/"
  );
  assert.equal(isAllowedByRobots("/private-draft/test", rules), false);
  assert.equal(isAllowedByRobots("/api/data.json", rules), false);
  assert.equal(isAllowedByRobots("/tools/bmi-calculator", rules), true);

  const pagesMap = {
    "https://www.sorafertility.com/robots.txt": {
      status: 200,
      contentType: "text/plain",
      body: "User-agent: *\nDisallow: /blocked-by-robots\n",
    },
    "https://www.sorafertility.com/sitemap.xml": {
      status: 200,
      contentType: "application/xml",
      body: `<urlset>
        <url><loc>https://www.sorafertility.com/</loc></url>
        <url><loc>https://www.sorafertility.com/tools/bmi-calculator</loc></url>
        <url><loc>https://www.sorafertility.com/orphan-page</loc></url>
        <url><loc>https://www.sorafertility.com/superadmin</loc></url>
        <url><loc>https://www.sorafertility.com/blocked-by-robots</loc></url>
      </urlset>`,
    },
    "https://www.sorafertility.com/": {
      status: 200,
      contentType: "text/html",
      body: `<html><head><title>SORA Home</title><meta name="description" content="Dup desc"><link rel="canonical" href="https://www.sorafertility.com/"></head>
        <body><h1>Home</h1><a href="/tools/bmi-calculator">BMI</a><a href="/broken-link">Broken</a><img src="/a.jpg"></body></html>`,
    },
    "https://www.sorafertility.com/tools/bmi-calculator": {
      status: 200,
      contentType: "text/html",
      body: `<html><head><title>SORA Home</title><meta name="description" content="Dup desc"></head>
        <body><h1>BMI</h1><h1>Extra H1</h1><script type="application/ld+json">{bad json</script></body></html>`,
    },
    "https://www.sorafertility.com/orphan-page": {
      status: 200,
      contentType: "text/html",
      body: `<html><head><title>Orphan</title></head><body><h1>Orphan</h1><p>${"word ".repeat(320)}</p></body></html>`,
    },
    "https://www.sorafertility.com/broken-link": {
      status: 404,
      contentType: "text/html",
      body: "<html><body>Not Found</body></html>",
    },
  };

  const mockFetch = async (url) => {
    const entry = pagesMap[url];
    if (!entry) {
      return { status: 404, ok: false, headers: new Headers({ "content-type": "text/html" }), text: async () => "" };
    }
    return {
      status: entry.status,
      ok: entry.status >= 200 && entry.status < 300,
      headers: new Headers({ "content-type": entry.contentType }),
      text: async () => entry.body,
    };
  };

  const startedAt = Date.now();
  const report = await runTechnicalCrawl({
    baseUrl: "https://www.sorafertility.com",
    maxPages: 10,
    delayMs: 20,
    lookupFn: PUBLIC_DNS_LOOKUP,
    fetchImpl: mockFetch,
  });
  const elapsed = Date.now() - startedAt;

  assert.ok(elapsed >= 40, "Expected conservative crawl delay between requests");
  assert.equal(report.pages.some((p) => p.pathname === "/superadmin"), false);
  assert.equal(report.pages.some((p) => p.pathname === "/blocked-by-robots"), false);
  assert.equal(report.summary.brokenLinksCount, 1);
  assert.equal(report.summary.duplicateTitlesCount, 2);
  assert.equal(report.summary.duplicateDescriptionsCount, 2);
  assert.equal(report.summary.orphanPagesCount, 1);
  assert.equal(report.summary.invalidJsonLdPagesCount, 1);
});

test("aeo-analyzer: scores answer-first medical educational page and includes non-prediction disclaimer", () => {
  const richHtml = `
    <html>
      <head>
        <script type="application/ld+json">{"@type":"WebPage","name":"Egg Freezing Planner"}</script>
      </head>
      <body>
        <h1>Egg Freezing Planner</h1>
        <p>Egg freezing (oocyte cryopreservation) is a fertility preservation option that helps you understand timeline factors and key questions to discuss with a specialist.</p>
        <h2>What factors influence egg freezing planning?</h2>
        <ul><li>Age at retrieval</li><li>Ovarian reserve markers</li></ul>
        <h2>When should you consult a fertility specialist?</h2>
        <table><tr><th>Factor</th><th>Context</th></tr></table>
        <p>SORA Fertility provides this educational tool for informational purposes only. It is not medical advice and does not diagnose any condition. References: ASRM and ESHRE guidelines.</p>
        <p>${"Educational fertility context. ".repeat(110)}</p>
        <a href="/tools/ovulation-calculator">Ovulation</a>
        <a href="/tools/bmi-calculator">BMI</a>
        <a href="/fertility-assessment">Assessment</a>
      </body>
    </html>
  `;

  const rich = analyzePageAeo({ url: "https://www.sorafertility.com/tools/egg-freezing-planner", html: richHtml });
  assert.ok(rich.score >= 85, `Expected high AEO score, got ${rich.score}`);
  assert.ok(rich.disclaimer.includes("does not predict or guarantee AI search citations"));

  const thin = analyzePageAeo({ url: "https://www.sorafertility.com/thin", html: "<html><body><h1>Hi</h1><p>Short.</p></body></html>" });
  assert.ok(thin.score < 30);
  assert.ok(thin.recommendations.length >= 6);
});

test("keywords: intent classification, topic clustering, mocked autocomplete, and no fabricated volume", async () => {
  assert.equal(classifySearchIntent("egg freezing cost in india"), "transactional");
  assert.equal(classifySearchIntent("ovulation calculator"), "commercial");
  assert.equal(classifySearchIntent("sora fertility"), "navigational");
  assert.equal(classifySearchIntent("what is amh hormone"), "informational");

  const cluster = inferTopicClusterAndTarget("egg freezing india");
  assert.equal(cluster.targetUrl, "/tools/egg-freezing-planner");

  const mockFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ["egg freezing", ["egg freezing india", "what is egg freezing"]],
  });
  const res = await fetchGoogleAutocompleteSuggestions("egg freezing", { fetchImpl: mockFetch });
  assert.equal(res.ok, true);
  assert.equal(res.suggestions.length, 2);
  assert.equal("searchVolume" in res.suggestions[0], false);
  assert.equal("keywordDifficulty" in res.suggestions[0], false);
});

test("competitors: domain validation blocks internal/IP hosts and public crawl returns structural comparison", async () => {
  assert.throws(() => normalizeCompetitorDomain("127.0.0.1"), /Invalid or blocked/i);
  assert.throws(() => normalizeCompetitorDomain("localhost"), /Invalid or blocked/i);
  assert.throws(() => normalizeCompetitorDomain("intranet.local"), /Invalid or blocked/i);
  assert.equal(normalizeCompetitorDomain("https://ExampleClinic.com/about"), "exampleclinic.com");

  const mockFetch = async (url) => {
    if (url.endsWith("/robots.txt")) return { ok: false, status: 404, headers: new Headers(), text: async () => "" };
    if (url.endsWith("/sitemap.xml")) return { ok: false, status: 404, headers: new Headers(), text: async () => "" };
    return {
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "text/html" }),
      text: async () => "<html><head><title>Clinic Guide</title></head><body><h1>Fertility Guide</h1><p>Sample text</p></body></html>",
    };
  };
  const summary = await analyzeCompetitorDomain("exampleclinic.com", {
    maxPages: 2,
    delayMs: 0,
    lookupFn: PUBLIC_DNS_LOOKUP,
    fetchImpl: mockFetch,
  });
  assert.equal(summary.domain, "exampleclinic.com");
  assert.equal(summary.pagesAnalyzed, 1);
  assert.match(summary.disclaimer, /Private traffic, rankings/i);
});

test("security: action log sanitizer strips secrets/PII and all SEO API routes enforce authorizeSuperadminRequest", () => {
  const cleaned = sanitizeActionDetails({
    domain: "sorafertility.com",
    access_token: "ya29.secret",
    refresh_token: "1//secret",
    email: "patient@example.com",
    assessment_answers: { age: 32 },
    nested: { client_secret: "shh", note: "ok" },
  });
  assert.equal("access_token" in cleaned, false);
  assert.equal("refresh_token" in cleaned, false);
  assert.equal("email" in cleaned, false);
  assert.equal("assessment_answers" in cleaned, false);
  assert.equal("client_secret" in cleaned.nested, false);
  assert.equal(cleaned.nested.note, "ok");

  const apiRoot = path.resolve("src/app/api/superadmin/seo");
  const routeFiles = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name === "route.js") routeFiles.push(full);
    }
  }
  walk(apiRoot);
  assert.equal(routeFiles.length, 8, "Expected all 8 native SEO Command Centre API routes");
  for (const file of routeFiles) {
    const src = fs.readFileSync(file, "utf8");
    assert.match(src, /authorizeSuperadminRequest/, `${file} must enforce authorizeSuperadminRequest`);
    if (/\bexport async function (POST|PATCH|DELETE)\b/.test(src)) {
      assert.match(src, /checkOrigin:\s*true/, `${file} mutations must enforce checkOrigin: true`);
    }
  }
});
