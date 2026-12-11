/**
 * Free Native Keyword Intelligence Engine (₹0 subscription cost).
 *
 * Sources:
 * - Google Search Console actual query data (when connected)
 * - Google Autocomplete public suggestions (rate-limited, subject to terms)
 * - Google Trends public daily RSS feed (India / IN)
 * - Existing SORA content & manual entries
 *
 * Never invents search volume, CPC, keyword difficulty, or ranking positions.
 * Clearly marks inferred intent and topic clusters.
 */

const SORA_TOPIC_MAP = [
  {
    cluster: "Egg Freezing & Preservation",
    targetUrl: "/tools/egg-freezing-planner",
    patterns: [/egg\s*freez/i, /oocyte/i, /cryopreserv/i, /amh/i, /freeze\s*eggs/i],
  },
  {
    cluster: "Ovulation & Fertile Window",
    targetUrl: "/tools/ovulation-calculator",
    patterns: [/ovulat/i, /fertile\s*window/i, /luteal/i, /lh\s*surge/i, /conceive/i],
  },
  {
    cluster: "Menstrual Cycle & Period Tracking",
    targetUrl: "/tools/period-calculator",
    patterns: [/period/i, /menstrual/i, /cycle\s*length/i, /irregular\s*cycle/i, /late\s*period/i],
  },
  {
    cluster: "Pregnancy & Due Date",
    targetUrl: "/tools/due-date-calculator",
    patterns: [/due\s*date/i, /edd/i, /trimester/i, /gestational/i, /conception\s*date/i],
  },
  {
    cluster: "PCOS & Hormonal Health",
    targetUrl: "/pcos-assessment",
    patterns: [/pcos/i, /pcod/i, /polycystic/i, /insulin\s*resistan/i, /androgen/i],
  },
  {
    cluster: "BMI & Preconception Health",
    targetUrl: "/tools/bmi-calculator",
    patterns: [/bmi/i, /body\s*mass/i, /weight.*fertil/i],
  },
  {
    cluster: "Fertility Readiness & Assessment",
    targetUrl: "/fertility-assessment",
    patterns: [/fertility\s*assess/i, /fertility\s*test/i, /ivf/i, /iui/i, /fertility\s*clinic/i, /infertility/i],
  },
];

export function normalizeKeywordValue(raw) {
  return String(raw || "")
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Case- and whitespace-insensitive keyword upsert compatible with the
 * expression-based unique index `idx_seo_keyword_projects_keyword_norm (LOWER(TRIM(keyword)))`.
 */
export async function upsertKeywordRecord(supabase, payload) {
  const normalized = normalizeKeywordValue(payload?.keyword);
  if (!normalized) {
    return { data: null, error: new Error("Keyword is required.") };
  }

  const normalizedLower = normalized.toLowerCase();
  const nextPayload = {
    ...payload,
    keyword: normalized,
  };

  const findExisting = async () => {
    const { data, error } = await supabase
      .from("seo_keyword_projects")
      .select("id, keyword")
      .ilike("keyword", normalized)
      .limit(10);
    if (error) return { match: null, error };
    const match = (data || []).find(
      (row) => normalizeKeywordValue(row.keyword).toLowerCase() === normalizedLower
    );
    return { match: match || null, error: null };
  };

  const { match: existing, error: lookupError } = await findExisting();
  if (lookupError) {
    return { data: null, error: lookupError };
  }

  if (existing) {
    const { data, error } = await supabase
      .from("seo_keyword_projects")
      .update(nextPayload)
      .eq("id", existing.id)
      .select()
      .single();
    return { data, error };
  }

  const inserted = await supabase
    .from("seo_keyword_projects")
    .insert(nextPayload)
    .select()
    .single();

  // Handle concurrent insert racing against LOWER(TRIM(keyword)) unique index
  if (inserted.error && inserted.error.code === "23505") {
    const { match: raced, error: retryLookupError } = await findExisting();
    if (retryLookupError || !raced) {
      return { data: null, error: retryLookupError || inserted.error };
    }
    const { data, error } = await supabase
      .from("seo_keyword_projects")
      .update(nextPayload)
      .eq("id", raced.id)
      .select()
      .single();
    return { data, error };
  }

  return inserted;
}

export function classifySearchIntent(keyword) {
  const q = String(keyword || "").trim().toLowerCase();
  if (!q) return "informational";

  if (/\b(sora|sorafertility)\b/i.test(q)) {
    return "navigational";
  }
  if (/\b(book|appointment|consult|consultation|buy|price|cost|package|membership|near me|clinic)\b/i.test(q)) {
    return "transactional";
  }
  if (/\b(best|top|compare|vs|review|calculator|planner|assessment|tool|test)\b/i.test(q)) {
    return "commercial";
  }
  return "informational";
}

export function inferTopicClusterAndTarget(keyword) {
  const q = String(keyword || "").trim();
  for (const entry of SORA_TOPIC_MAP) {
    if (entry.patterns.some((re) => re.test(q))) {
      return { topicCluster: entry.cluster, targetUrl: entry.targetUrl };
    }
  }
  return { topicCluster: "General Fertility Education", targetUrl: "/blog" };
}

export function inferPriority({ impressions = 0, ctr = 0, position = 0, intent = "informational" } = {}) {
  if (impressions >= 100 && ctr < 0.03) return "high";
  if (position >= 5 && position <= 20 && impressions >= 30) return "high";
  if (intent === "commercial" || intent === "transactional") return "medium";
  return "low";
}

export function buildKeywordSuggestionsFromSeed(seed, rawSuggestions = []) {
  const cleaned = Array.from(
    new Set(
      rawSuggestions
        .map((s) => String(s || "").trim())
        .filter((s) => s.length > 1 && s.length <= 160)
    )
  );

  const questions = cleaned.filter((s) =>
    /^(what|how|when|why|who|which|can|does|is|are|should)\b/i.test(s)
  );

  return cleaned.map((kw) => {
    const intent = classifySearchIntent(kw);
    const { topicCluster, targetUrl } = inferTopicClusterAndTarget(kw);
    return {
      keyword: kw,
      source: "autocomplete",
      search_intent: intent,
      intent_inferred: true,
      topic_cluster: topicCluster,
      target_url: targetUrl,
      related_questions: kw === seed ? questions.slice(0, 6) : [],
      priority: inferPriority({ intent }),
    };
  });
}

/**
 * Fetch free Google Autocomplete suggestions (subject to rate limits & Google terms).
 */
export async function fetchGoogleAutocompleteSuggestions(
  query,
  { country = "in", language = "en", fetchImpl = fetch, timeoutMs = 6000 } = {}
) {
  const q = String(query || "").trim();
  if (!q) return { ok: false, suggestions: [], reason: "Query is required." };

  const url = `https://suggestqueries.google.com/complete/search?client=firefox&gl=${encodeURIComponent(country)}&hl=${encodeURIComponent(language)}&q=${encodeURIComponent(q)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchImpl(url, {
      signal: controller.signal,
      headers: { "User-Agent": "SORA-SEO-Keyword-Discovery/1.0" },
    });
    if (!res.ok) {
      return { ok: false, suggestions: [], reason: `Autocomplete returned HTTP ${res.status}` };
    }
    const payload = await res.json();
    const list = Array.isArray(payload?.[1]) ? payload[1] : [];
    return {
      ok: true,
      query: q,
      country,
      suggestions: buildKeywordSuggestionsFromSeed(q, list),
      note: "Inferred search intent only; no paid search volume or keyword difficulty data.",
    };
  } catch (error) {
    return {
      ok: false,
      suggestions: [],
      reason: error instanceof Error ? error.message : "Autocomplete request failed.",
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetch public Google Trends daily RSS for India and filter relevant health/fertility topics if any.
 */
export async function fetchGoogleTrendsRss({ geo = "IN", fetchImpl = fetch, timeoutMs = 6000 } = {}) {
  const url = `https://trends.google.com/trending/rss?geo=${encodeURIComponent(geo)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchImpl(url, {
      signal: controller.signal,
      headers: { "User-Agent": "SORA-SEO-Trends-Reader/1.0" },
    });
    if (!res.ok) {
      return { ok: false, items: [], reason: `Google Trends RSS returned HTTP ${res.status}` };
    }
    const xml = await res.text();
    const titles = [];
    const regex = /<item>[\s\S]*?<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/gi;
    let match;
    while ((match = regex.exec(xml)) !== null) {
      const title = match[1].trim();
      if (title) titles.push(title);
    }
    const healthRelevant = titles.filter((t) =>
      /\b(fertility|pcos|pcod|ovulation|pregnancy|period|egg freezing|ivf|women|health|bmi|hormone)\b/i.test(t)
    );
    return {
      ok: true,
      geo,
      totalTrendsCount: titles.length,
      items: healthRelevant.slice(0, 20).map((t) => ({
        keyword: t,
        source: "trends",
        search_intent: classifySearchIntent(t),
        ...inferTopicClusterAndTarget(t),
      })),
    };
  } catch (error) {
    return {
      ok: false,
      items: [],
      reason: error instanceof Error ? error.message : "Google Trends RSS unavailable.",
    };
  } finally {
    clearTimeout(timer);
  }
}
