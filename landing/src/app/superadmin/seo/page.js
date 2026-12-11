"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bug,
  FileCheck2,
  Globe,
  KeyRound,
  LayoutDashboard,
  Search,
  Settings,
  Sparkles,
} from "lucide-react";
import { SuperadminShell } from "@/components/superadmin";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import styles from "./seo.module.css";

const TABS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "gsc", label: "Search Console", icon: Search },
  { id: "ga4", label: "Google Analytics 4", icon: BarChart3 },
  { id: "crawler", label: "Technical Crawler", icon: Bug },
  { id: "keywords", label: "Keyword Intelligence", icon: KeyRound },
  { id: "competitors", label: "Competitors", icon: Globe },
  { id: "aeo", label: "AEO Intelligence", icon: Sparkles },
  { id: "content", label: "Content Planner", icon: FileCheck2 },
  { id: "pagemeta", label: "Page Meta Settings", icon: FileCheck2 },
  { id: "settings", label: "SEO Settings", icon: Settings },
];

export default function SuperadminSeoCommandCentre() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("overview");
  const [days, setDays] = useState("28");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [selectedSite, setSelectedSite] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMsg, setActionMsg] = useState("");

  const [overview, setOverview] = useState(null);
  const [gscData, setGscData] = useState(null);
  const [ga4Data, setGa4Data] = useState(null);
  const [audits, setAudits] = useState([]);
  const [keywordsState, setKeywordsState] = useState({ savedKeywords: [], autocomplete: null, trends: null });
  const [competitors, setCompetitors] = useState([]);
  const [aeoState, setAeoState] = useState({ targetRoutes: [], latestAeoAudit: null });
  const [contentPlans, setContentPlans] = useState([]);
  const [settingsData, setSettingsData] = useState(null);
  const [settingsForm, setSettingsForm] = useState(null);
  const [pageMetaList, setPageMetaList] = useState([]);
  const [eligibleRoutes, setEligibleRoutes] = useState([]);
  const [editingPageMeta, setEditingPageMeta] = useState(null);

  // Respect ?tab= and ?oauth= redirect query parameters (e.g., after Google OAuth callback)
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    let cancelled = false;
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab");
    const oauthParam = params.get("oauth");
    queueMicrotask(() => {
      if (cancelled) return;
      if (tabParam && TABS.some((t) => t.id === tabParam)) {
        setActiveTab(tabParam);
      }
      if (oauthParam === "connected") {
        setActionMsg("Google account connected and encrypted refresh token saved.");
      } else if (oauthParam === "denied") {
        setError("Google OAuth authorization was denied.");
      } else if (oauthParam === "no_refresh_token") {
        setError("Google did not return a refresh token. Revoke prior app access in Google Account settings and reconnect.");
      } else if (oauthParam === "storage_error" || oauthParam === "storage_unavailable") {
        setError("Google authorized, but server credential storage is unavailable. Verify phase11_seo_settings_and_google_oauth.sql is applied.");
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Interactive form states
  const [busy, setBusy] = useState(false);
  const [kwQuery, setKwQuery] = useState("");
  const [manualKw, setManualKw] = useState("");
  const [compDomain, setCompDomain] = useState("");
  const [planTopic, setPlanTopic] = useState("");
  const [planQuery, setPlanQuery] = useState("");
  const [planTargetUrl, setPlanTargetUrl] = useState("");
  const [planBrief, setPlanBrief] = useState("");
  const [planRefs, setPlanRefs] = useState("ASRM, ESHRE");

  const buildDateQuery = useCallback(() => {
    if (days === "custom" && customStart && customEnd) {
      return `startDate=${encodeURIComponent(customStart)}&endDate=${encodeURIComponent(customEnd)}`;
    }
    return `days=${encodeURIComponent(days === "custom" ? "28" : days)}`;
  }, [days, customStart, customEnd]);

  const fetchTabPayload = useCallback(async () => {
    const dq = buildDateQuery();
    if (activeTab === "overview") {
      const res = await fetch(`/api/superadmin/seo/overview?${dq}`);
      if (res.status === 401) {
        router.push("/superadmin/login");
        return null;
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to load SEO overview.");
      return { tab: "overview", json };
    }
    if (activeTab === "gsc") {
      const siteParam = selectedSite ? `&siteUrl=${encodeURIComponent(selectedSite)}` : "";
      const res = await fetch(`/api/superadmin/seo/gsc?${dq}${siteParam}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to load Search Console.");
      return { tab: "gsc", json };
    }
    if (activeTab === "ga4") {
      const res = await fetch(`/api/superadmin/seo/ga4?${dq}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to load GA4.");
      return { tab: "ga4", json };
    }
    if (activeTab === "crawler") {
      const res = await fetch("/api/superadmin/seo/crawler");
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to load crawl history.");
      return { tab: "crawler", json };
    }
    if (activeTab === "keywords") {
      const res = await fetch("/api/superadmin/seo/keywords");
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to load keywords.");
      return { tab: "keywords", json };
    }
    if (activeTab === "competitors") {
      const res = await fetch("/api/superadmin/seo/competitors");
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to load competitors.");
      return { tab: "competitors", json };
    }
    if (activeTab === "aeo") {
      const res = await fetch("/api/superadmin/seo/aeo");
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to load AEO data.");
      return { tab: "aeo", json };
    }
    if (activeTab === "content") {
      const res = await fetch("/api/superadmin/seo/content-plans");
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to load content plans.");
      return { tab: "content", json };
    }
    if (activeTab === "settings") {
      const res = await fetch("/api/superadmin/seo/settings");
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to load SEO settings.");
      return { tab: "settings", json };
    }
    if (activeTab === "pagemeta") {
      const res = await fetch("/api/superadmin/seo");
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to load page meta settings.");
      return { tab: "pagemeta", json };
    }
    return null;
  }, [activeTab, buildDateQuery, selectedSite, router]);

  const applyTabResult = useCallback((result) => {
    if (!result) return;
    const { tab, json } = result;
    if (tab === "overview") setOverview(json);
    else if (tab === "gsc") setGscData(json);
    else if (tab === "ga4") setGa4Data(json);
    else if (tab === "crawler") setAudits(json.audits || []);
    else if (tab === "keywords") setKeywordsState({ savedKeywords: json.savedKeywords || [], autocomplete: null, trends: null });
    else if (tab === "competitors") setCompetitors(json.competitors || []);
    else if (tab === "aeo") setAeoState(json);
    else if (tab === "content") setContentPlans(json.plans || []);
    else if (tab === "pagemeta") {
      setPageMetaList(json.seoSettings || []);
      setEligibleRoutes(json.eligibleRoutes || []);
    } else if (tab === "settings") {
      setSettingsData(json);
      if (json.globalSettings) {
        setSettingsForm({
          canonical_domain: json.globalSettings.canonical_domain || "",
          default_title_template: json.globalSettings.default_title_template || "",
          default_meta_description: json.globalSettings.default_meta_description || "",
          default_og_image: json.globalSettings.default_og_image || "",
          sitemap_enabled: json.globalSettings.sitemap_enabled !== false,
          robots_allow_indexing: json.globalSettings.robots_allow_indexing !== false,
          organization_schema: json.globalSettings.organization_schema
            ? JSON.stringify(json.globalSettings.organization_schema, null, 2)
            : "",
          website_schema: json.globalSettings.website_schema
            ? JSON.stringify(json.globalSettings.website_schema, null, 2)
            : "",
          gsc_site_url: json.globalSettings.gsc_site_url || "",
          ga4_property_id: json.globalSettings.ga4_property_id || "",
        });
      }
    }
  }, []);

  const loadTabData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await fetchTabPayload();
      applyTabResult(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data.");
    } finally {
      setLoading(false);
    }
  }, [fetchTabPayload, applyTabResult]);

  useEffect(() => {
    let active = true;
    fetchTabPayload()
      .then((result) => {
        if (!active) return;
        setError("");
        applyTabResult(result);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchTabPayload, applyTabResult]);

  async function runManualCrawl() {
    setBusy(true);
    setActionMsg("");
    setError("");
    try {
      const res = await fetch("/api/superadmin/seo/crawler", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ maxPages: 100 }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Crawl failed.");
      const summary = json.crawl?.summary || {};
      const statusText = summary.reachedLimit
        ? `stopped at configured limit (${summary.maxPagesLimit} pages; ${summary.remainingQueueCount} remaining)`
        : "completed";
      setActionMsg(`Technical crawl ${statusText}: ${summary.pagesCrawled || 0} pages inspected.`);
      await loadTabData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Crawl failed.");
    } finally {
      setBusy(false);
    }
  }

  async function discoverAutocomplete(e) {
    e.preventDefault();
    if (!kwQuery.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/superadmin/seo/keywords?suggest=${encodeURIComponent(kwQuery.trim())}&trends=1`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Keyword lookup failed.");
      setKeywordsState({
        savedKeywords: json.savedKeywords || [],
        autocomplete: json.autocomplete,
        trends: json.trends,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lookup failed.");
    } finally {
      setBusy(false);
    }
  }

  async function saveKeyword(kw, source = "manual") {
    setBusy(true);
    try {
      const res = await fetch("/api/superadmin/seo/keywords", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyword: kw, source }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Save failed.");
      setManualKw("");
      setActionMsg(`Saved keyword "${kw}".`);
      await loadTabData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  async function addCompetitor(e) {
    e.preventDefault();
    if (!compDomain.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/superadmin/seo/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: compDomain.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to add competitor.");
      setCompDomain("");
      await loadTabData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add competitor.");
    } finally {
      setBusy(false);
    }
  }

  async function crawlCompetitor(domain) {
    setBusy(true);
    try {
      const res = await fetch("/api/superadmin/seo/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "crawl", domain }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Competitor crawl failed.");
      setActionMsg(`Crawled public pages of ${domain}.`);
      await loadTabData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Competitor crawl failed.");
    } finally {
      setBusy(false);
    }
  }

  async function runAeoAnalysis() {
    setBusy(true);
    setActionMsg("");
    try {
      const res = await fetch("/api/superadmin/seo/aeo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "AEO analysis failed.");
      setActionMsg(`AEO analysis completed across ${json.aeoSummary?.pagesAnalyzed || 0} SORA pages.`);
      await loadTabData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "AEO analysis failed.");
    } finally {
      setBusy(false);
    }
  }

  async function createPlan(e) {
    e.preventDefault();
    if (!planTopic.trim() || !planQuery.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/superadmin/seo/content-plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: planTopic.trim(),
          primary_query: planQuery.trim(),
          target_url: planTargetUrl.trim() || null,
          content_brief: planBrief.trim() || null,
          required_medical_references: planRefs.split(",").map((s) => s.trim()).filter(Boolean),
          status: "planned",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to create plan.");
      setPlanTopic("");
      setPlanQuery("");
      setPlanTargetUrl("");
      setPlanBrief("");
      await loadTabData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create plan.");
    } finally {
      setBusy(false);
    }
  }

  async function advancePlanStatus(id, nextStatus) {
    setBusy(true);
    try {
      const res = await fetch("/api/superadmin/seo/content-plans", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Status update failed.");
      await loadTabData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status update failed.");
    } finally {
      setBusy(false);
    }
  }

  async function savePageMeta(e) {
    e.preventDefault();
    if (!editingPageMeta) return;
    setBusy(true);
    setError("");
    setActionMsg("");
    try {
      const res = await fetch("/api/superadmin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingPageMeta),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to save page meta.");
      setEditingPageMeta(null);
      setActionMsg(json.message || "Saved page SEO metadata.");
      await loadTabData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save page meta.");
    } finally {
      setBusy(false);
    }
  }

  async function saveGlobalSettings(e) {
    e.preventDefault();
    if (!settingsForm) return;
    setBusy(true);
    setError("");
    setActionMsg("");
    try {
      const res = await fetch("/api/superadmin/seo/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settingsForm),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to save global SEO settings.");
      setActionMsg(json.message || "Global SEO settings saved.");
      await loadTabData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save global SEO settings.");
    } finally {
      setBusy(false);
    }
  }

  async function disconnectGoogle() {
    setBusy(true);
    setError("");
    setActionMsg("");
    try {
      const res = await fetch("/api/superadmin/seo/google/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to disconnect Google account.");
      setActionMsg(json.message || "Google OAuth disconnected.");
      await loadTabData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to disconnect Google account.");
    } finally {
      setBusy(false);
    }
  }

  const latestAuditSummary = audits[0]?.issues_summary || overview?.latestAudit?.issues_summary || null;

  return (
    <SuperadminShell
      title="SEO Command Centre"
      subtitle="Native SORA organic intelligence · ₹0 third-party SEO subscriptions · Canonical: www.sorafertility.com"
      actions={
        (activeTab === "overview" || activeTab === "gsc" || activeTab === "ga4") ? (
          <div className={styles.controls}>
            <select className={styles.select} value={days} onChange={(e) => setDays(e.target.value)}>
              <option value="7">Last 7 days</option>
              <option value="28">Last 28 days</option>
              <option value="90">Last 90 days</option>
              <option value="custom">Custom range</option>
            </select>
            {days === "custom" && (
              <>
                <input type="date" className={styles.input} value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
                <input type="date" className={styles.input} value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
              </>
            )}
            <button type="button" className={styles.btnSecondary} onClick={loadTabData}>
              Refresh
            </button>
          </div>
        ) : null
      }
    >
      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "18px" }}>
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setLoading(true);
                setActiveTab(tab.id);
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 13px",
                borderRadius: "999px",
                border: active ? "1px solid #B85D6F" : "1px solid #D6CCC0",
                background: active ? "#B85D6F" : "#FFFFFF",
                color: active ? "#FFFFFF" : "#3C1628",
                fontSize: "0.84rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <Icon size={15} />
              {tab.label}
            </button>
          );
        })}
      </div>

      <div>

        {error && <div className={styles.notice}>{error}</div>}
        {actionMsg && <div className={styles.sageNotice}>{actionMsg}</div>}
        {loading && <div className={styles.card}>Loading {activeTab} data...</div>}

        {!loading && activeTab === "overview" && overview && (
          <>
            {!overview.gsc?.connected && (
              <div className={styles.notice}>
                <strong>Google Search Console disconnected:</strong> {overview.gsc?.reason} Unavailable metrics are shown as{" "}
                <code>Unavailable</code> rather than 0.
              </div>
            )}

            <div className={styles.grid4}>
              <div className={styles.card}>
                <p className={styles.metricLabel}>Google Organic Clicks</p>
                <p className={styles.metricValue}>
                  {overview.gsc?.connected ? overview.gsc.data.summary.clicks : "Unavailable"}
                </p>
                <p className={styles.metricMeta}>
                  {overview.gsc?.connected ? `GSC (${overview.gsc.range?.days}d)` : "Connect Search Console"}
                </p>
              </div>
              <div className={styles.card}>
                <p className={styles.metricLabel}>Google Impressions</p>
                <p className={styles.metricValue}>
                  {overview.gsc?.connected ? overview.gsc.data.summary.impressions : "Unavailable"}
                </p>
                <p className={styles.metricMeta}>
                  {overview.gsc?.connected ? `Avg Pos: ${overview.gsc.data.summary.position.toFixed(1)}` : "Connect Search Console"}
                </p>
              </div>
              <div className={styles.card}>
                <p className={styles.metricLabel}>GA4 Organic Sessions</p>
                <p className={styles.metricValue}>
                  {overview.ga4?.connected ? overview.ga4.data.summary.sessions : "Unavailable"}
                </p>
                <p className={styles.metricMeta}>
                  {overview.ga4?.connected ? "Google Analytics 4" : "Connect GA4 Data API"}
                </p>
              </div>
              <div className={styles.card}>
                <p className={styles.metricLabel}>Public Indexable Pages</p>
                <p className={styles.metricValue}>{overview.publicIndexablePages}</p>
                <p className={styles.metricMeta}>
                  Sitemap routes: {overview.sitemapRouteCount} · Saved keywords: {overview.keywordCount}
                </p>
              </div>
            </div>

            {overview.gsc?.connected && overview.gsc.data?.daily?.length > 0 && (
              <div className={styles.card}>
                <h3 className={styles.cardTitle}>Search Console Trend ({overview.gsc.range?.startDate} → {overview.gsc.range?.endDate})</h3>
                <div style={{ width: "100%", height: 260 }}>
                  <ResponsiveContainer>
                    <LineChart data={overview.gsc.data.daily}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#eee6de" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Line type="monotone" dataKey="clicks" stroke="#b85d6f" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="impressions" stroke="#5e7c6b" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            <div className={styles.grid2}>
              <div className={styles.card}>
                <h3 className={styles.cardTitle}>Latest Audit & Critical Issues (P0 / P1)</h3>
                {overview.latestAudit ? (
                  <>
                    <p className={styles.subHeading}>
                      Last {overview.latestAudit.audit_type} audit on {new Date(overview.latestAudit.created_at).toLocaleString()} —{" "}
                      {overview.latestAudit.pages_crawled} pages crawled.
                    </p>
                    <div style={{ marginTop: 10, display: "flex", flexWrap: "wrap", gap: 8 }}>
                      <span className={`${styles.badge} ${styles.badgeRose}`}>
                        Broken Links: {overview.latestAudit.issues_summary?.brokenLinksCount ?? 0}
                      </span>
                      <span className={`${styles.badge} ${styles.badgeRose}`}>
                        Missing Canonicals: {overview.latestAudit.issues_summary?.missingCanonicalsCount ?? 0}
                      </span>
                      <span className={styles.badge}>
                        Duplicate Titles: {overview.latestAudit.issues_summary?.duplicateTitlesCount ?? 0}
                      </span>
                      <span className={styles.badge}>
                        Thin Pages: {overview.latestAudit.issues_summary?.thinContentPagesCount ?? 0}
                      </span>
                    </div>
                  </>
                ) : (
                  <p className={styles.subHeading}>No audits recorded yet. Run a manual crawl in Technical Crawler.</p>
                )}
              </div>
              <div className={styles.card}>
                <h3 className={styles.cardTitle}>Keyword & Content Opportunities</h3>
                <p className={styles.subHeading}>
                  Saved keywords: {overview.keywordCount} · Planned editorial topics: {overview.contentPlansCount}
                </p>
                {overview.recentActivity?.length > 0 ? (
                  <ul>
                    {overview.recentActivity.slice(0, 5).map((act) => (
                      <li key={act.id} style={{ fontSize: "0.84rem", marginTop: 6 }}>
                        <strong>{act.module}</strong> · {act.action_type} ({act.status})
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={styles.metricMeta}>No recent SEO actions logged.</p>
                )}
              </div>
            </div>
          </>
        )}

        {!loading && activeTab === "gsc" && gscData && (
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>Google Search Console</h3>
            {!gscData.performance?.connected ? (
              <div className={styles.notice}>
                <strong>Disconnected:</strong> {gscData.performance?.reason}
                <div style={{ marginTop: 8 }}>
                  Required server-side env vars: <code>GOOGLE_CLIENT_ID</code>, <code>GOOGLE_CLIENT_SECRET</code>,{" "}
                  <code>GOOGLE_OAUTH_REFRESH_TOKEN</code> (or <code>GOOGLE_SERVICE_ACCOUNT_JSON</code>).
                </div>
              </div>
            ) : (
              <>
                <div className={styles.formRow}>
                  <select
                    className={styles.select}
                    value={selectedSite || gscData.sites?.selectedProperty || ""}
                    onChange={(e) => setSelectedSite(e.target.value)}
                  >
                    {(gscData.sites?.sites || []).map((s) => (
                      <option key={s.siteUrl} value={s.siteUrl}>
                        {s.siteUrl} ({s.permissionLevel})
                      </option>
                    ))}
                  </select>
                  <span className={styles.badge}>
                    Reporting: {gscData.performance.range.startDate} to {gscData.performance.range.endDate}
                  </span>
                </div>
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Query</th>
                        <th>Clicks</th>
                        <th>Impressions</th>
                        <th>CTR</th>
                        <th>Avg Position</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(gscData.performance.data?.queries || []).slice(0, 20).map((q) => (
                        <tr key={q.query}>
                          <td>{q.query}</td>
                          <td>{q.clicks}</td>
                          <td>{q.impressions}</td>
                          <td>{(q.ctr * 100).toFixed(2)}%</td>
                          <td>{q.position.toFixed(1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {!loading && activeTab === "ga4" && ga4Data && (
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>Google Analytics 4 (Non-PHI Organic Reporting)</h3>
            {!ga4Data.ga4?.connected ? (
              <div className={styles.notice}>
                <strong>Disconnected:</strong> {ga4Data.ga4?.reason}
              </div>
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Landing Page</th>
                      <th>Organic Sessions</th>
                      <th>Users</th>
                      <th>Engagement Rate</th>
                      <th>Key Events</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(ga4Data.ga4.data?.landingPages || []).map((row) => (
                      <tr key={row.landingPage}>
                        <td>{row.landingPage}</td>
                        <td>{row.sessions}</td>
                        <td>{row.totalUsers}</td>
                        <td>{(row.engagementRate * 100).toFixed(1)}%</td>
                        <td>{row.keyEvents}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {!loading && activeTab === "crawler" && (
          <>
            <div className={styles.card}>
              <div className={styles.topBar} style={{ marginBottom: 8 }}>
                <div>
                  <h3 className={styles.cardTitle}>Native Technical SEO Crawler</h3>
                  <p className={styles.subHeading}>
                    Manual crawl only · Respects robots.txt · Blocks /superadmin, /clinic, /order, /my-journey, /api
                  </p>
                </div>
                <button type="button" className={styles.btnPrimary} disabled={busy} onClick={runManualCrawl}>
                  {busy ? "Crawling..." : "Run Manual Technical Crawl"}
                </button>
              </div>
              {latestAuditSummary && (
                <>
                  <div className={styles.grid4} style={{ marginTop: 14, marginBottom: 0 }}>
                    <div>
                      <p className={styles.metricLabel}>Pages Crawled</p>
                      <p className={styles.metricValue}>{latestAuditSummary.pagesCrawled}</p>
                      {latestAuditSummary.crawlStatus && (
                        <p className={styles.metricMeta}>
                          {latestAuditSummary.reachedLimit
                            ? `Stopped at limit (${latestAuditSummary.maxPagesLimit})`
                            : "Completed"}
                        </p>
                      )}
                    </div>
                    <div>
                      <p className={styles.metricLabel}>Avg Technical Score</p>
                      <p className={styles.metricValue}>
                        {latestAuditSummary.averageSeoScore !== undefined
                          ? `${latestAuditSummary.averageSeoScore}/100`
                          : "—"}
                      </p>
                    </div>
                    <div><p className={styles.metricLabel}>Missing Canonicals</p><p className={styles.metricValue}>{latestAuditSummary.missingCanonicalsCount}</p></div>
                    <div><p className={styles.metricLabel}>Orphan Pages</p><p className={styles.metricValue}>{latestAuditSummary.orphanPagesCount}</p></div>
                  </div>
                </>
              )}
            </div>

            {audits[0]?.pages_data?.length > 0 && (
              <div className={styles.card}>
                <h3 className={styles.cardTitle}>Latest Crawl Page Results & Technical Scores</h3>
                <p className={styles.metricMeta} style={{ marginBottom: 10 }}>
                  Technical SEO score (0–100) is an editorial readiness heuristic based on status, canonical, metadata, H1, alt text, and JSON-LD — not a Google ranking factor.
                </p>
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Path</th>
                        <th>Status</th>
                        <th>Tech Score</th>
                        <th>Title</th>
                        <th>H1</th>
                        <th>Words</th>
                        <th>Issues & Recommendations</th>
                      </tr>
                    </thead>
                    <tbody>
                      {audits[0].pages_data.map((p, idx) => (
                        <tr key={`${p.url}-${idx}`}>
                          <td>{p.pathname}</td>
                          <td>{p.status}</td>
                          <td>{p.seoScore !== undefined ? `${p.seoScore}/100` : "—"}</td>
                          <td>{p.title || "—"}</td>
                          <td>{p.h1Count}</td>
                          <td>{p.wordCount}</td>
                          <td>
                            {Array.isArray(p.scoreBreakdown) && p.scoreBreakdown.length > 0
                              ? p.scoreBreakdown.map((b) => `${b.reason} (-${b.deduction})`).join(", ")
                              : (p.issues || []).join(", ") || "None"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        {!loading && activeTab === "keywords" && (
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>Keyword Intelligence (Free Native Workspace)</h3>
            <p className={styles.subHeading} style={{ marginBottom: 14 }}>
              Combines GSC queries, public Google Autocomplete (India), Google Trends RSS, and manual entries. Paid search volume/KD is never fabricated.
            </p>
            <form onSubmit={discoverAutocomplete} className={styles.formRow}>
              <input
                type="text"
                className={styles.input}
                placeholder="Seed topic (e.g. egg freezing india)"
                value={kwQuery}
                onChange={(e) => setKwQuery(e.target.value)}
              />
              <button type="submit" className={styles.btnPrimary} disabled={busy}>
                Discover Free Suggestions
              </button>
              <input
                type="text"
                className={styles.input}
                placeholder="Add manual keyword"
                value={manualKw}
                onChange={(e) => setManualKw(e.target.value)}
              />
              <button type="button" className={styles.btnSage} disabled={busy || !manualKw.trim()} onClick={() => saveKeyword(manualKw.trim(), "manual")}>
                Save Keyword
              </button>
            </form>

            {keywordsState.autocomplete?.suggestions?.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <strong>Autocomplete Suggestions (Inferred Intent):</strong>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                  {keywordsState.autocomplete.suggestions.map((s) => (
                    <button key={s.keyword} type="button" className={styles.btnSecondary} onClick={() => saveKeyword(s.keyword, "autocomplete")}>
                      + {s.keyword} ({s.search_intent})
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Keyword</th>
                    <th>Source</th>
                    <th>Inferred Intent</th>
                    <th>Topic Cluster</th>
                    <th>Target SORA Page</th>
                    <th>Priority</th>
                  </tr>
                </thead>
                <tbody>
                  {keywordsState.savedKeywords.length === 0 ? (
                    <tr><td colSpan={6}>No keywords saved yet.</td></tr>
                  ) : (
                    keywordsState.savedKeywords.map((kw) => (
                      <tr key={kw.id}>
                        <td>{kw.keyword}</td>
                        <td><span className={styles.badge}>{kw.source}</span></td>
                        <td>{kw.search_intent}</td>
                        <td>{kw.topic_cluster || "—"}</td>
                        <td>{kw.target_url || "—"}</td>
                        <td>{kw.priority}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {!loading && activeTab === "competitors" && (
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>Competitor Public-Page Intelligence</h3>
            <p className={styles.subHeading} style={{ marginBottom: 14 }}>
              Compares publicly accessible HTML structure, headings, and JSON-LD only. Private traffic, rankings, and backlinks are never fabricated.
            </p>
            <form onSubmit={addCompetitor} className={styles.formRow}>
              <input
                type="text"
                className={styles.input}
                placeholder="example-fertility-site.com"
                value={compDomain}
                onChange={(e) => setCompDomain(e.target.value)}
              />
              <button type="submit" className={styles.btnPrimary} disabled={busy}>
                Add Competitor Domain
              </button>
            </form>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Domain</th>
                    <th>Pages Analyzed</th>
                    <th>Avg Words</th>
                    <th>Structured Data Pages</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {competitors.length === 0 ? (
                    <tr><td colSpan={5}>No competitor domains added yet.</td></tr>
                  ) : (
                    competitors.map((c) => (
                      <tr key={c.id}>
                        <td>{c.domain}</td>
                        <td>{c.last_crawl_summary?.pagesAnalyzed ?? "Not crawled"}</td>
                        <td>{c.last_crawl_summary?.avgWordCount ?? "—"}</td>
                        <td>{c.last_crawl_summary?.pagesWithStructuredData ?? "—"}</td>
                        <td>
                          <button type="button" className={styles.btnSecondary} disabled={busy} onClick={() => crawlCompetitor(c.domain)}>
                            Crawl Public Pages
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {!loading && activeTab === "aeo" && (
          <div className={styles.card}>
            <div className={styles.topBar} style={{ marginBottom: 10 }}>
              <div>
                <h3 className={styles.cardTitle}>Answer Engine Optimisation (AEO) Intelligence</h3>
                <p className={styles.subHeading}>{aeoState.disclaimer}</p>
              </div>
              <button type="button" className={styles.btnPrimary} disabled={busy} onClick={runAeoAnalysis}>
                {busy ? "Analyzing..." : "Analyze Initial 7 SORA Pages"}
              </button>
            </div>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Target Route</th>
                    <th>Heuristic Score</th>
                    <th>Question Headings</th>
                    <th>Authorities</th>
                    <th>Top Recommendation</th>
                  </tr>
                </thead>
                <tbody>
                  {(aeoState.latestAeoAudit?.aeo_summary?.results || aeoState.targetRoutes.map((r) => ({ route: r }))).map((row) => (
                    <tr key={row.route}>
                      <td>{row.route}</td>
                      <td>{row.score !== undefined ? `${row.score}/100` : "Not analyzed"}</td>
                      <td>{row.questionHeadingsCount ?? "—"}</td>
                      <td>{(row.matchedAuthorities || []).join(", ") || "—"}</td>
                      <td>{row.recommendations?.[0]?.recommendation || (row.score !== undefined ? "All checks passed" : "Run analysis")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {!loading && activeTab === "content" && (
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>Human-Gated Medical Content Planner</h3>
            <p className={styles.subHeading} style={{ marginBottom: 14 }}>
              Medical content requires human review and approval before publishing. Auto-publishing is disabled.
            </p>
            <form onSubmit={createPlan} style={{ marginBottom: 18 }}>
              <div className={styles.formRow}>
                <input className={styles.input} placeholder="Topic" value={planTopic} onChange={(e) => setPlanTopic(e.target.value)} />
                <input className={styles.input} placeholder="Primary query" value={planQuery} onChange={(e) => setPlanQuery(e.target.value)} />
                <input className={styles.input} placeholder="Target URL (/blog/...)" value={planTargetUrl} onChange={(e) => setPlanTargetUrl(e.target.value)} />
                <input className={styles.input} placeholder="Medical references (ASRM, WHO)" value={planRefs} onChange={(e) => setPlanRefs(e.target.value)} />
              </div>
              <textarea className={styles.textarea} placeholder="Content brief & medical limitations..." value={planBrief} onChange={(e) => setPlanBrief(e.target.value)} />
              <div style={{ marginTop: 10 }}>
                <button type="submit" className={styles.btnPrimary} disabled={busy}>
                  Create Content Plan
                </button>
              </div>
            </form>

            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Topic</th>
                    <th>Primary Query</th>
                    <th>Target URL</th>
                    <th>Status</th>
                    <th>Next Workflow Step</th>
                  </tr>
                </thead>
                <tbody>
                  {contentPlans.length === 0 ? (
                    <tr><td colSpan={5}>No content plans created yet.</td></tr>
                  ) : (
                    contentPlans.map((plan) => (
                      <tr key={plan.id}>
                        <td>{plan.topic}</td>
                        <td>{plan.primary_query}</td>
                        <td>{plan.target_url || "—"}</td>
                        <td><span className={styles.badge}>{plan.status}</span></td>
                        <td>
                          {plan.status === "idea" && <button type="button" className={styles.btnSecondary} onClick={() => advancePlanStatus(plan.id, "planned")}>Mark Planned</button>}
                          {plan.status === "planned" && <button type="button" className={styles.btnSecondary} onClick={() => advancePlanStatus(plan.id, "drafted")}>Mark Drafted</button>}
                          {plan.status === "drafted" && <button type="button" className={styles.btnSecondary} onClick={() => advancePlanStatus(plan.id, "reviewed")}>Mark Reviewed</button>}
                          {plan.status === "reviewed" && <button type="button" className={styles.btnSage} onClick={() => advancePlanStatus(plan.id, "approved")}>Approve</button>}
                          {plan.status === "approved" && <button type="button" className={styles.btnPrimary} onClick={() => advancePlanStatus(plan.id, "published")}>Publish</button>}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {!loading && activeTab === "pagemeta" && (
          <div className={styles.card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, flexWrap: "wrap", gap: 10 }}>
              <div>
                <h3 className={styles.cardTitle} style={{ margin: 0 }}>Per-Route Meta &amp; AEO Overrides ({pageMetaList.length})</h3>
                <p className={styles.metricMeta} style={{ marginTop: 4 }}>
                  Saved overrides apply directly to server-rendered HTML across {eligibleRoutes.length || 22} static routes plus dynamic /blog/[slug] and /products/[slug] pages.
                </p>
              </div>
              <button
                type="button"
                className={styles.btnPrimary}
                onClick={() =>
                  setEditingPageMeta({
                    page_route: "/about",
                    meta_title: "",
                    meta_description: "",
                    meta_keywords: "",
                    canonical_url: "",
                    og_title: "",
                    og_description: "",
                    og_image: "",
                    twitter_card: "summary_large_image",
                    twitter_title: "",
                    twitter_description: "",
                    twitter_image: "",
                    structured_data: "",
                    noindex: false,
                    nofollow: false,
                    ai_summary: "",
                    target_entities: "",
                  })
                }
              >
                + Add Page Meta
              </button>
            </div>
            {editingPageMeta ? (
              <form onSubmit={savePageMeta} style={{ display: "grid", gap: 12 }}>
                <input
                  className={styles.input}
                  list="sora-eligible-routes"
                  required
                  placeholder="Route (e.g. /about, /tools/ovulation-calculator, /blog/my-slug)"
                  value={editingPageMeta.page_route || ""}
                  onChange={(e) => setEditingPageMeta({ ...editingPageMeta, page_route: e.target.value })}
                />
                <datalist id="sora-eligible-routes">
                  {eligibleRoutes.map((route) => (
                    <option key={route} value={route} />
                  ))}
                </datalist>
                <input className={styles.input} required placeholder="SEO Meta Title (required)" value={editingPageMeta.meta_title || ""} onChange={(e) => setEditingPageMeta({ ...editingPageMeta, meta_title: e.target.value })} />
                <textarea className={styles.input} required rows={2} placeholder="Meta Description (required)" value={editingPageMeta.meta_description || ""} onChange={(e) => setEditingPageMeta({ ...editingPageMeta, meta_description: e.target.value })} />
                <input className={styles.input} placeholder="Canonical URL (https://www.sorafertility.com/...)" value={editingPageMeta.canonical_url || ""} onChange={(e) => setEditingPageMeta({ ...editingPageMeta, canonical_url: e.target.value })} />
                <div className={styles.formRow}>
                  <input className={styles.input} placeholder="OG Title (optional)" value={editingPageMeta.og_title || ""} onChange={(e) => setEditingPageMeta({ ...editingPageMeta, og_title: e.target.value })} />
                  <input className={styles.input} placeholder="OG Image URL or /path (optional)" value={editingPageMeta.og_image || ""} onChange={(e) => setEditingPageMeta({ ...editingPageMeta, og_image: e.target.value })} />
                </div>
                <textarea className={styles.input} rows={2} placeholder="OG Description (optional)" value={editingPageMeta.og_description || ""} onChange={(e) => setEditingPageMeta({ ...editingPageMeta, og_description: e.target.value })} />
                <textarea
                  className={styles.input}
                  rows={3}
                  placeholder='Page JSON-LD Structured Data (optional valid JSON, e.g. {"@context":"https://schema.org","@type":"WebPage"})'
                  value={
                    typeof editingPageMeta.structured_data === "string"
                      ? editingPageMeta.structured_data
                      : editingPageMeta.structured_data
                        ? JSON.stringify(editingPageMeta.structured_data, null, 2)
                        : ""
                  }
                  onChange={(e) => setEditingPageMeta({ ...editingPageMeta, structured_data: e.target.value })}
                />
                <textarea className={styles.input} rows={2} placeholder="AI Assistant Summary (AIO)" value={editingPageMeta.ai_summary || ""} onChange={(e) => setEditingPageMeta({ ...editingPageMeta, ai_summary: e.target.value })} />
                <div style={{ display: "flex", gap: 16 }}>
                  <label><input type="checkbox" checked={Boolean(editingPageMeta.noindex)} onChange={(e) => setEditingPageMeta({ ...editingPageMeta, noindex: e.target.checked })} /> NoIndex</label>
                  <label><input type="checkbox" checked={Boolean(editingPageMeta.nofollow)} onChange={(e) => setEditingPageMeta({ ...editingPageMeta, nofollow: e.target.checked })} /> NoFollow</label>
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                  <button type="submit" disabled={busy} className={styles.btnPrimary}>Save Page Meta</button>
                  <button type="button" className={styles.btnSecondary} onClick={() => setEditingPageMeta(null)}>Cancel</button>
                </div>
              </form>
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead><tr><th>Route</th><th>Meta Title</th><th>Status</th><th></th></tr></thead>
                  <tbody>
                    {pageMetaList.map((row) => (
                      <tr key={row.page_route}>
                        <td><code>{row.page_route}</code></td>
                        <td>{row.meta_title}</td>
                        <td>
                          <span className={styles.badge}>
                            {row.appliedToPublicHtml ? "Saved & Applied" : "Saved"}
                          </span>
                        </td>
                        <td><button type="button" className={styles.btnSecondary} onClick={() => setEditingPageMeta(row)}>Edit</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {!loading && activeTab === "settings" && settingsData && (
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>Global SEO Settings &amp; Integrations</h3>
            <p className={styles.metricMeta} style={{ marginBottom: 14 }}>
              Website-wide defaults and Search Console / GA4 connections. Per-route overrides are managed separately in Page Meta Settings.
            </p>
            {settingsForm && (
              <form onSubmit={saveGlobalSettings} style={{ display: "grid", gap: 12, marginBottom: 20 }}>
                <div className={styles.formRow}>
                  <input className={styles.input} required placeholder="Primary Canonical Domain (https://www.sorafertility.com)" value={settingsForm.canonical_domain} onChange={(e) => setSettingsForm({ ...settingsForm, canonical_domain: e.target.value })} />
                  <input className={styles.input} required placeholder="Default Title Template (%s | SORA Fertility)" value={settingsForm.default_title_template} onChange={(e) => setSettingsForm({ ...settingsForm, default_title_template: e.target.value })} />
                </div>
                <textarea className={styles.input} required rows={2} placeholder="Default Meta Description" value={settingsForm.default_meta_description} onChange={(e) => setSettingsForm({ ...settingsForm, default_meta_description: e.target.value })} />
                <div className={styles.formRow}>
                  <input className={styles.input} required placeholder="Default OG Image (/sora-logo.png or https://...)" value={settingsForm.default_og_image} onChange={(e) => setSettingsForm({ ...settingsForm, default_og_image: e.target.value })} />
                  <input className={styles.input} placeholder="Search Console Property (https://www.sorafertility.com/ or sc-domain:...)" value={settingsForm.gsc_site_url} onChange={(e) => setSettingsForm({ ...settingsForm, gsc_site_url: e.target.value })} />
                  <input className={styles.input} placeholder="GA4 Property ID (numeric, e.g. 123456789)" value={settingsForm.ga4_property_id} onChange={(e) => setSettingsForm({ ...settingsForm, ga4_property_id: e.target.value })} />
                </div>
                <div style={{ display: "flex", gap: 18 }}>
                  <label><input type="checkbox" checked={Boolean(settingsForm.sitemap_enabled)} onChange={(e) => setSettingsForm({ ...settingsForm, sitemap_enabled: e.target.checked })} /> Sitemap Enabled</label>
                  <label><input type="checkbox" checked={Boolean(settingsForm.robots_allow_indexing)} onChange={(e) => setSettingsForm({ ...settingsForm, robots_allow_indexing: e.target.checked })} /> Allow Public Indexing (Robots)</label>
                </div>
                <div className={styles.formRow}>
                  <textarea className={styles.input} rows={3} placeholder="Organization JSON-LD Schema" value={settingsForm.organization_schema} onChange={(e) => setSettingsForm({ ...settingsForm, organization_schema: e.target.value })} />
                  <textarea className={styles.input} rows={3} placeholder="Website JSON-LD Schema" value={settingsForm.website_schema} onChange={(e) => setSettingsForm({ ...settingsForm, website_schema: e.target.value })} />
                </div>
                <div>
                  <button type="submit" disabled={busy} className={styles.btnPrimary}>Save Global SEO Settings</button>
                </div>
              </form>
            )}

            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <tbody>
                  <tr><th>Canonical Hostname</th><td>{settingsData.canonicalHostname}</td></tr>
                  <tr><th>Sitemap Status</th><td>{settingsData.sitemapStatus?.active ? `Active (${settingsData.sitemapStatus.urlCount} URLs)` : "Inactive"}</td></tr>
                  <tr><th>Robots.txt Status</th><td>{settingsData.robotsStatus?.active ? `Active (${settingsData.robotsStatus.host})` : "Inactive"}</td></tr>
                  <tr>
                    <th>Google Search Console</th>
                    <td>
                      {settingsData.googleStatus?.gscConfigured
                        ? `Connected (${settingsData.googleStatus.authMode}) — Property: ${settingsData.googleStatus.gscExpectedProperty}`
                        : `Status: ${settingsData.googleStatus?.credentialState || "disconnected"}${settingsData.googleStatus?.credentialLastError ? ` (${settingsData.googleStatus.credentialLastError})` : ""}${settingsData.googleStatus?.missingEnvVars?.length ? ` · Missing: ${settingsData.googleStatus.missingEnvVars.join(", ")}` : ""}`}
                    </td>
                  </tr>
                  <tr>
                    <th>Google Analytics 4</th>
                    <td>
                      {settingsData.googleStatus?.ga4Configured
                        ? `Connected (${settingsData.googleStatus.authMode}) — Property: ${settingsData.googleStatus.ga4PropertyId}`
                        : "Disconnected — Connect Google OAuth/Service Account + configure GA4 Property ID"}
                    </td>
                  </tr>
                  <tr><th>Crawler Limits</th><td>Max {settingsData.crawlerLimits?.maxPagesPerCrawl} pages/crawl · {settingsData.crawlerLimits?.minDelayMs}ms delay · Scheduled crawls disabled</td></tr>
                  <tr><th>Competitor Domains</th><td>{settingsData.competitorCount}</td></tr>
                  <tr><th>Last Audit</th><td>{settingsData.lastAudit ? new Date(settingsData.lastAudit.created_at).toLocaleString() : "None yet"}</td></tr>
                </tbody>
              </table>
            </div>
            <div style={{ marginTop: 14, display: "flex", gap: 10, flexWrap: "wrap" }}>
              {settingsData.googleStatus?.oauthConfigured && (
                <a href="/api/superadmin/seo/google/auth" className={styles.btnPrimary} style={{ textDecoration: "none", display: "inline-block" }}>
                  {settingsData.googleStatus?.connected ? "Reconnect Google Account (OAuth 2.0)" : "Connect Google Account (OAuth 2.0)"}
                </a>
              )}
              {settingsData.googleStatus?.storedInDatabase && (
                <button type="button" disabled={busy} className={styles.btnSecondary} onClick={disconnectGoogle}>
                  Disconnect Google Account
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </SuperadminShell>
  );
}
