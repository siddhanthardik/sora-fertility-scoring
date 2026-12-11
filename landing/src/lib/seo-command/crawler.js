/**
 * Native SORA Technical SEO Crawler (Cheerio-based, MIT licence).
 *
 * Security & Compliance Safeguards:
 * - Strict SSRF protection: blocks private, loopback, link-local, CGNAT, and reserved IPv4/IPv6 ranges.
 * - DNS rebinding protection: resolves hostnames via dns.lookup({ all: true }) before every fetch.
 * - Manual redirect validation: validates every redirect hop against allowedHostnames + DNS/IP checks.
 * - Private route exclusion: never crawls /superadmin, /clinic, /order, /checkout, /my-journey, /my-account, /widget, /crm, /api.
 * - Respects robots.txt rules and enforces conservative crawl rate limits.
 */

import crypto from "crypto";
import dns from "dns";
import net from "net";
import * as cheerio from "cheerio";
import { Agent } from "undici";
import { isPrivateRoute } from "../tracking-routes.js";

export const DEFAULT_MAX_HTML_BYTES = 2 * 1024 * 1024;
export const DEFAULT_MAX_SITEMAP_BYTES = 5 * 1024 * 1024;

export const CRAWLER_PRIVATE_PREFIXES = [
  "/superadmin",
  "/clinic",
  "/order",
  "/checkout",
  "/my-journey",
  "/my-account",
  "/widget",
  "/crm",
  "/api",
  "/_next",
];

export const DEFAULT_ALLOWED_HOSTNAMES = ["www.sorafertility.com", "sorafertility.com"];
export const DEFAULT_CRAWL_MAX_PAGES = 100;
export const HARD_CRAWL_MAX_PAGES = 150;

const TRACKING_QUERY_PARAMS = new Set([
  "fbclid",
  "gclid",
  "msclkid",
  "mc_cid",
  "mc_eid",
  "ref",
]);

const NON_INDEXABLE_FILTER_PARAMS_BY_PATH = {
  "/blog": new Set(["category", "tag", "page", "sort", "q", "search"]),
  "/products": new Set(["category", "type", "sort", "q", "search"]),
};

const THIN_CONTENT_EXEMPT_PATHS = new Set([
  "/",
  "/contact",
  "/book-appointment",
  "/privacy-policy",
  "/terms-of-service",
  "/cookie-policy",
  "/membership",
  "/membership/plans",
]);

export function normalizePathname(pathname) {
  if (!pathname || pathname === "/") return "/";
  const cleaned = String(pathname).replace(/\/+$/, "");
  return cleaned.startsWith("/") ? cleaned : `/${cleaned}`;
}

export function isThinContentExemptPath(pathname) {
  return THIN_CONTENT_EXEMPT_PATHS.has(normalizePathname(pathname).toLowerCase());
}

/**
 * Normalize a crawl URL for consistent deduplication and canonical comparison:
 * - Lowercase protocol/hostname, strip hash fragment.
 * - Strip trailing slash on non-root paths; keep "/" for root.
 * - Strip tracking parameters (utm_*, fbclid, gclid, etc.) and non-indexable filter params
 *   such as `/blog?category=...` so filtered views are not crawled as separate duplicate pages.
 */
export function normalizeCrawlUrl(rawUrl, baseUrl = undefined) {
  const parsed = baseUrl ? new URL(rawUrl, baseUrl) : new URL(rawUrl);
  parsed.hash = "";
  parsed.pathname = normalizePathname(parsed.pathname);

  const filterParams = NON_INDEXABLE_FILTER_PARAMS_BY_PATH[parsed.pathname.toLowerCase()];
  const keptEntries = [];
  for (const [key, value] of parsed.searchParams.entries()) {
    const lowerKey = key.toLowerCase();
    if (lowerKey.startsWith("utm_") || TRACKING_QUERY_PARAMS.has(lowerKey)) {
      continue;
    }
    if (filterParams && filterParams.has(lowerKey)) {
      continue;
    }
    keptEntries.push([key, value]);
  }
  keptEntries.sort(([a], [b]) => a.localeCompare(b));
  parsed.search = "";
  for (const [key, value] of keptEntries) {
    parsed.searchParams.append(key, value);
  }

  return parsed.toString();
}

function ipv4ToInt(ip) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return null;
  }
  return (((parts[0] << 24) >>> 0) + ((parts[1] << 16) >>> 0) + ((parts[2] << 8) >>> 0) + (parts[3] >>> 0)) >>> 0;
}

function inIpv4Cidr(ipInt, baseStr, maskBits) {
  const baseInt = ipv4ToInt(baseStr);
  if (baseInt === null) return false;
  const mask = maskBits === 0 ? 0 : (~0 << (32 - maskBits)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

/**
 * Returns true if an IPv4 or IPv6 address is private, loopback, link-local, CGNAT, multicast, or reserved.
 */
export function isPrivateOrReservedIp(ip) {
  if (!ip || typeof ip !== "string") return true;
  const trimmed = ip.trim().toLowerCase().replace(/^\[|\]$/g, "");

  // Handle IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
  if (trimmed.startsWith("::ffff:")) {
    const tail = trimmed.slice(7);
    if (net.isIPv4(tail)) {
      return isPrivateOrReservedIp(tail);
    }
    const hexParts = tail.split(":");
    if (hexParts.length === 2) {
      const hi = parseInt(hexParts[0], 16);
      const lo = parseInt(hexParts[1], 16);
      if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
        const mappedV4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
        return isPrivateOrReservedIp(mappedV4);
      }
    }
  }

  if (net.isIPv4(trimmed)) {
    const ipInt = ipv4ToInt(trimmed);
    if (ipInt === null) return true;
    const blockedCidrs = [
      ["0.0.0.0", 8],
      ["10.0.0.0", 8],
      ["100.64.0.0", 10],
      ["127.0.0.0", 8],
      ["169.254.0.0", 16],
      ["172.16.0.0", 12],
      ["192.0.0.0", 24],
      ["192.0.2.0", 24],
      ["192.168.0.0", 16],
      ["198.18.0.0", 15],
      ["198.51.100.0", 24],
      ["203.0.113.0", 24],
      ["224.0.0.0", 4],
      ["240.0.0.0", 4],
    ];
    return blockedCidrs.some(([base, bits]) => inIpv4Cidr(ipInt, base, bits));
  }

  if (net.isIPv6(trimmed)) {
    if (trimmed === "::" || trimmed === "::1") return true;
    if (trimmed.startsWith("fc") || trimmed.startsWith("fd")) return true; // fc00::/7 ULA
    if (trimmed.startsWith("fe8") || trimmed.startsWith("fe9") || trimmed.startsWith("fea") || trimmed.startsWith("feb")) {
      return true; // fe80::/10 link-local
    }
    if (trimmed.startsWith("ff")) return true; // ff00::/8 multicast
    if (trimmed.startsWith("64:ff9b:")) return true; // NAT64 (64:ff9b::/96 & 64:ff9b:1::/48)
    if (trimmed.startsWith("100::")) return true; // Discard-only (100::/64)
    if (trimmed.startsWith("2001:db8:") || trimmed.startsWith("2001:0db8:")) return true; // Documentation
    if (trimmed.startsWith("2001:2:")) return true; // Benchmarking
    if (trimmed.startsWith("2001::") || trimmed.startsWith("2001:0:") || trimmed.startsWith("2001:0000:")) return true; // Teredo (2001::/32)
    if (trimmed.startsWith("2002:")) return true; // 6to4 (2002::/16)
    return false;
  }

  return true;
}

export function isCrawlerExcludedPath(pathname) {
  if (!pathname || typeof pathname !== "string") return true;
  const normalized = pathname.split("?")[0].split("#")[0].toLowerCase();
  if (isPrivateRoute(normalized)) return true;
  return CRAWLER_PRIVATE_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

/**
 * Validate URL protocol, credentials, hostname allowlist, private path exclusions, and DNS resolution.
 */
export async function assertSafePublicUrl(
  rawUrl,
  {
    allowedHostnames = DEFAULT_ALLOWED_HOSTNAMES,
    lookupFn = (host) => dns.promises.lookup(host, { all: true }),
    allowHttp = false,
    checkPrivatePath = true,
  } = {}
) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid URL: ${rawUrl}`);
  }

  if (parsed.username || parsed.password) {
    throw new Error("URLs with embedded credentials are blocked.");
  }

  const allowedProtocols = allowHttp ? ["https:", "http:"] : ["https:"];
  if (!allowedProtocols.includes(parsed.protocol)) {
    throw new Error(`Blocked URL protocol: ${parsed.protocol}`);
  }

  const hostname = parsed.hostname.toLowerCase();
  const normalizedAllowed = allowedHostnames.map((h) => h.toLowerCase());
  if (!normalizedAllowed.includes(hostname)) {
    throw new Error(`Hostname not in approved domain list: ${hostname}`);
  }

  if (checkPrivatePath && isCrawlerExcludedPath(parsed.pathname)) {
    throw new Error(`Private or excluded route blocked: ${parsed.pathname}`);
  }

  if (net.isIP(hostname) && isPrivateOrReservedIp(hostname)) {
    throw new Error(`Direct private IP blocked: ${hostname}`);
  }

  const records = await lookupFn(hostname);
  if (!Array.isArray(records) || records.length === 0) {
    throw new Error(`DNS resolution returned no addresses for ${hostname}`);
  }

  const normalizedRecords = [];
  for (const record of records) {
    const address = typeof record === "string" ? record : record?.address;
    const family = typeof record === "object" && record?.family ? record.family : net.isIPv6(address) ? 6 : 4;
    if (isPrivateOrReservedIp(address)) {
      throw new Error(`DNS resolved to private/reserved IP (${address}) for ${hostname}`);
    }
    normalizedRecords.push({ address, family });
  }

  return { url: parsed, resolvedRecords: normalizedRecords };
}

export async function readResponseTextWithLimit(response, maxBytes = DEFAULT_MAX_HTML_BYTES) {
  const contentLength = response.headers?.get?.("content-length");
  if (contentLength && Number(contentLength) > maxBytes) {
    throw new Error(`Response Content-Length (${contentLength}) exceeds limit of ${maxBytes} bytes.`);
  }

  if (response.body && typeof response.body.getReader === "function") {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let totalBytes = 0;
    let text = "";
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => {});
          throw new Error(`Response body exceeded streaming size limit of ${maxBytes} bytes.`);
        }
        text += decoder.decode(value, { stream: true });
      }
      text += decoder.decode();
      return text;
    } finally {
      reader.releaseLock?.();
    }
  }

  const text = await response.text();
  if (Buffer.byteLength(text, "utf8") > maxBytes) {
    throw new Error(`Response body exceeded size limit of ${maxBytes} bytes.`);
  }
  return text;
}

/**
 * Fetch a URL with manual redirect handling, SSRF/DNS re-validation, and validated IP pinning.
 */
export async function safeFetchWithRedirects(
  rawUrl,
  {
    allowedHostnames = DEFAULT_ALLOWED_HOSTNAMES,
    lookupFn = (host) => dns.promises.lookup(host, { all: true }),
    fetchImpl = fetch,
    allowHttp = false,
    checkPrivatePath = true,
    maxRedirects = 5,
    timeoutMs = 10000,
    method = "GET",
  } = {}
) {
  let currentUrl = rawUrl;
  const redirectChain = [];

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const { url: safeUrl, resolvedRecords } = await assertSafePublicUrl(currentUrl, {
      allowedHostnames,
      lookupFn,
      allowHttp,
      checkPrivatePath,
    });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let dispatcher = null;
    if (fetchImpl === fetch && resolvedRecords.length > 0) {
      dispatcher = new Agent({
        connect: {
          lookup: (_hostname, opts, cb) => {
            if (typeof opts === "function") {
              return opts(null, resolvedRecords[0].address, resolvedRecords[0].family);
            }
            if (opts && opts.all) {
              return cb(null, resolvedRecords);
            }
            return cb(null, resolvedRecords[0].address, resolvedRecords[0].family);
          },
        },
      });
    }

    let response;
    try {
      const fetchInit = {
        method,
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": "SORA-Native-SEO-Crawler/1.0 (+https://www.sorafertility.com)",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
      };
      if (dispatcher) {
        fetchInit.dispatcher = dispatcher;
      }
      response = await fetchImpl(safeUrl.toString(), fetchInit);
    } finally {
      clearTimeout(timer);
      if (dispatcher) {
        await dispatcher.close().catch(() => {});
      }
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) {
        return { response, finalUrl: safeUrl.toString(), redirectChain };
      }
      const nextUrl = new URL(location, safeUrl).toString();
      redirectChain.push({ from: safeUrl.toString(), to: nextUrl, status: response.status });
      currentUrl = nextUrl;
      continue;
    }

    return { response, finalUrl: safeUrl.toString(), redirectChain };
  }

  throw new Error(`Too many redirects (>${maxRedirects}) for ${rawUrl}`);
}

/**
 * Parse Allow/Disallow directives from robots.txt, preferring SORA-Native-SEO-Crawler
 * rules if present and otherwise falling back to User-agent: *.
 */
export function parseRobotsTxt(robotsText, userAgent = "sora-native-seo-crawler") {
  if (!robotsText || typeof robotsText !== "string") return [];

  const specificRules = [];
  const wildcardRules = [];
  let activeAgents = [];
  let sawRuleInBlock = false;
  const targetAgent = userAgent.toLowerCase();

  for (const rawLine of robotsText.split(/\r?\n/)) {
    const line = rawLine.split("#")[0].trim();
    if (!line) {
      activeAgents = [];
      sawRuleInBlock = false;
      continue;
    }
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();

    if (key === "user-agent") {
      if (sawRuleInBlock) {
        activeAgents = [];
        sawRuleInBlock = false;
      }
      activeAgents.push(value.toLowerCase());
    } else if (key === "disallow" || key === "allow") {
      sawRuleInBlock = true;
      if (!value) continue;
      if (activeAgents.some((ua) => targetAgent.includes(ua) && ua !== "*")) {
        specificRules.push({ type: key, path: value });
      } else if (activeAgents.includes("*")) {
        wildcardRules.push({ type: key, path: value });
      }
    }
  }

  return specificRules.length > 0 ? specificRules : wildcardRules;
}

function robotsPatternMatches(pathname, pattern) {
  if (!pattern) return false;
  const endAnchored = pattern.endsWith("$");
  const core = endAnchored ? pattern.slice(0, -1) : pattern;
  const escaped = core
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*");
  const regex = new RegExp(`^${escaped}${endAnchored ? "$" : ""}`);
  return regex.test(pathname);
}

export function isAllowedByRobots(pathname, rules = []) {
  if (!Array.isArray(rules) || rules.length === 0) return true;
  let bestMatch = null;
  for (const rule of rules) {
    if (robotsPatternMatches(pathname, rule.path)) {
      if (
        !bestMatch ||
        rule.path.length > bestMatch.path.length ||
        (rule.path.length === bestMatch.path.length && rule.type === "allow")
      ) {
        bestMatch = rule;
      }
    }
  }
  if (!bestMatch) return true;
  return bestMatch.type === "allow";
}

export function extractSitemapUrls(xmlText) {
  if (!xmlText || typeof xmlText !== "string") return [];
  const urls = [];
  const regex = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;
  let match;
  while ((match = regex.exec(xmlText)) !== null) {
    urls.push(match[1].trim());
  }
  return urls;
}

function analyzePageHtml(url, html, status, redirectChain, xRobotsTag) {
  const $ = cheerio.load(html || "");

  const title = $("title").first().text().trim();
  const metaDescription = $('meta[name="description"]').attr("content")?.trim() || "";
  const canonical = $('link[rel="canonical"]').attr("href")?.trim() || "";
  const metaRobots = $('meta[name="robots"]').attr("content")?.trim() || "";

  const h1s = [];
  $("h1").each((_, el) => h1s.push($(el).text().trim()));

  const headings = [];
  $("h1, h2, h3, h4, h5, h6").each((_, el) => {
    headings.push({
      level: Number(el.tagName.slice(1)),
      text: $(el).text().trim(),
    });
  });

  const headingHierarchyIssues = [];
  for (let i = 1; i < headings.length; i++) {
    if (headings[i].level - headings[i - 1].level > 1) {
      headingHierarchyIssues.push(
        `Skipped heading level from H${headings[i - 1].level} to H${headings[i].level}`
      );
    }
  }

  const images = [];
  $("img").each((_, el) => {
    const src = $(el).attr("src")?.trim() || "";
    const alt = $(el).attr("alt");
    images.push({
      src,
      missingAlt: alt === undefined || alt.trim() === "",
    });
  });

  const internalLinks = [];
  const base = new URL(url);
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href")?.trim();
    if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
      return;
    }
    try {
      const resolved = new URL(href, base);
      if (resolved.hostname.toLowerCase() === base.hostname.toLowerCase()) {
        internalLinks.push(normalizeCrawlUrl(resolved.toString()));
      }
    } catch {
      // ignore malformed href
    }
  });

  const jsonLdScripts = [];
  const invalidJsonLd = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    const raw = $(el).html()?.trim();
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      jsonLdScripts.push(parsed);
    } catch {
      invalidJsonLd.push("Invalid JSON-LD block");
    }
  });

  // Extract visible main text for thin/duplicate content analysis
  $("script, style, noscript").remove();
  const bodyText = $("body").text().replace(/\s+/g, " ").trim();
  const wordCount = bodyText ? bodyText.split(" ").length : 0;
  const contentHash = crypto.createHash("sha256").update(bodyText.toLowerCase()).digest("hex");

  const combinedRobots = `${metaRobots} ${xRobotsTag || ""}`.toLowerCase();
  const isNoindex = combinedRobots.includes("noindex");
  const indexable = status === 200 && !isNoindex;

  const normalizedUrl = normalizeCrawlUrl(url);
  const normalizedPath = normalizePathname(base.pathname);
  let canonicalMismatch = false;
  if (canonical) {
    try {
      canonicalMismatch = normalizeCrawlUrl(canonical, normalizedUrl) !== normalizedUrl;
    } catch {
      canonicalMismatch = true;
    }
  }

  const thinExempt = isThinContentExemptPath(normalizedPath);
  const issues = [];
  const scoreBreakdown = [];
  const addDeduction = (reason, deduction) => {
    scoreBreakdown.push({ reason, deduction });
  };

  if (status >= 400 || status === 0) {
    issues.push(`HTTP ${status}`);
    addDeduction(`HTTP ${status}`, 50);
  }
  if (redirectChain.length > 0) issues.push(`Redirected (${redirectChain.length} hop)`);
  if (!title) {
    issues.push("Missing title");
    addDeduction("Missing title", 15);
  } else if (title.length > 65) {
    issues.push("Title exceeds 65 chars");
    addDeduction("Title exceeds 65 chars", 5);
  }
  if (!metaDescription) {
    issues.push("Missing meta description");
    addDeduction("Missing meta description", 10);
  }
  if (!canonical) {
    issues.push("Missing canonical tag");
    addDeduction("Missing canonical tag", 12);
  } else if (canonicalMismatch) {
    issues.push("Canonical URL mismatch");
    addDeduction("Canonical URL mismatch", 6);
  }
  if (h1s.length === 0) {
    issues.push("Missing H1");
    addDeduction("Missing H1", 12);
  } else if (h1s.length > 1) {
    issues.push(`Multiple H1 tags (${h1s.length})`);
    addDeduction(`Multiple H1 tags (${h1s.length})`, 6);
  }
  if (headingHierarchyIssues.length > 0) {
    issues.push("Skipped heading hierarchy");
    addDeduction("Skipped heading hierarchy", 5);
  }
  if (images.some((img) => img.missingAlt)) {
    const missingCount = images.filter((img) => img.missingAlt).length;
    issues.push(`${missingCount} image(s) missing alt text`);
    addDeduction(`${missingCount} image(s) missing alt text`, 5);
  }
  if (wordCount < 300 && status === 200 && !thinExempt) {
    issues.push(`Thin content (${wordCount} words)`);
    addDeduction(`Thin content (${wordCount} words)`, 8);
  }
  if (invalidJsonLd.length > 0) {
    issues.push("Invalid JSON-LD structured data");
    addDeduction("Invalid JSON-LD structured data", 10);
  }

  const totalDeductions = scoreBreakdown.reduce((sum, item) => sum + item.deduction, 0);
  const seoScore = Math.max(0, 100 - totalDeductions);

  return {
    url: normalizedUrl,
    pathname: normalizedPath,
    status,
    redirectCount: redirectChain.length,
    redirectChain,
    title,
    metaDescription,
    canonical,
    canonicalMismatch,
    metaRobots,
    xRobotsTag: xRobotsTag || "",
    indexable,
    h1Count: h1s.length,
    h1Text: h1s[0] || "",
    headingHierarchyIssues,
    wordCount,
    thinContentExempt: thinExempt,
    contentHash,
    missingAltCount: images.filter((i) => i.missingAlt).length,
    imageCount: images.length,
    imageSrcs: images.map((i) => i.src).filter(Boolean),
    internalLinks: Array.from(new Set(internalLinks)),
    jsonLdCount: jsonLdScripts.length,
    invalidJsonLdCount: invalidJsonLd.length,
    seoScore,
    scoreBreakdown,
    issues,
  };
}

/**
 * Run a rate-limited native technical SEO crawl starting from sitemap.xml.
 */
export async function runTechnicalCrawl({
  baseUrl = "https://www.sorafertility.com",
  allowedHostnames = DEFAULT_ALLOWED_HOSTNAMES,
  maxPages = DEFAULT_CRAWL_MAX_PAGES,
  delayMs = 350,
  checkImages = false,
  lookupFn = (host) => dns.promises.lookup(host, { all: true }),
  fetchImpl = fetch,
  allowHttp = false,
} = {}) {
  const safeCap = Math.min(Math.max(1, Number(maxPages) || DEFAULT_CRAWL_MAX_PAGES), HARD_CRAWL_MAX_PAGES);
  const safeDelay = Math.max(0, Number(delayMs) ?? 350);
  const { url: originUrl } = await assertSafePublicUrl(baseUrl, {
    allowedHostnames,
    lookupFn,
    allowHttp,
    checkPrivatePath: false,
  });
  const origin = originUrl.origin;

  // 1. Fetch robots.txt
  let robotsRules = [];
  let robotsFound = false;
  try {
    const robotsRes = await safeFetchWithRedirects(`${origin}/robots.txt`, {
      allowedHostnames,
      lookupFn,
      fetchImpl,
      allowHttp,
      checkPrivatePath: false,
    });
    if (robotsRes.response.ok) {
      robotsFound = true;
      robotsRules = parseRobotsTxt(await readResponseTextWithLimit(robotsRes.response, 512 * 1024));
    }
  } catch {
    robotsFound = false;
  }

  // 2. Fetch sitemap.xml
  let sitemapUrls = [];
  let sitemapFound = false;
  try {
    const sitemapRes = await safeFetchWithRedirects(`${origin}/sitemap.xml`, {
      allowedHostnames,
      lookupFn,
      fetchImpl,
      allowHttp,
      checkPrivatePath: false,
    });
    if (sitemapRes.response.ok) {
      sitemapFound = true;
      sitemapUrls = Array.from(
        new Set(
          extractSitemapUrls(
            await readResponseTextWithLimit(sitemapRes.response, DEFAULT_MAX_SITEMAP_BYTES)
          )
            .map((u) => {
              try {
                const p = new URL(u);
                if (isCrawlerExcludedPath(p.pathname) || !allowedHostnames.includes(p.hostname.toLowerCase())) {
                  return null;
                }
                return normalizeCrawlUrl(u);
              } catch {
                return null;
              }
            })
            .filter(Boolean)
        )
      );
    }
  } catch {
    sitemapFound = false;
  }

  const sitemapSet = new Set(sitemapUrls.map((u) => normalizePathname(new URL(u).pathname)));
  const queue = sitemapUrls.length > 0 ? [...sitemapUrls] : [normalizeCrawlUrl(`${origin}/`)];
  const queuedSet = new Set(queue);
  const visited = new Set();
  const pages = [];
  const inlinkCounts = new Map();
  const brokenInternalLinks = [];

  while (queue.length > 0 && pages.length < safeCap) {
    const rawTargetUrl = queue.shift();
    let targetUrl;
    try {
      targetUrl = normalizeCrawlUrl(rawTargetUrl);
    } catch {
      continue;
    }
    if (visited.has(targetUrl)) continue;
    visited.add(targetUrl);

    let parsedTarget;
    try {
      parsedTarget = new URL(targetUrl);
    } catch {
      continue;
    }

    if (isCrawlerExcludedPath(parsedTarget.pathname)) {
      continue;
    }
    if (!isAllowedByRobots(parsedTarget.pathname, robotsRules)) {
      continue;
    }

    if (pages.length > 0 && safeDelay > 0) {
      await new Promise((resolve) => setTimeout(resolve, safeDelay));
    }

    try {
      const { response, finalUrl, redirectChain } = await safeFetchWithRedirects(targetUrl, {
        allowedHostnames,
        lookupFn,
        fetchImpl,
        allowHttp,
      });

      const normalizedFinalUrl = normalizeCrawlUrl(finalUrl);
      if (normalizedFinalUrl !== targetUrl && visited.has(normalizedFinalUrl)) {
        continue;
      }
      visited.add(normalizedFinalUrl);

      const contentType = response.headers.get("content-type") || "";
      const xRobotsTag = response.headers.get("x-robots-tag") || "";
      const isNonHtmlAsset =
        /\.(xml|json|pdf|txt|svg|png|jpe?g|webp)$/i.test(parsedTarget.pathname) ||
        (contentType && !contentType.includes("text/html") && !contentType.includes("application/xhtml+xml"));

      if (isNonHtmlAsset) {
        continue;
      }

      const html = await readResponseTextWithLimit(response, DEFAULT_MAX_HTML_BYTES);

      const pageReport = analyzePageHtml(normalizedFinalUrl, html, response.status, redirectChain, xRobotsTag);
      pageReport.inSitemap = sitemapSet.has(pageReport.pathname);

      if (response.status >= 400) {
        brokenInternalLinks.push({ url: targetUrl, status: response.status });
      }

      // Optional bounded image status check
      if (checkImages && pageReport.imageSrcs.length > 0) {
        const brokenImages = [];
        for (const imgSrc of pageReport.imageSrcs.slice(0, 5)) {
          try {
            const absImg = new URL(imgSrc, finalUrl).toString();
            const imgRes = await safeFetchWithRedirects(absImg, {
              allowedHostnames,
              lookupFn,
              fetchImpl,
              allowHttp,
              method: "HEAD",
              checkPrivatePath: false,
            });
            if (imgRes.response.status >= 400) {
              brokenImages.push({ src: absImg, status: imgRes.response.status });
            }
          } catch {
            // external or blocked image host skipped
          }
        }
        if (brokenImages.length > 0) {
          pageReport.brokenImages = brokenImages;
          pageReport.issues.push(`${brokenImages.length} broken image(s)`);
        }
      }

      for (const rawLink of pageReport.internalLinks) {
        try {
          const link = normalizeCrawlUrl(rawLink);
          const linkUrl = new URL(link);
          const linkPath = normalizePathname(linkUrl.pathname);
          if (isCrawlerExcludedPath(linkPath)) continue;
          if (!isAllowedByRobots(linkPath, robotsRules)) continue;
          if (linkPath !== pageReport.pathname) {
            inlinkCounts.set(linkPath, (inlinkCounts.get(linkPath) || 0) + 1);
          }
          if (!visited.has(link) && !queuedSet.has(link) && queue.length + visited.size < safeCap * 2) {
            queuedSet.add(link);
            queue.push(link);
          }
        } catch {
          // ignore
        }
      }

      pages.push(pageReport);
    } catch (error) {
      pages.push({
        url: targetUrl,
        pathname: normalizePathname(parsedTarget.pathname),
        status: 0,
        indexable: false,
        inSitemap: sitemapSet.has(normalizePathname(parsedTarget.pathname)),
        seoScore: 0,
        scoreBreakdown: [{ reason: `Crawl error: ${error.message}`, deduction: 100 }],
        issues: [`Crawl error: ${error.message}`],
        internalLinks: [],
      });
    }
  }

  // Site-wide duplicate title, duplicate description, duplicate content, and orphan detection
  const titleCounts = new Map();
  const descCounts = new Map();
  const hashCounts = new Map();

  for (const p of pages) {
    if (p.title) titleCounts.set(p.title, (titleCounts.get(p.title) || 0) + 1);
    if (p.metaDescription) descCounts.set(p.metaDescription, (descCounts.get(p.metaDescription) || 0) + 1);
    if (p.contentHash && p.status === 200) {
      hashCounts.set(p.contentHash, (hashCounts.get(p.contentHash) || 0) + 1);
    }
  }

  for (const p of pages) {
    p.inlinks = inlinkCounts.get(p.pathname) || 0;
    p.scoreBreakdown = Array.isArray(p.scoreBreakdown) ? p.scoreBreakdown : [];

    if (p.title && titleCounts.get(p.title) > 1) {
      p.issues.push("Duplicate title");
      p.scoreBreakdown.push({ reason: "Duplicate title", deduction: 8 });
    }
    if (p.metaDescription && descCounts.get(p.metaDescription) > 1) {
      p.issues.push("Duplicate meta description");
      p.scoreBreakdown.push({ reason: "Duplicate meta description", deduction: 5 });
    }
    if (p.contentHash && p.status === 200 && hashCounts.get(p.contentHash) > 1) {
      p.issues.push("Duplicate content indicator");
      p.scoreBreakdown.push({ reason: "Duplicate content indicator", deduction: 10 });
    }
    if (p.inSitemap && p.inlinks === 0 && p.pathname !== "/") {
      p.isOrphan = true;
      p.issues.push("Orphan page (no discovered internal inlinks)");
      p.scoreBreakdown.push({ reason: "Orphan page (no internal inlinks)", deduction: 6 });
    } else {
      p.isOrphan = false;
    }

    const totalDeductions = p.scoreBreakdown.reduce((sum, item) => sum + item.deduction, 0);
    p.seoScore = Math.max(0, 100 - totalDeductions);
  }

  const remainingQueueCount = queue.filter((u) => {
    try {
      return !visited.has(normalizeCrawlUrl(u));
    } catch {
      return false;
    }
  }).length;
  const reachedLimit = remainingQueueCount > 0 && pages.length >= safeCap;
  const averageSeoScore = pages.length
    ? Math.round(pages.reduce((sum, p) => sum + (p.seoScore ?? 0), 0) / pages.length)
    : 0;

  const summary = {
    pagesCrawled: pages.length,
    indexablePages: pages.filter((p) => p.indexable).length,
    maxPagesLimit: safeCap,
    reachedLimit,
    crawlStatus: reachedLimit ? "stopped_at_limit" : "completed",
    remainingQueueCount,
    averageSeoScore,
    sitemapFound,
    sitemapUrlCount: sitemapUrls.length,
    robotsFound,
    brokenLinksCount: brokenInternalLinks.length,
    duplicateTitlesCount: pages.filter((p) => p.issues.includes("Duplicate title")).length,
    missingDescriptionsCount: pages.filter((p) => p.issues.includes("Missing meta description")).length,
    duplicateDescriptionsCount: pages.filter((p) => p.issues.includes("Duplicate meta description")).length,
    duplicateContentCount: pages.filter((p) => p.issues.includes("Duplicate content indicator")).length,
    missingCanonicalsCount: pages.filter((p) => p.issues.includes("Missing canonical tag")).length,
    canonicalMismatchCount: pages.filter((p) => p.canonicalMismatch).length,
    missingH1Count: pages.filter((p) => p.issues.includes("Missing H1")).length,
    missingAltPagesCount: pages.filter((p) => (p.missingAltCount || 0) > 0).length,
    orphanPagesCount: pages.filter((p) => p.isOrphan).length,
    thinContentPagesCount: pages.filter((p) => p.issues.some((i) => i.startsWith("Thin content"))).length,
    invalidJsonLdPagesCount: pages.filter((p) => (p.invalidJsonLdCount || 0) > 0).length,
  };

  return {
    targetDomain: origin,
    crawledAt: new Date().toISOString(),
    scoreMethodology: "Transparent technical heuristic (starts at 100; deducts for HTTP errors [-50], missing/long title [-15/-5], duplicate title [-8], missing/duplicate description [-10/-5], missing/mismatched canonical [-12/-6], missing/multiple H1 [-12/-6], skipped headings [-5], missing alt [-5], thin non-utility content [-8], duplicate content [-10], orphan pages [-6], invalid JSON-LD [-10]). Not a Google ranking factor.",
    summary,
    brokenInternalLinks,
    pages,
  };
}
