/**
 * Native SORA Answer Engine Optimisation (AEO) Analyzer.
 *
 * Privacy & Safety Guarantees:
 * - Runs 100% locally on public page HTML using Cheerio.
 * - Zero external AI APIs, zero third-party submissions, zero patient/health data sent externally.
 * - Never claims that heuristic scores predict AI search citations.
 */

import * as cheerio from "cheerio";

export const INITIAL_AEO_TARGET_ROUTES = [
  "/fertility-assessment",
  "/pcos-assessment",
  "/tools/period-calculator",
  "/tools/ovulation-calculator",
  "/tools/due-date-calculator",
  "/tools/egg-freezing-planner",
  "/tools/bmi-calculator",
];

const AUTHORITATIVE_MEDICAL_SOURCES = [
  "who",
  "world health organization",
  "acog",
  "asrm",
  "eshre",
  "nhs",
  "icmr",
  "nice",
  "cdc",
  "pubmed",
  "nih",
  "rcog",
];

const MEDICAL_LIMITATION_PATTERNS = [
  /not\s+(a\s+)?medical\s+advice/i,
  /educational\s+(purpose|purposes|tool|summary|information)/i,
  /does\s+not\s+(diagnose|replace|substitute)/i,
  /consult\s+(a|your)\s+(doctor|physician|clinician|specialist|healthcare)/i,
  /informational\s+purposes?\s+only/i,
];

/**
 * Analyze a public HTML document for AEO readiness heuristics.
 */
export function analyzePageAeo({ url = "", html = "" } = {}) {
  const $ = cheerio.load(html || "");

  const h1Text = $("h1").first().text().trim();
  const headings = [];
  $("h2, h3").each((_, el) => {
    headings.push($(el).text().trim());
  });

  const questionHeadings = headings.filter(
    (h) => h.endsWith("?") || /^(what|how|when|why|who|which|can|does|is|are|should)\b/i.test(h)
  );

  // Extract JSON-LD types before stripping scripts
  const jsonLdTypes = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const parsed = JSON.parse($(el).html() || "{}");
      const items = Array.isArray(parsed) ? parsed : parsed["@graph"] ? parsed["@graph"] : [parsed];
      for (const item of items) {
        if (item?.["@type"]) {
          const types = Array.isArray(item["@type"]) ? item["@type"] : [item["@type"]];
          jsonLdTypes.push(...types);
        }
      }
    } catch {
      // ignore invalid json-ld here; flagged by technical crawler
    }
  });

  const internalLinks = [];
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href")?.trim() || "";
    if (href.startsWith("/") || href.includes("sorafertility.com")) {
      internalLinks.push(href);
    }
  });

  const listOrTableCount = $("ul, ol, table, dl").length;

  // Inspect early answer presence (first paragraphs)
  const firstParagraphs = [];
  $("p").each((idx, el) => {
    if (idx < 4) {
      const t = $(el).text().replace(/\s+/g, " ").trim();
      if (t.length >= 40) firstParagraphs.push(t);
    }
  });
  const earlyText = firstParagraphs.join(" ");
  const hasEarlyClearAnswer = firstParagraphs.some((p) => p.length >= 60 && p.length <= 450);

  $("script, style, noscript").remove();
  const fullText = $("body").text().replace(/\s+/g, " ").trim();
  const lowerText = fullText.toLowerCase();
  const wordCount = fullText ? fullText.split(" ").length : 0;

  const hasConciseDefinition =
    /\b(is a|refers to|measures|estimates|calculates|helps you understand)\b/i.test(earlyText || fullText.slice(0, 1200));

  const hasMedicalLimitations = MEDICAL_LIMITATION_PATTERNS.some((re) => re.test(fullText));
  const matchedAuthorities = AUTHORITATIVE_MEDICAL_SOURCES.filter((src) =>
    new RegExp(`\\b${src}\\b`, "i").test(lowerText)
  );
  const hasConsistentBrandEntity =
    lowerText.includes("sora") && (lowerText.includes("sora fertility") || lowerText.includes("sorafertility.com"));

  const checks = [
    {
      id: "early_answer",
      label: "Clear answer near the beginning",
      passed: hasEarlyClearAnswer && Boolean(h1Text),
      weight: 12,
      recommendation: "Add a concise 2–3 sentence summary directly beneath the H1 answering the user's core question.",
    },
    {
      id: "question_headings",
      label: "Question-based headings",
      passed: questionHeadings.length >= 2,
      weight: 10,
      recommendation: "Include at least 2–3 natural-language question headings (H2/H3) matching user queries.",
    },
    {
      id: "concise_definitions",
      label: "Concise definitions",
      passed: hasConciseDefinition,
      weight: 10,
      recommendation: "State clear, plain-language definitions of key fertility concepts early in the page.",
    },
    {
      id: "structured_explanations",
      label: "Structured explanations (lists/tables)",
      passed: listOrTableCount >= 2,
      weight: 10,
      recommendation: "Use bulleted steps, comparison tables, or definition lists to make explanations scannable.",
    },
    {
      id: "medical_limitations",
      label: "Medical limitations & educational disclaimer",
      passed: hasMedicalLimitations,
      weight: 12,
      recommendation: "Include a clear educational disclaimer noting the tool does not diagnose or replace clinical care.",
    },
    {
      id: "authoritative_references",
      label: "Authoritative medical references",
      passed: matchedAuthorities.length >= 1,
      weight: 12,
      recommendation: "Cite authoritative clinical guidance (e.g., WHO, ACOG, ASRM, ESHRE, NHS, ICMR).",
    },
    {
      id: "structured_data",
      label: "Valid JSON-LD structured data",
      passed: jsonLdTypes.length >= 1,
      weight: 12,
      recommendation: "Add valid WebPage / FAQPage / BreadcrumbList JSON-LD structured data.",
    },
    {
      id: "internal_linking",
      label: "Internal linking to SORA resources",
      passed: internalLinks.length >= 3,
      weight: 8,
      recommendation: "Link to at least 3 related SORA tools, assessments, or educational guides.",
    },
    {
      id: "content_completeness",
      label: "Content completeness",
      passed: wordCount >= 450,
      weight: 8,
      recommendation: "Expand educational depth (target 450+ words of clear, patient-safe explanation).",
    },
    {
      id: "entity_consistency",
      label: "Consistent SORA entity & brand info",
      passed: hasConsistentBrandEntity,
      weight: 6,
      recommendation: "Reference SORA Fertility consistently in copy and Organization/WebPage schema.",
    },
  ];

  const score = checks.reduce((sum, c) => sum + (c.passed ? c.weight : 0), 0);
  const recommendations = checks.filter((c) => !c.passed).map((c) => ({
    id: c.id,
    label: c.label,
    recommendation: c.recommendation,
  }));

  return {
    url,
    h1Text,
    wordCount,
    questionHeadingsCount: questionHeadings.length,
    jsonLdTypes: Array.from(new Set(jsonLdTypes)),
    matchedAuthorities,
    score,
    checks,
    recommendations,
    disclaimer: "AEO readiness score is an editorial heuristic and does not predict or guarantee AI search citations.",
  };
}
