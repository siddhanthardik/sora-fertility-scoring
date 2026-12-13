"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Bug,
  FileCheck2,
  Globe,
  KeyRound,
  LayoutDashboard,
  Settings,
  Sparkles,
} from "lucide-react";
import { SuperadminShell } from "@/components/superadmin";
import styles from "./seo.module.css";

const TABS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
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

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMsg, setActionMsg] = useState("");

  const [overview, setOverview] = useState(null);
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

  // Respect ?tab= query parameter for direct tab navigation
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    let cancelled = false;
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab");
    queueMicrotask(() => {
      if (cancelled) return;
      if (tabParam && TABS.some((t) => t.id === tabParam)) {
        setActiveTab(tabParam);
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

  const fetchTabPayload = useCallback(async () => {
    if (activeTab === "overview") {
      const res = await fetch("/api/superadmin/seo/overview");
      if (res.status === 401) {
        router.push("/superadmin/login");
        return null;
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to load SEO overview.");
      return { tab: "overview", json };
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
  }, [activeTab, router]);

  const applyTabResult = useCallback((result) => {
    if (!result) return;
    const { tab, json } = result;
    if (tab === "overview") setOverview(json);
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

  const latestAuditSummary = audits[0]?.issues_summary || overview?.latestAudit?.issues_summary || null;

  return (
    <SuperadminShell
      title="SEO Command Centre"
      subtitle="Native SORA organic intelligence · ₹0 third-party SEO subscriptions · Canonical: sorafertility.com"
      actions={
        activeTab === "overview" ? (
          <div className={styles.controls}>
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
            <div className={styles.grid4}>
              <div className={styles.card}>
                <p className={styles.metricLabel}>Canonical Domain</p>
                <p className={styles.metricValue} style={{ fontSize: "1.05rem" }}>
                  {overview.canonicalDomain || "https://sorafertility.com"}
                </p>
                <p className={styles.metricMeta}>
                  Sitemap: {overview.sitemapEnabled ? "Enabled" : "Disabled"} · Robots:{" "}
                  {overview.robotsAllowIndexing ? "Indexable" : "Noindex"}
                </p>
              </div>
              <div className={styles.card}>
                <p className={styles.metricLabel}>Public Indexable Pages</p>
                <p className={styles.metricValue}>{overview.publicIndexablePages}</p>
                <p className={styles.metricMeta}>
                  Dynamic sitemap routes: {overview.sitemapRouteCount}
                </p>
              </div>
              <div className={styles.card}>
                <p className={styles.metricLabel}>Technical Readiness</p>
                <p className={styles.metricValue}>
                  {overview.latestAudit?.issues_summary?.technicalScore ?? "Not run"}
                </p>
                <p className={styles.metricMeta}>
                  {overview.latestAudit
                    ? `${overview.latestAudit.pages_crawled} pages crawled (heuristic)`
                    : "Run Technical Crawler"}
                </p>
              </div>
              <div className={styles.card}>
                <p className={styles.metricLabel}>AEO &amp; Content Workspace</p>
                <p className={styles.metricValue}>
                  {overview.latestAeoAudit?.aeo_summary?.averageScore ?? "Not run"}
                </p>
                <p className={styles.metricMeta}>
                  Keywords: {overview.keywordCount} · Plans: {overview.contentPlansCount} · Competitors:{" "}
                  {overview.competitorCount ?? 0}
                </p>
              </div>
            </div>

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
              Combines public Google Autocomplete (India), Google Trends RSS, and manual keyword entries. Paid search volume/KD is never fabricated.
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
                <input className={styles.input} placeholder="Canonical URL (https://sorafertility.com/...)" value={editingPageMeta.canonical_url || ""} onChange={(e) => setEditingPageMeta({ ...editingPageMeta, canonical_url: e.target.value })} />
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
            <h3 className={styles.cardTitle}>Global SEO Settings</h3>
            <p className={styles.metricMeta} style={{ marginBottom: 14 }}>
              Website-wide canonical domain, default metadata, sitemap/robots controls, and structured data. Per-route overrides are managed in Page Meta Settings.
            </p>
            {settingsForm && (
              <form onSubmit={saveGlobalSettings} style={{ display: "grid", gap: 14, marginBottom: 22 }}>
                <div className={styles.formRow}>
                  <label style={{ display: "grid", gap: 4, flex: 1, fontSize: "0.82rem", fontWeight: 600 }}>
                    Primary Canonical Domain
                    <input className={styles.input} required placeholder="https://sorafertility.com" value={settingsForm.canonical_domain} onChange={(e) => setSettingsForm({ ...settingsForm, canonical_domain: e.target.value })} />
                  </label>
                  <label style={{ display: "grid", gap: 4, flex: 1, fontSize: "0.82rem", fontWeight: 600 }}>
                    Default SEO Title Template
                    <input className={styles.input} required placeholder="%s | SORA Fertility" value={settingsForm.default_title_template} onChange={(e) => setSettingsForm({ ...settingsForm, default_title_template: e.target.value })} />
                  </label>
                </div>
                <label style={{ display: "grid", gap: 4, fontSize: "0.82rem", fontWeight: 600 }}>
                  Default Meta Description
                  <textarea className={styles.input} required rows={2} placeholder="Default Meta Description" value={settingsForm.default_meta_description} onChange={(e) => setSettingsForm({ ...settingsForm, default_meta_description: e.target.value })} />
                </label>
                <label style={{ display: "grid", gap: 4, fontSize: "0.82rem", fontWeight: 600 }}>
                  Default Open Graph Image
                  <input className={styles.input} required placeholder="/sora-logo.png or https://sorafertility.com/sora-logo.png" value={settingsForm.default_og_image} onChange={(e) => setSettingsForm({ ...settingsForm, default_og_image: e.target.value })} />
                </label>
                <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
                  <label><input type="checkbox" checked={Boolean(settingsForm.sitemap_enabled)} onChange={(e) => setSettingsForm({ ...settingsForm, sitemap_enabled: e.target.checked })} /> Sitemap Enabled</label>
                  <label><input type="checkbox" checked={Boolean(settingsForm.robots_allow_indexing)} onChange={(e) => setSettingsForm({ ...settingsForm, robots_allow_indexing: e.target.checked })} /> Allow Public Indexing (Robots)</label>
                </div>
                <div className={styles.formRow}>
                  <label style={{ display: "grid", gap: 4, flex: 1, fontSize: "0.82rem", fontWeight: 600 }}>
                    Organization Structured Data (JSON-LD)
                    <textarea className={styles.input} rows={4} placeholder="Organization JSON-LD Schema" value={settingsForm.organization_schema} onChange={(e) => setSettingsForm({ ...settingsForm, organization_schema: e.target.value })} />
                  </label>
                  <label style={{ display: "grid", gap: 4, flex: 1, fontSize: "0.82rem", fontWeight: 600 }}>
                    Website Structured Data (JSON-LD)
                    <textarea className={styles.input} rows={4} placeholder="Website JSON-LD Schema" value={settingsForm.website_schema} onChange={(e) => setSettingsForm({ ...settingsForm, website_schema: e.target.value })} />
                  </label>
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
                  <tr><th>Crawler Limits</th><td>Max {settingsData.crawlerLimits?.maxPagesPerCrawl} pages/crawl · {settingsData.crawlerLimits?.minDelayMs}ms delay · Scheduled crawls disabled</td></tr>
                  <tr><th>Competitor Domains</th><td>{settingsData.competitorCount}</td></tr>
                  <tr><th>Last Audit</th><td>{settingsData.lastAudit ? new Date(settingsData.lastAudit.created_at).toLocaleString() : "None yet"}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </SuperadminShell>
  );
}
