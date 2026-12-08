"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, BookOpen, CalendarCheck, Lock, Sparkles, Unlock } from "lucide-react";
import {
  AlertBanner,
  EmptyState,
  JourneyPageHeader,
  JourneyStatCard,
  LoadingSkeleton,
} from "@/components/journey/JourneyPrimitives";
import styles from "../journey.module.css";

export default function MyJourneyMembershipPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [overview, setOverview] = useState(null);
  const [freeGuides, setFreeGuides] = useState([]);
  const [premiumGuides, setPremiumGuides] = useState([]);
  const [premiumPreviews, setPremiumPreviews] = useState([]);
  const [insights, setInsights] = useState(null);
  const [insightsDeniedMsg, setInsightsDeniedMsg] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError("");
      try {
        const [ovRes, freeRes, premRes, insRes] = await Promise.all([
          fetch("/api/membership/overview"),
          fetch("/api/membership/content?scope=free"),
          fetch("/api/membership/content?scope=premium"),
          fetch("/api/my-journey/premium-insights"),
        ]);

        const ovJson = await ovRes.json();
        const freeJson = await freeRes.json();
        const premJson = await premRes.json();
        const insJson = await insRes.json();

        if (!active) return;

        if (!ovRes.ok) {
          setError(ovJson.error || "Unable to load membership details.");
        } else {
          setOverview(ovJson);
        }

        if (freeRes.ok) {
          setFreeGuides(freeJson.items || []);
        }
        if (premRes.ok) {
          setPremiumGuides(premJson.items || []);
        } else {
          setPremiumPreviews(premJson.previews || []);
        }

        if (insRes.ok) {
          setInsights(insJson.insights || null);
        } else {
          setInsightsDeniedMsg(insJson.error || "SORA+ Membership required.");
        }
      } catch {
        if (active) setError("Network error while loading membership status.");
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        <JourneyPageHeader
          title="SORA+ Membership"
          subtitle="Review your active tier, server-gated insights, learning guides, and membership history."
          breadcrumbs={[{ label: "Overview", href: "/my-journey" }, { label: "Membership" }]}
        />
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  const access = overview?.access || { effectiveStatus: "free", hasPremiumAccess: false };
  const current = overview?.currentMembership;
  const planName = current?.membership_plans?.name || "Free Tier";
  const events = overview?.events || [];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <JourneyPageHeader
        title="SORA+ Membership"
        subtitle="Manage your membership tier, expanded insights, and exclusive learning guides."
        breadcrumbs={[{ label: "Overview", href: "/my-journey" }, { label: "Membership" }]}
        actions={
          <Link href="/membership/plans" className={styles.btnSecondary}>
            Compare Plans
          </Link>
        }
      />

      {error && <AlertBanner type="error" message={error} />}

      <section className={styles.statsGrid}>
        <JourneyStatCard
          label="Current Plan"
          value={planName}
          hint={`Status: ${String(access.effectiveStatus || "free").toUpperCase()}`}
          tone={access.hasPremiumAccess ? "sage" : "rose"}
          icon={<Award size={15} />}
        />
        <JourneyStatCard
          label="Insights Access"
          value={insights ? "Unlocked" : "Locked"}
          hint={insights ? "Expanded cycle & prep summaries active" : "Requires active SORA+ membership"}
          tone={insights ? "sage" : "amber"}
          icon={insights ? <Unlock size={15} /> : <Lock size={15} />}
        />
        <JourneyStatCard
          label="Learning Guides"
          value={freeGuides.length + (premiumGuides.length || premiumPreviews.length)}
          hint={`${freeGuides.length} free • ${premiumGuides.length || premiumPreviews.length} member guides`}
          tone="rose"
          icon={<BookOpen size={15} />}
        />
      </section>

      <section className={styles.card}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "14px" }}>
          <div>
            <span className={styles.privateBadge}>
              Status: {String(access.effectiveStatus || "free").toUpperCase()}
            </span>
            <h2 className={styles.cardTitle} style={{ marginTop: "10px", marginBottom: "6px" }}>
              {planName}
            </h2>
            <p className={styles.muted} style={{ margin: 0 }}>
              {current?.starts_at ? `Started: ${current.starts_at.slice(0, 10)}` : "Default free consumer tier"}
              {current?.expires_at ? ` • Expires: ${current.expires_at.slice(0, 10)}` : ""}
              {current?.revoked_at ? ` • Revoked: ${current.revoked_at.slice(0, 10)}` : ""}
              {current?.source === "admin_grant" ? " • Granted manually by SORA Operations" : ""}
            </p>
            {(access.effectiveStatus === "expired" || access.effectiveStatus === "revoked") && (
              <p style={{ margin: "10px 0 0", fontSize: "0.88rem", color: "#913443", fontWeight: 600 }}>
                {access.effectiveStatus === "expired"
                  ? "Your SORA+ membership has expired. Contact SORA Operations or check Membership Plans for renewal options."
                  : "Your SORA+ membership access was revoked. Your personal health records remain intact and exportable."}
              </p>
            )}
          </div>
          <Link href="/membership/plans" className={styles.btnPrimary}>
            <Sparkles size={15} /> {access.hasPremiumAccess ? "View Membership Plans" : "Explore SORA+ Plans"}
          </Link>
        </div>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Expanded Cycle &amp; Appointment Insights</h2>
        {insights ? (
          <div>
            <p className={styles.muted} style={{ marginBottom: "14px" }}>
              {insights.disclaimer}
            </p>
            <div className={styles.twoColGrid}>
              <div className={styles.softCard}>
                <h3 style={{ margin: "0 0 8px", fontSize: "1rem", color: "#3C1628" }}>Cycle Summary</h3>
                <p className={styles.muted} style={{ margin: 0, lineHeight: 1.6 }}>
                  Logged cycles: <strong>{insights.cycleSummary.totalCyclesLogged}</strong>
                  <br />
                  Average cycle interval:{" "}
                  <strong>
                    {insights.cycleSummary.averageCycleLengthDays
                      ? `${insights.cycleSummary.averageCycleLengthDays} days`
                      : "Log at least 2 cycles to compute"}
                  </strong>
                </p>
              </div>
              <div className={styles.softCard}>
                <h3 style={{ margin: "0 0 8px", fontSize: "1rem", color: "#3C1628", display: "flex", alignItems: "center", gap: "6px" }}>
                  <CalendarCheck size={16} /> Appointment Prep Brief
                </h3>
                <p className={styles.muted} style={{ margin: 0, lineHeight: 1.6 }}>
                  Active medications: <strong>{insights.appointmentPrepSummary.activeMedications.length}</strong>
                  <br />
                  Next appointment:{" "}
                  <strong>
                    {insights.appointmentPrepSummary.nextAppointment
                      ? `${insights.appointmentPrepSummary.nextAppointment.doctor_or_clinic} (${insights.appointmentPrepSummary.nextAppointment.appointment_at.slice(0, 10)})`
                      : "No upcoming appointment logged"}
                  </strong>
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ padding: "16px 18px", background: "#fcf6f7", border: "1px solid #ead4da", borderRadius: "14px" }}>
            <p style={{ margin: "0 0 8px", fontWeight: 700, color: "#7d293b", display: "flex", alignItems: "center", gap: "8px" }}>
              <Lock size={15} /> Member Access Locked ({access.effectiveStatus})
            </p>
            <p className={styles.muted} style={{ margin: "0 0 14px" }}>
              {insightsDeniedMsg}
            </p>
            <Link href="/membership/plans" className={styles.btnPrimary}>
              View SORA+ Membership Details
            </Link>
          </div>
        )}
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Learning Guides</h2>
        <div className={styles.twoColGrid}>
          {freeGuides.map((g) => (
            <article key={g.id} className={styles.softCard}>
              <span className={styles.privateBadge}>Free Guide</span>
              <h3 style={{ margin: "10px 0 6px", fontSize: "1.04rem", color: "#3C1628" }}>{g.title}</h3>
              <p className={styles.muted} style={{ margin: 0 }}>{g.summary}</p>
              <ul style={{ paddingLeft: "18px", margin: "12px 0 0", fontSize: "0.88rem", color: "#4D4044" }}>
                {(g.sections || []).map((s) => (
                  <li key={s} style={{ marginBottom: "4px" }}>{s}</li>
                ))}
              </ul>
            </article>
          ))}

          {(premiumGuides.length > 0 ? premiumGuides : premiumPreviews).map((g) => (
            <article key={g.id} className={styles.softCard}>
              <span className={styles.privateBadge}>
                {g.locked ? "Locked • SORA+ Member" : "Unlocked • SORA+ Member"}
              </span>
              <h3 style={{ margin: "10px 0 6px", fontSize: "1.04rem", color: "#3C1628" }}>{g.title}</h3>
              <p className={styles.muted} style={{ margin: 0 }}>{g.summary}</p>
              {g.locked ? (
                <p style={{ marginTop: "12px", fontSize: "0.86rem", color: "#7d293b", fontWeight: 600 }}>
                  Locked on server — requires an active SORA+ Membership.
                </p>
              ) : (
                <ul style={{ paddingLeft: "18px", margin: "12px 0 0", fontSize: "0.88rem", color: "#4D4044" }}>
                  {(g.sections || []).map((s) => (
                    <li key={s} style={{ marginBottom: "4px" }}>{s}</li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Membership History</h2>
        {events.length === 0 ? (
          <EmptyState
            icon={<Award size={20} />}
            title="No Membership Events Yet"
            description="Plan activations, renewals, or status updates will appear here."
          />
        ) : (
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "10px" }}>
            {events.map((ev) => (
              <li
                key={ev.id}
                style={{
                  padding: "12px 14px",
                  border: "1px solid #eadfd7",
                  borderRadius: "12px",
                  fontSize: "0.88rem",
                  background: "#FDFBF8",
                }}
              >
                <strong style={{ textTransform: "capitalize", color: "#3C1628" }}>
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
