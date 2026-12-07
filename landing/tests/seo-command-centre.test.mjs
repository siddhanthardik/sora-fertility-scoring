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
  GOOGLE_OAUTH_SCOPES,
  getGoogleConnectionStatus,
  createOAuthStateToken,
  verifyOAuthStateToken,
  buildGoogleOAuthUrl,
  exchangeOAuthCodeForTokens,
  getGoogleAccessToken,
  sanitizeGoogleError,
} from "../src/lib/seo-command/google-auth.js";

import {
  listSearchConsoleSites,
  getSearchConsoleDashboardData,
} from "../src/lib/seo-command/gsc-client.js";

import {
  assertNonPhiGa4Request,
  getGa4DashboardData,
} from "../src/lib/seo-command/ga4-client.js";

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

test("google-auth: disconnected status when credentials are missing and zero secrets exposed", () => {
  const status = getGoogleConnectionStatus({});
  assert.equal(status.connected, false);
  assert.equal(status.authMode, "disconnected");
  assert.equal(status.gscConfigured, false);
  assert.equal(status.ga4Configured, false);
  assert.ok(status.missingEnvVars.includes("GOOGLE_CLIENT_ID"));
  assert.ok(status.missingEnvVars.includes("GA4_PROPERTY_ID"));
  assert.deepEqual(status.scopes, [
    "https://www.googleapis.com/auth/webmasters.readonly",
    "https://www.googleapis.com/auth/analytics.readonly",
  ]);
});

test("google-auth: OAuth state token creation, session binding, one-time nonce consumption, tamper rejection, and expiry", () => {
  const env = { GOOGLE_OAUTH_STATE_SECRET: "test-secret-key-32-chars-minimum!!" };
  const sessionA = "superadmin-session-cookie-A";
  const sessionB = "superadmin-session-cookie-B";
  const token = createOAuthStateToken({ env, ttlSeconds: 300, sessionToken: sessionA });

  // Wrong session rejected without consuming nonce
  assert.equal(verifyOAuthStateToken(token, token, { env, sessionToken: sessionB }).valid, false);
  // Valid session succeeds and consumes nonce
  assert.equal(verifyOAuthStateToken(token, token, { env, sessionToken: sessionA }).valid, true);
  // Replay rejected (one-time nonce)
  assert.equal(verifyOAuthStateToken(token, token, { env, sessionToken: sessionA }).valid, false);

  assert.equal(verifyOAuthStateToken(token, "wrong-token", { env, sessionToken: sessionA }).valid, false);

  const [payload, sig] = token.split(".");
  const tampered = `${payload}.${sig.slice(0, -2)}aa`;
  assert.equal(verifyOAuthStateToken(tampered, tampered, { env, sessionToken: sessionA }).valid, false);

  const expired = createOAuthStateToken({ env, ttlSeconds: -10, sessionToken: sessionA });
  assert.equal(verifyOAuthStateToken(expired, expired, { env, sessionToken: sessionA }).valid, false);
});

test("google-auth: buildGoogleOAuthUrl uses minimum read-only scopes and exchanges code", async () => {
  const env = {
    GOOGLE_CLIENT_ID: "client-id-123",
    GOOGLE_CLIENT_SECRET: "client-secret-xyz",
    GOOGLE_REDIRECT_URI: "https://www.sorafertility.com/api/superadmin/seo/google/callback",
    GOOGLE_OAUTH_STATE_SECRET: "state-secret-123",
  };
  const state = createOAuthStateToken({ env });
  const url = new URL(buildGoogleOAuthUrl({ env, state }));
  assert.equal(url.origin, "https://accounts.google.com");
  assert.equal(url.searchParams.get("scope"), GOOGLE_OAUTH_SCOPES.join(" "));
  assert.equal(url.searchParams.get("state"), state);

  const mockFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      access_token: "ya29.mock-access",
      refresh_token: "1//mock-refresh",
      expires_in: 3600,
    }),
  });
  const tokens = await exchangeOAuthCodeForTokens({ code: "auth-code", env, fetchImpl: mockFetch });
  assert.equal(tokens.accessToken, "ya29.mock-access");
  assert.equal(tokens.refreshToken, "1//mock-refresh");
});

test("google-auth: Service Account JWT signing and error sanitization", async () => {
  const { privateKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });

  const env = {
    GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({
      client_email: "seo-reader@sora.iam.gserviceaccount.com",
      private_key: privateKey,
    }),
  };

  let capturedBody = "";
  const mockFetch = async (_url, init) => {
    capturedBody = init.body;
    return {
      ok: true,
      status: 200,
      json: async () => ({ access_token: "ya29.sa-token" }),
    };
  };

  const result = await getGoogleAccessToken({ env, fetchImpl: mockFetch });
  assert.equal(result.authMode, "service_account");
  assert.equal(result.accessToken, "ya29.sa-token");
  assert.ok(capturedBody.includes("urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer"));

  const sanitized = sanitizeGoogleError(new Error("Failed with ya29.secretToken123 and 1//refreshSecret"));
  assert.ok(!sanitized.includes("ya29.secretToken123"));
  assert.ok(!sanitized.includes("1//refreshSecret"));
});

test("gsc-client: honest disconnected state, mocked GSC data retrieval, and API error handling", async () => {
  const disconnected = await getSearchConsoleDashboardData({ env: {} });
  assert.equal(disconnected.connected, false);
  assert.equal(disconnected.status, "disconnected");

  const env = {
    GOOGLE_CLIENT_ID: "cid",
    GOOGLE_CLIENT_SECRET: "csec",
    GOOGLE_OAUTH_REFRESH_TOKEN: "1//ref",
    GOOGLE_SEARCH_CONSOLE_SITE_URL: "https://www.sorafertility.com/",
  };

  const mockFetch = async (url) => {
    if (url.includes("oauth2.googleapis.com/token")) {
      return { ok: true, status: 200, json: async () => ({ access_token: "ya29.test" }) };
    }
    if (url.endsWith("/sites")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          siteEntry: [
            { siteUrl: "https://www.sorafertility.com/", permissionLevel: "siteOwner" },
            { siteUrl: "https://sorafertility.com/", permissionLevel: "siteOwner" },
          ],
        }),
      };
    }
    if (url.includes("/searchAnalytics/query")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          rows: [
            { keys: ["egg freezing india"], clicks: 10, impressions: 500, ctr: 0.02, position: 6.4 },
          ],
        }),
      };
    }
    return { ok: false, status: 404, json: async () => ({ error: { message: "Not found" } }) };
  };

  const sitesRes = await listSearchConsoleSites({ env, fetchImpl: mockFetch });
  assert.equal(sitesRes.connected, true);
  assert.equal(sitesRes.hasWwwProperty, true);
  assert.equal(sitesRes.hasApexProperty, true);

  const gscRes = await getSearchConsoleDashboardData({ env, fetchImpl: mockFetch });
  assert.equal(gscRes.connected, true);
  assert.equal(gscRes.data.summary.clicks, 10);
  assert.equal(gscRes.data.insights.highImpressionLowCtrQueries.length, 1);

  const errorFetch = async (url) => {
    if (url.includes("oauth2.googleapis.com/token")) {
      return { ok: true, status: 200, json: async () => ({ access_token: "ya29.test" }) };
    }
    return { ok: false, status: 403, json: async () => ({ error: { message: "Permission denied" } }) };
  };
  const errRes = await getSearchConsoleDashboardData({ env, fetchImpl: errorFetch });
  assert.equal(errRes.connected, false);
  assert.equal(errRes.status, "error");
  assert.match(errRes.reason, /Permission denied/);
});

test("ga4-client: disconnected state, PHI privacy guardrail, and mocked GA4 retrieval", async () => {
  const disconnected = await getGa4DashboardData({ env: {} });
  assert.equal(disconnected.connected, false);
  assert.equal(disconnected.status, "disconnected");

  assert.throws(() => assertNonPhiGa4Request(["assessment_answers"], ["sessions"]), /privacy guardrail/i);
  assert.throws(() => assertNonPhiGa4Request(["landingPage"], ["pcos_result"]), /privacy guardrail/i);
  assert.throws(
    () =>
      assertNonPhiGa4Request(
        ["landingPage"],
        ["sessions"],
        { filter: { fieldName: "customEvent:amh_level", stringFilter: { value: "0.7" } } }
      ),
    /privacy guardrail/i
  );
  assert.throws(
    () =>
      assertNonPhiGa4Request(
        ["landingPage"],
        ["sessions"],
        null,
        { filter: { fieldName: "diagnosis_flag" } }
      ),
    /privacy guardrail/i
  );

  const env = {
    GOOGLE_CLIENT_ID: "cid",
    GOOGLE_CLIENT_SECRET: "csec",
    GOOGLE_OAUTH_REFRESH_TOKEN: "1//ref",
    GA4_PROPERTY_ID: "123456789",
  };

  const mockFetch = async (url) => {
    if (url.includes("oauth2.googleapis.com/token")) {
      return { ok: true, status: 200, json: async () => ({ access_token: "ya29.test" }) };
    }
    if (url.includes(":runReport")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          rows: [
            {
              dimensionValues: [{ value: "/tools/egg-freezing-planner" }],
              metricValues: [{ value: "42" }, { value: "38" }, { value: "0.71" }, { value: "5" }],
            },
          ],
        }),
      };
    }
    return { ok: false, status: 400, json: async () => ({}) };
  };

  const ga4Res = await getGa4DashboardData({ env, fetchImpl: mockFetch });
  assert.equal(ga4Res.connected, true);
  assert.equal(ga4Res.data.landingPages[0].landingPage, "/tools/egg-freezing-planner");
  assert.equal(ga4Res.data.landingPages[0].sessions, 42);
});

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
  assert.ok(routeFiles.length >= 11, "Expected all SEO Command Centre API routes");
  for (const file of routeFiles) {
    const src = fs.readFileSync(file, "utf8");
    assert.match(src, /authorizeSuperadminRequest/, `${file} must enforce authorizeSuperadminRequest`);
    if (/\bexport async function (POST|PATCH|DELETE)\b/.test(src)) {
      assert.match(src, /checkOrigin:\s*true/, `${file} mutations must enforce checkOrigin: true`);
    }
  }
});
