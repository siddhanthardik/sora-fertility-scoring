/**
 * Native Public Competitor Intelligence Analyzer.
 *
 * Strictly analyzes publicly accessible pages using SORA's SSRF-protected crawler.
 * Never claims access to competitors' private Search Console, traffic, or backlink data.
 */

import net from "net";
import { runTechnicalCrawl } from "./crawler.js";

export function normalizeCompetitorDomain(rawInput) {
  const trimmed = String(rawInput || "").trim().toLowerCase();
  if (!trimmed) {
    throw new Error("Competitor domain is required.");
  }

  let hostname = trimmed;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    hostname = new URL(trimmed).hostname.toLowerCase();
  } else {
    hostname = trimmed.split("/")[0].split(":")[0].toLowerCase();
  }

  if (
    !hostname ||
    hostname === "localhost" ||
    net.isIP(hostname) !== 0 ||
    /\.(local|internal|localhost|arpa)$/i.test(hostname) ||
    !/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/.test(hostname)
  ) {
    throw new Error(`Invalid or blocked competitor domain: ${hostname || rawInput}`);
  }

  return hostname;
}

export async function analyzeCompetitorDomain(
  rawDomain,
  { maxPages = 10, delayMs = 350, lookupFn, fetchImpl } = {}
) {
  const domain = normalizeCompetitorDomain(rawDomain);
  const altHost = domain.startsWith("www.") ? domain.slice(4) : `www.${domain}`;
  const allowedHostnames = Array.from(new Set([domain, altHost]));

  const crawl = await runTechnicalCrawl({
    baseUrl: `https://${domain}`,
    allowedHostnames,
    maxPages: Math.min(Math.max(1, Number(maxPages) || 10), 20),
    delayMs,
    checkImages: false,
    lookupFn,
    fetchImpl,
  });

  const pages = crawl.pages || [];
  const titles = pages.map((p) => p.title).filter(Boolean);
  const h1s = pages.map((p) => p.h1Text).filter(Boolean);
  const avgWordCount = pages.length
    ? Math.round(pages.reduce((sum, p) => sum + (p.wordCount || 0), 0) / pages.length)
    : 0;
  const pagesWithSchema = pages.filter((p) => (p.jsonLdCount || 0) > 0).length;

  const resourcePages = pages
    .filter((p) =>
      /(\/blog|\/guide|\/tools|\/calculator|\/resource|\/learn|\/article|\/pcos|\/fertility)/i.test(p.pathname || "")
    )
    .map((p) => ({ url: p.url, title: p.title, wordCount: p.wordCount }));

  return {
    domain,
    crawledAt: crawl.crawledAt,
    pagesAnalyzed: pages.length,
    sitemapFound: crawl.summary.sitemapFound,
    sitemapUrlCount: crawl.summary.sitemapUrlCount,
    avgWordCount,
    pagesWithStructuredData: pagesWithSchema,
    sampleTitles: titles.slice(0, 12),
    sampleHeadings: h1s.slice(0, 12),
    resourcePages: resourcePages.slice(0, 15),
    disclaimer: "Public-page structural comparison only. Private traffic, rankings, and Search Console metrics are not accessible.",
  };
}
