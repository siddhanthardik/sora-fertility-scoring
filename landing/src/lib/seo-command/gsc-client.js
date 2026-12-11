/**
 * Official Google Search Console API client (REST v3 / searchconsole v1).
 *
 * Documentation: https://developers.google.com/webmaster-tools/v1/api_reference_index
 * Zero third-party paid SEO APIs. Never fabricates metrics.
 */

import {
  getGoogleAccessToken,
  getGoogleConnectionStatusAsync,
  sanitizeGoogleError,
} from "./google-auth.js";

const GSC_WEBMASTERS_BASE = "https://www.googleapis.com/webmasters/v3";

function formatDateYmd(date) {
  return date.toISOString().slice(0, 10);
}

export function resolveDateRange({ days = 28, startDate, endDate } = {}) {
  if (startDate && endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
      throw new Error("Invalid custom date range.");
    }
    const spanDays = Math.max(1, Math.round((end - start) / 86400000) + 1);
    const prevEnd = new Date(start.getTime() - 86400000);
    const prevStart = new Date(prevEnd.getTime() - (spanDays - 1) * 86400000);
    return {
      startDate: formatDateYmd(start),
      endDate: formatDateYmd(end),
      prevStartDate: formatDateYmd(prevStart),
      prevEndDate: formatDateYmd(prevEnd),
      days: spanDays,
    };
  }

  const safeDays = [7, 28, 90].includes(Number(days)) ? Number(days) : 28;
  // GSC data typically lags 2 days
  const end = new Date(Date.now() - 2 * 86400000);
  const start = new Date(end.getTime() - (safeDays - 1) * 86400000);
  const prevEnd = new Date(start.getTime() - 86400000);
  const prevStart = new Date(prevEnd.getTime() - (safeDays - 1) * 86400000);

  return {
    startDate: formatDateYmd(start),
    endDate: formatDateYmd(end),
    prevStartDate: formatDateYmd(prevStart),
    prevEndDate: formatDateYmd(prevEnd),
    days: safeDays,
  };
}

async function gscRequest(path, { method = "GET", body, env = process.env, fetchImpl = fetch, supabase = null } = {}) {
  const { accessToken } = await getGoogleAccessToken({ env, fetchImpl, supabase });
  const res = await fetchImpl(`${GSC_WEBMASTERS_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data?.error?.message || `Google Search Console API error (${res.status})`;
    throw new Error(message);
  }
  return data;
}

/**
 * List verified Search Console properties and detect www vs apex property presence.
 */
export async function listSearchConsoleSites({ env = process.env, fetchImpl = fetch, supabase = null, globalSettings = null } = {}) {
  const status = await getGoogleConnectionStatusAsync({ env, supabase, globalSettings });
  if (!status.gscConfigured) {
    return {
      connected: false,
      status: status.credentialState || "disconnected",
      reason: status.credentialLastError || "Google Search Console credentials are not configured.",
      missingEnvVars: status.missingEnvVars,
      sites: [],
    };
  }

  try {
    const data = await gscRequest("/sites", { env, fetchImpl, supabase });
    const sites = (data.siteEntry || []).map((entry) => ({
      siteUrl: entry.siteUrl,
      permissionLevel: entry.permissionLevel,
    }));

    const expectedWww = "https://www.sorafertility.com/";
    const apexUrl = "https://sorafertility.com/";
    const domainProp = "sc-domain:sorafertility.com";

    return {
      connected: true,
      status: "connected",
      sites,
      hasWwwProperty: sites.some((s) => s.siteUrl === expectedWww),
      hasApexProperty: sites.some((s) => s.siteUrl === apexUrl || s.siteUrl === domainProp),
      selectedProperty:
        globalSettings?.gsc_site_url ||
        env.GOOGLE_SEARCH_CONSOLE_SITE_URL ||
        sites.find((s) => s.siteUrl === expectedWww)?.siteUrl ||
        sites[0]?.siteUrl ||
        expectedWww,
    };
  } catch (error) {
    return {
      connected: false,
      status: "error",
      reason: sanitizeGoogleError(error),
      sites: [],
    };
  }
}

export async function querySearchConsoleAnalytics({
  siteUrl,
  startDate,
  endDate,
  dimensions = [],
  rowLimit = 50,
  env = process.env,
  fetchImpl = fetch,
  supabase = null,
} = {}) {
  const encodedSite = encodeURIComponent(siteUrl);
  return gscRequest(`/sites/${encodedSite}/searchAnalytics/query`, {
    method: "POST",
    body: {
      startDate,
      endDate,
      dimensions,
      rowLimit,
    },
    env,
    fetchImpl,
    supabase,
  });
}

/**
 * Fetch comprehensive Search Console performance + actionable insights.
 * Returns honest disconnected/error state when unconfigured or failing.
 */
export async function getSearchConsoleDashboardData({
  siteUrl,
  days = 28,
  startDate,
  endDate,
  env = process.env,
  fetchImpl = fetch,
  supabase = null,
  globalSettings = null,
} = {}) {
  const conn = await getGoogleConnectionStatusAsync({ env, supabase, globalSettings });
  if (!conn.gscConfigured) {
    return {
      connected: false,
      status: conn.credentialState || "disconnected",
      reason:
        conn.credentialLastError ||
        "Google Search Console is not connected. Configure Google OAuth 2.0 or Service Account credentials.",
      missingEnvVars: conn.missingEnvVars,
      data: null,
    };
  }

  const targetSite = siteUrl || conn.gscExpectedProperty;
  const range = resolveDateRange({ days, startDate, endDate });

  try {
    const [summaryRes, prevSummaryRes, queriesRes, pagesRes, prevPagesRes, countriesRes, devicesRes, dailyRes] =
      await Promise.all([
        querySearchConsoleAnalytics({
          siteUrl: targetSite,
          startDate: range.startDate,
          endDate: range.endDate,
          dimensions: [],
          rowLimit: 1,
          env,
          fetchImpl,
          supabase,
        }),
        querySearchConsoleAnalytics({
          siteUrl: targetSite,
          startDate: range.prevStartDate,
          endDate: range.prevEndDate,
          dimensions: [],
          rowLimit: 1,
          env,
          fetchImpl,
          supabase,
        }),
        querySearchConsoleAnalytics({
          siteUrl: targetSite,
          startDate: range.startDate,
          endDate: range.endDate,
          dimensions: ["query"],
          rowLimit: 50,
          env,
          fetchImpl,
          supabase,
        }),
        querySearchConsoleAnalytics({
          siteUrl: targetSite,
          startDate: range.startDate,
          endDate: range.endDate,
          dimensions: ["page"],
          rowLimit: 50,
          env,
          fetchImpl,
          supabase,
        }),
        querySearchConsoleAnalytics({
          siteUrl: targetSite,
          startDate: range.prevStartDate,
          endDate: range.prevEndDate,
          dimensions: ["page"],
          rowLimit: 50,
          env,
          fetchImpl,
          supabase,
        }),
        querySearchConsoleAnalytics({
          siteUrl: targetSite,
          startDate: range.startDate,
          endDate: range.endDate,
          dimensions: ["country"],
          rowLimit: 20,
          env,
          fetchImpl,
          supabase,
        }),
        querySearchConsoleAnalytics({
          siteUrl: targetSite,
          startDate: range.startDate,
          endDate: range.endDate,
          dimensions: ["device"],
          rowLimit: 10,
          env,
          fetchImpl,
          supabase,
        }),
        querySearchConsoleAnalytics({
          siteUrl: targetSite,
          startDate: range.startDate,
          endDate: range.endDate,
          dimensions: ["date"],
          rowLimit: 95,
          env,
          fetchImpl,
          supabase,
        }),
      ]);

    const currentTotals = summaryRes.rows?.[0] || { clicks: 0, impressions: 0, ctr: 0, position: 0 };
    const prevTotals = prevSummaryRes.rows?.[0] || { clicks: 0, impressions: 0, ctr: 0, position: 0 };

    const queries = (queriesRes.rows || []).map((r) => ({
      query: r.keys?.[0] || "",
      clicks: r.clicks || 0,
      impressions: r.impressions || 0,
      ctr: r.ctr || 0,
      position: r.position || 0,
    }));

    const pages = (pagesRes.rows || []).map((r) => ({
      page: r.keys?.[0] || "",
      clicks: r.clicks || 0,
      impressions: r.impressions || 0,
      ctr: r.ctr || 0,
      position: r.position || 0,
    }));

    const prevPageMap = new Map(
      (prevPagesRes.rows || []).map((r) => [r.keys?.[0] || "", r.clicks || 0])
    );

    const pagesLosingClicks = pages
      .map((p) => {
        const previousClicks = prevPageMap.get(p.page) || 0;
        return {
          ...p,
          previousClicks,
          clickDelta: p.clicks - previousClicks,
        };
      })
      .filter((p) => p.clickDelta < 0)
      .sort((a, b) => a.clickDelta - b.clickDelta)
      .slice(0, 15);

    const highImpressionLowCtrQueries = queries
      .filter((q) => q.impressions >= 50 && q.ctr < 0.03)
      .sort((a, b) => b.impressions - a.impressions)
      .slice(0, 15);

    const pagesLowClicks = pages
      .filter((p) => p.impressions >= 50 && p.ctr < 0.02)
      .sort((a, b) => b.impressions - a.impressions)
      .slice(0, 15);

    return {
      connected: true,
      status: "connected",
      siteUrl: targetSite,
      range,
      source: "Google Search Console API",
      data: {
        summary: {
          clicks: currentTotals.clicks || 0,
          impressions: currentTotals.impressions || 0,
          ctr: currentTotals.ctr || 0,
          position: currentTotals.position || 0,
          previous: {
            clicks: prevTotals.clicks || 0,
            impressions: prevTotals.impressions || 0,
            ctr: prevTotals.ctr || 0,
            position: prevTotals.position || 0,
          },
        },
        daily: (dailyRes.rows || []).map((r) => ({
          date: r.keys?.[0] || "",
          clicks: r.clicks || 0,
          impressions: r.impressions || 0,
          ctr: r.ctr || 0,
          position: r.position || 0,
        })),
        queries,
        pages,
        countries: (countriesRes.rows || []).map((r) => ({
          country: r.keys?.[0] || "",
          clicks: r.clicks || 0,
          impressions: r.impressions || 0,
          ctr: r.ctr || 0,
          position: r.position || 0,
        })),
        devices: (devicesRes.rows || []).map((r) => ({
          device: r.keys?.[0] || "",
          clicks: r.clicks || 0,
          impressions: r.impressions || 0,
          ctr: r.ctr || 0,
          position: r.position || 0,
        })),
        insights: {
          highImpressionLowCtrQueries,
          pagesLosingClicks,
          pagesLowClicks,
        },
      },
    };
  } catch (error) {
    return {
      connected: false,
      status: "error",
      siteUrl: targetSite,
      range,
      reason: sanitizeGoogleError(error),
      data: null,
    };
  }
}
