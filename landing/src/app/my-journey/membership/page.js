"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import styles from "../journey.module.css";

export default function MyJourneyMembershipPage() {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [freeGuides, setFreeGuides] = useState([]);
  const [premiumPreviews, setPremiumPreviews] = useState([]);
  const [premiumGuides, setPremiumGuides] = useState([]);
  const [insights, setInsights] = useState(null);
  const [insightsDeniedMsg, setInsightsDeniedMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadMembership() {
      try {
        const [ovRes, freeRes, premContentRes, insightsRes] = await Promise.all([
          fetch("/api/membership/overview"),
          fetch("/api/membership/content?scope=free"),
          fetch("/api/membership/content?scope=premium"),
          fetch("/api/my-journey/premium-insights"),
        ]);

        const ovJson = await ovRes.json().catch(() => ({}));
        const freeJson = await freeRes.json().catch(() => ({}));
        const premContentJson = await premContentRes.json().catch(() => ({}));
        const insightsJson = await insightsRes.json().catch(() => ({}));

        if (!active) return;

        if (!ovRes.ok || !ovJson.success) {
          setError(ovJson.message || "Unable to load membership status.");
        } else {
          setOverview(ovJson);
        }

        setFreeGuides(freeJson.freeGuides || []);
        setPremiumPreviews(freeJson.premiumPreviews || []);

        if (premContentRes.ok && premContentJson.success) {
          setPremiumGuides(premContentJson.guides || []);
        }

        if (insightsRes.ok && insightsJson.success) {
          setInsights(insightsJson.insights || null);
          setInsightsDeniedMsg("");
        } else {
          setInsights(null);
          setInsightsDeniedMsg(
            insightsJson.message ||
              "Active SORA+ Membership is required to view expanded insights."
          );
        }
      } catch {
        if (active) setError("Unable to load membership details right now.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadMembership();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className={styles.card}>
        <p className={styles.pageSubtitle}>Loading your membership status and entitlements...</p>
      </div>
    );
  }

  const access = overview?.access || { effectiveStatus: "free", effectiveTier: "free" };
  const current = overview?.currentMembership || null;
  const planName = current?.membership_plans?.name || "SORA Free Account";
  const events = overview?.events || [];

  return (
    <div>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Membership &amp; Member Insights</h1>
        <p className={styles.pageSubtitle}>
          Your active plan, server-verified entitlements, membership history, and educational guides.
        </p>
      </header>

      {error && (
        <div className={styles.errorBanner} role="alert">
          {error}
        </div>
      )}

      <section className={styles.card} style={{ marginBottom: 20 }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12 }}>
          <div>
            <span className={styles.privateBadge}>
              Status: {String(access.effectiveStatus || "free").toUpperCase()}
            </span>
            <h2 className={styles.cardTitle} style={{ marginTop: 10 }}>
              {planName}
            </h2>
            <p className={styles.muted}>
              {current?.starts_at ? `Started: ${current.starts_at.slice(0, 10)}` : "Default free consumer tier"}
              {current?.expires_at ? ` • Expires: ${current.expires_at.slice(0, 10)}` : ""}
              {current?.revoked_at ? ` • Revoked: ${current.revoked_at.slice(0, 10)}` : ""}
              {current?.source === "admin_grant" ? " • Granted manually by SORA Operations" : ""}
            </p>
            {(access.effectiveStatus === "expired" || access.effectiveStatus === "revoked") && (
              <p style={{ margin: "8px 0 0", fontSize: "0.88rem", color: "#913443", fontWeight: 600 }}>
                {access.effectiveStatus === "expired"
                  ? "Your SORA+ membership has expired. Contact SORA Operations or check Membership Plans for renewal options."
                  : "Your SORA+ membership access was revoked. Your personal health records remain intact and exportable."}
              </p>
            )}
          </div>
          <Link href="/membership/plans" className={styles.secondaryBtn}>
            Compare Plans
          </Link>
        </div>
      </section>

      {/* Server-Gated Premium Insights */}
      <section className={styles.card} style={{ marginBottom: 20 }}>
        <h2 className={styles.cardTitle}>Expanded Cycle &amp; Appointment Insights</h2>
        {insights ? (
          <div>
            <p className={styles.muted} style={{ marginBottom: 14 }}>
              {insights.disclaimer}
            </p>
            <div className={styles.grid}>
              <div className={styles.card}>
                <h3 style={{ margin: "0 0 8px", fontSize: "1rem" }}>Cycle Summary</h3>
                <p className={styles.muted}>
                  Logged cycles: {insights.cycleSummary.totalCyclesLogged}
                  <br />
                  Average cycle interval:{" "}
                  {insights.cycleSummary.averageCycleLengthDays
                    ? `${insights.cycleSummary.averageCycleLengthDays} days`
                    : "Log at least 2 cycles to compute"}
                </p>
              </div>
              <div className={styles.card}>
                <h3 style={{ margin: "0 0 8px", fontSize: "1rem" }}>Appointment Prep Brief</h3>
                <p className={styles.muted}>
                  Active medications: {insights.appointmentPrepSummary.activeMedications.length}
                  <br />
                  Next appointment:{" "}
                  {insights.appointmentPrepSummary.nextAppointment
                    ? `${insights.appointmentPrepSummary.nextAppointment.doctor_or_clinic} (${insights.appointmentPrepSummary.nextAppointment.appointment_at.slice(0, 10)})`
                    : "No upcoming appointment logged"}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ padding: "14px 16px", background: "#fcf6f7", border: "1px solid #ead4da", borderRadius: 12 }}>
            <p style={{ margin: "0 0 10px", fontWeight: 600, color: "#7d293b" }}>
              Member Access Locked ({access.effectiveStatus})
            </p>
            <p className={styles.muted} style={{ margin: "0 0 12px" }}>
              {insightsDeniedMsg}
            </p>
            <Link href="/membership/plans" className={styles.primaryBtn}>
              View SORA+ Membership Details
            </Link>
          </div>
        )}
      </section>

      {/* Learning Guides (Free vs Server-Gated Member Guides) */}
      <section className={styles.card} style={{ marginBottom: 20 }}>
        <h2 className={styles.cardTitle}>Learning Guides</h2>
        <div className={styles.grid}>
          {freeGuides.map((g) => (
            <article key={g.id} className={styles.card}>
              <span className={styles.privateBadge}>Free Guide</span>
              <h3 style={{ margin: "8px 0 6px", fontSize: "1.02rem" }}>{g.title}</h3>
              <p className={styles.muted}>{g.summary}</p>
              <ul style={{ paddingLeft: 18, margin: "10px 0 0", fontSize: "0.88rem" }}>
                {(g.sections || []).map((s) => (
                  <li key={s} style={{ marginBottom: 4 }}>{s}</li>
                ))}
              </ul>
            </article>
          ))}

          {(premiumGuides.length > 0 ? premiumGuides : premiumPreviews).map((g) => (
            <article key={g.id} className={styles.card}>
              <span className={styles.privateBadge}>
                {g.locked ? "Locked • SORA+ Member" : "Unlocked • SORA+ Member"}
              </span>
              <h3 style={{ margin: "8px 0 6px", fontSize: "1.02rem" }}>{g.title}</h3>
              <p className={styles.muted}>{g.summary}</p>
              {g.locked ? (
                <p style={{ marginTop: 10, fontSize: "0.86rem", color: "#7d293b", fontWeight: 600 }}>
                  Locked on server — requires an active SORA+ Membership.
                </p>
              ) : (
                <ul style={{ paddingLeft: 18, margin: "10px 0 0", fontSize: "0.88rem" }}>
                  {(g.sections || []).map((s) => (
                    <li key={s} style={{ marginBottom: 4 }}>{s}</li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      </section>

      {/* Membership History */}
      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Membership History</h2>
        {events.length === 0 ? (
          <p className={styles.muted}>No membership changes recorded yet.</p>
        ) : (
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 10 }}>
            {events.map((ev) => (
              <li
                key={ev.id}
                style={{
                  padding: "10px 12px",
                  border: "1px solid #eadfd7",
                  borderRadius: 10,
                  fontSize: "0.88rem",
                }}
              >
                <strong style={{ textTransform: "capitalize" }}>
                  {String(ev.event_type || "").replace(/_/g, " ")}
                </strong>{" "}
                • {ev.created_at ? ev.created_at.slice(0, 10) : ""} •{" "}
                <span className={styles.muted}>Source: {ev.actor_type}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
