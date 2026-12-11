/**
 * Official Google Analytics Data API (GA4) client (v1beta).
 *
 * Documentation: https://developers.google.com/analytics/devguides/reporting/data/v1
 *
 * Medical Privacy Guardrails:
 * - Queries aggregate organic traffic, landing pages, engagement, device, and country only.
 * - Never queries or passes assessment answers, health details, or personal health information (PHI).
 */

import {
  getGoogleAccessToken,
  getGoogleConnectionStatusAsync,
  sanitizeGoogleError,
} from "./google-auth.js";
import { resolveDateRange } from "./gsc-client.js";

const GA4_DATA_API_BASE = "https://analyticsdata.googleapis.com/v1beta";

const FORBIDDEN_PHI_TERMS = [
  "assessment_answers",
  "health_details",
  "medical_history",
  "diagnosis",
  "symptom",
  "amh",
  "fertility_score",
  "pcos_result",
  "email",
  "phone",
];

function collectFilterStrings(node, out = []) {
  if (node === null || node === undefined) return out;
  if (typeof node === "string") {
    out.push(node);
    return out;
  }
  if (Array.isArray(node)) {
    for (const item of node) collectFilterStrings(item, out);
    return out;
  }
  if (typeof node === "object") {
    for (const val of Object.values(node)) collectFilterStrings(val, out);
  }
  return out;
}

export function assertNonPhiGa4Request(
  dimensions = [],
  metrics = [],
  dimensionFilter = null,
  metricFilter = null
) {
  const filterStrings = [
    ...collectFilterStrings(dimensionFilter),
    ...collectFilterStrings(metricFilter),
  ];
  const combined = [...dimensions, ...metrics, ...filterStrings].map((s) => String(s).toLowerCase());
  for (const item of combined) {
    if (FORBIDDEN_PHI_TERMS.some((term) => item.includes(term))) {
      throw new Error(`GA4 privacy guardrail blocked sensitive field: ${item}`);
    }
  }
}

async function runGa4Report({
  propertyId,
  startDate,
  endDate,
  dimensions = [],
  metrics = [],
  dimensionFilter,
  metricFilter,
  limit = 25,
  env = process.env,
  fetchImpl = fetch,
  supabase = null,
}) {
  assertNonPhiGa4Request(dimensions, metrics, dimensionFilter, metricFilter);
  const { accessToken } = await getGoogleAccessToken({ env, fetchImpl, supabase });

  const cleanProperty = String(propertyId).replace(/^properties\//, "");
  const body = {
    dateRanges: [{ startDate, endDate }],
    dimensions: dimensions.map((name) => ({ name })),
    metrics: metrics.map((name) => ({ name })),
    limit,
  };
  if (dimensionFilter) {
    body.dimensionFilter = dimensionFilter;
  }
  if (metricFilter) {
    body.metricFilter = metricFilter;
  }

  const res = await fetchImpl(`${GA4_DATA_API_BASE}/properties/${encodeURIComponent(cleanProperty)}:runReport`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `GA4 Data API error (${res.status})`);
  }
  return data;
}

function mapReportRows(report, dimensionNames, metricNames) {
  return (report.rows || []).map((row) => {
    const out = {};
    dimensionNames.forEach((dim, i) => {
      out[dim] = row.dimensionValues?.[i]?.value || "";
    });
    metricNames.forEach((met, i) => {
      const raw = row.metricValues?.[i]?.value;
      out[met] = raw !== undefined ? Number(raw) : 0;
    });
    return out;
  });
}

/**
 * Fetch organic GA4 reporting data. Returns honest disconnected state if unconfigured.
 */
export async function getGa4DashboardData({
  propertyId,
  days = 28,
  startDate,
  endDate,
  env = process.env,
  fetchImpl = fetch,
  supabase = null,
  globalSettings = null,
} = {}) {
  const conn = await getGoogleConnectionStatusAsync({ env, supabase, globalSettings });
  const resolvedPropertyId = propertyId || conn.ga4PropertyId || env.GA4_PROPERTY_ID || "";

  if (!conn.connected || !resolvedPropertyId) {
    return {
      connected: false,
      status: conn.credentialState || "disconnected",
      reason: !conn.connected
        ? conn.credentialLastError || "Google OAuth 2.0 or Service Account credentials are not configured."
        : "GA4_PROPERTY_ID is not configured.",
      missingEnvVars: conn.missingEnvVars,
      data: null,
    };
  }

  const range = resolveDateRange({ days, startDate, endDate });
  const organicFilter = {
    filter: {
      fieldName: "sessionDefaultChannelGroup",
      stringFilter: { matchType: "EXACT", value: "Organic Search" },
    },
  };

  try {
    const [summaryRes, landingRes, sourceRes, deviceRes, countryRes] = await Promise.all([
      runGa4Report({
        propertyId: resolvedPropertyId,
        startDate: range.startDate,
        endDate: range.endDate,
        dimensions: [],
        metrics: ["sessions", "totalUsers", "engagementRate", "averageSessionDuration", "keyEvents"],
        dimensionFilter: organicFilter,
        limit: 1,
        env,
        fetchImpl,
        supabase,
      }),
      runGa4Report({
        propertyId: resolvedPropertyId,
        startDate: range.startDate,
        endDate: range.endDate,
        dimensions: ["landingPagePlusQueryString"],
        metrics: ["sessions", "totalUsers", "engagementRate", "keyEvents"],
        dimensionFilter: organicFilter,
        limit: 25,
        env,
        fetchImpl,
        supabase,
      }),
      runGa4Report({
        propertyId: resolvedPropertyId,
        startDate: range.startDate,
        endDate: range.endDate,
        dimensions: ["sessionSourceMedium"],
        metrics: ["sessions", "totalUsers", "engagementRate"],
        limit: 20,
        env,
        fetchImpl,
        supabase,
      }),
      runGa4Report({
        propertyId: resolvedPropertyId,
        startDate: range.startDate,
        endDate: range.endDate,
        dimensions: ["deviceCategory"],
        metrics: ["sessions", "totalUsers", "engagementRate"],
        dimensionFilter: organicFilter,
        limit: 10,
        env,
        fetchImpl,
        supabase,
      }),
      runGa4Report({
        propertyId: resolvedPropertyId,
        startDate: range.startDate,
        endDate: range.endDate,
        dimensions: ["country"],
        metrics: ["sessions", "totalUsers"],
        dimensionFilter: organicFilter,
        limit: 15,
        env,
        fetchImpl,
        supabase,
      }),
    ]);

    const summaryRow = mapReportRows(
      summaryRes,
      [],
      ["sessions", "totalUsers", "engagementRate", "averageSessionDuration", "keyEvents"]
    )[0] || {
      sessions: 0,
      totalUsers: 0,
      engagementRate: 0,
      averageSessionDuration: 0,
      keyEvents: 0,
    };

    return {
      connected: true,
      status: "connected",
      propertyId: resolvedPropertyId,
      range,
      source: "Google Analytics Data API (GA4)",
      data: {
        summary: summaryRow,
        landingPages: mapReportRows(
          landingRes,
          ["landingPage"],
          ["sessions", "totalUsers", "engagementRate", "keyEvents"]
        ),
        trafficSources: mapReportRows(
          sourceRes,
          ["sourceMedium"],
          ["sessions", "totalUsers", "engagementRate"]
        ),
        devices: mapReportRows(
          deviceRes,
          ["deviceCategory"],
          ["sessions", "totalUsers", "engagementRate"]
        ),
        countries: mapReportRows(countryRes, ["country"], ["sessions", "totalUsers"]),
      },
    };
  } catch (error) {
    return {
      connected: false,
      status: "error",
      propertyId: resolvedPropertyId,
      range,
      reason: sanitizeGoogleError(error),
      data: null,
    };
  }
}
