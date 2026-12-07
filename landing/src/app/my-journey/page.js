import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  FileText,
  Lock,
  Plus,
} from "lucide-react";
import {
  createConsumerAuthedClient,
  getConsumerSession,
} from "@/lib/consumer-auth";
import { buildJourneyTimeline } from "@/lib/journey/validation";
import styles from "./journey.module.css";

export const revalidate = 0;

export default async function MyJourneyOverviewPage() {
  const { user, accessToken } = await getConsumerSession();
  if (!user || !accessToken) {
    redirect("/my-account/login");
  }

  const client = createConsumerAuthedClient(accessToken);
  const [profileRes, cyclesRes, journalRes, medsRes, docsRes, apptsRes] =
    await Promise.all([
      client.from("consumer_profiles").select("*").eq("user_id", user.id).maybeSingle(),
      client
        .from("cycle_records")
        .select("*")
        .eq("user_id", user.id)
        .order("period_start", { ascending: false })
        .limit(3),
      client
        .from("daily_journal_entries")
        .select("*")
        .eq("user_id", user.id)
        .order("entry_date", { ascending: false })
        .limit(3),
      client
        .from("medication_records")
        .select("*")
        .eq("user_id", user.id)
        .order("start_date", { ascending: false })
        .limit(3),
      client
        .from("health_documents")
        .select("id, file_name, document_type, document_date, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(3),
      client
        .from("consumer_appointments")
        .select("*")
        .eq("user_id", user.id)
        .order("appointment_at", { ascending: true })
        .limit(3),
    ]);

  const profile = profileRes.data;
  const cycles = cyclesRes.data || [];
  const journal = journalRes.data || [];
  const medications = medsRes.data || [];
  const documents = docsRes.data || [];
  const appointments = apptsRes.data || [];
  const timeline = buildJourneyTimeline({
    cycles,
    journal,
    medications,
    documents,
    appointments,
  }).slice(0, 5);

  const greetingName =
    profile?.display_name || user.user_metadata?.display_name || "there";
  const latestCycle = cycles[0] || null;
  const nextAppointment = appointments[0] || null;

  return (
    <div>
      <header className={styles.overviewHeaderRow}>
        <div>
          <h1 className={styles.pageTitle}>Good morning, {greetingName}</h1>
          <p className={styles.pageSubtitle}>
            Your private fertility record — organised in one calm space
          </p>
        </div>
        <Link href="/my-journey/cycle" className={styles.overviewCtaBtn}>
          <Plus size={16} aria-hidden="true" />
          <span>Log Cycle or Note</span>
        </Link>
      </header>

      <div className={styles.overviewTopGrid}>
        {/* LEFT CARD: CURRENT CYCLE & RECENT LOGS */}
        <section className={styles.card} style={{ marginBottom: 0 }}>
          <div className={styles.cardTitle}>
            <span>Current Cycle &amp; Recent Logs</span>
            <span className={styles.overviewStatusPill}>
              {latestCycle ? "Active Record" : "Ready to Log"}
            </span>
          </div>

          <div className={styles.cycleSummaryStrip}>
            <div>
              <span className={styles.cycleSummaryLabel}>Last Period Start</span>
              <span className={styles.cycleSummaryVal}>
                {latestCycle?.period_start || "Not logged"}
              </span>
            </div>
            <div>
              <span className={styles.cycleSummaryLabel}>Flow / Status</span>
              <span className={styles.cycleSummaryVal}>
                {latestCycle?.flow_intensity || "—"}
              </span>
            </div>
            <div>
              <span className={styles.cycleSummaryLabel}>Cycles Logged</span>
              <span className={styles.cycleSummaryVal}>{cycles.length}</span>
            </div>
          </div>

          <div className={styles.sectionSubHeader}>
            <span>Recent Daily Journal Check-Ins</span>
            <Link href="/my-journey/journal" className={styles.sectionTextLink}>
              Write entry
            </Link>
          </div>

          {journal.length > 0 ? (
            journal.map((j) => (
              <div key={j.id} className={styles.overviewJournalRow}>
                <div className={styles.overviewJournalTop}>
                  <strong style={{ fontSize: "0.86rem" }}>{j.entry_date}</strong>
                  {j.mood && <span className={styles.overviewChip}>{j.mood}</span>}
                </div>
                <div style={{ fontSize: "0.86rem", color: "#5c5658", lineHeight: 1.5 }}>
                  {j.notes || (j.energy_level ? `Energy level: ${j.energy_level}/5` : "Daily check-in recorded")}
                </div>
              </div>
            ))
          ) : (
            <p className={styles.emptyText} style={{ padding: "10px 0" }}>
              No journal check-ins yet. Record how you feel today and any personal observations.
            </p>
          )}

          <Link href="/my-journey/cycle" className={styles.overviewCardFooterLink}>
            <span>Open Cycle Records</span>
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </section>

        {/* RIGHT CARD: UPCOMING & ACTIVE CARE */}
        <section className={styles.card} style={{ marginBottom: 0 }}>
          <div className={styles.cardTitle}>
            <span>Upcoming &amp; Active Care</span>
          </div>

          <div className={styles.overviewCareGroup}>
            <div className={styles.sectionSubHeader}>
              <span>Next Appointment</span>
              <Link href="/my-journey/appointments" className={styles.sectionTextLink}>
                View all
              </Link>
            </div>
            {nextAppointment ? (
              <div className={styles.overviewAppointmentBox}>
                <CalendarDays size={17} color="#b85d6f" style={{ flexShrink: 0, marginTop: "2px" }} aria-hidden="true" />
                <div>
                  <strong style={{ fontSize: "0.9rem", display: "block" }}>
                    {nextAppointment.doctor_or_clinic}
                  </strong>
                  <span style={{ fontSize: "0.8rem", color: "#5c5658" }}>
                    {new Date(nextAppointment.appointment_at).toLocaleString()} • {nextAppointment.status}
                  </span>
                </div>
              </div>
            ) : (
              <p className={styles.emptyText} style={{ padding: "4px 0" }}>
                No appointments scheduled yet.
              </p>
            )}
          </div>

          <div className={styles.overviewCareGroup}>
            <div className={styles.sectionSubHeader}>
              <span>Active Medications</span>
              <Link href="/my-journey/medications" className={styles.sectionTextLink}>
                Manage
              </Link>
            </div>
            {medications.length > 0 ? (
              medications.map((m) => (
                <div key={m.id} className={styles.overviewMedRow}>
                  <strong>{m.medication_name}</strong>
                  <span style={{ color: "#5c5658", fontSize: "0.82rem" }}>
                    {m.dosage_text || m.status}
                  </span>
                </div>
              ))
            ) : (
              <p className={styles.emptyText} style={{ padding: "4px 0" }}>
                No medications logged yet.
              </p>
            )}
          </div>

          <div className={styles.overviewCareGroup}>
            <div className={styles.sectionSubHeader}>
              <span>Document Vault</span>
              <Link href="/my-journey/reports" className={styles.sectionTextLink}>
                Open vault
              </Link>
            </div>
            {documents.length > 0 ? (
              documents.map((d) => (
                <div key={d.id} className={styles.overviewDocRow}>
                  <FileText size={15} color="#5c5658" aria-hidden="true" />
                  <span>{d.file_name}</span>
                </div>
              ))
            ) : (
              <p className={styles.emptyText} style={{ padding: "4px 0" }}>
                Your private document vault is empty.
              </p>
            )}
          </div>
        </section>
      </div>

      {/* CHRONOLOGICAL JOURNEY TIMELINE */}
      <section className={styles.card}>
        <div className={styles.cardTitle}>
          <span>Chronological Journey Timeline</span>
          <Link href="/my-journey/timeline" className={styles.sectionTextLink}>
            Full history →
          </Link>
        </div>

        {timeline.length > 0 ? (
          timeline.map((item) => (
            <div key={item.id} className={styles.overviewTimelineRow}>
              <div>
                <span style={{ color: "#7d7678", fontSize: "0.8rem", marginRight: "10px" }}>
                  {item.date}
                </span>
                <strong style={{ fontSize: "0.9rem" }}>{item.title}</strong>
              </div>
              <span style={{ color: "#5c5658", fontSize: "0.8rem" }}>{item.subtitle}</span>
            </div>
          ))
        ) : (
          <p className={styles.emptyText}>
            Your chronological timeline will appear automatically as you add cycle dates, journal notes, medications, documents, or appointments.
          </p>
        )}
      </section>

      {/* ACCOUNT & PRIVACY STATUS BAR */}
      <div className={styles.overviewFooterBar}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
          <Lock size={15} aria-hidden="true" />
          <span>Private &amp; Encrypted • SORA does not diagnose or replace your clinician</span>
        </span>
        <Link href="/my-journey/membership" className={styles.sectionTextLink}>
          Manage Membership →
        </Link>
      </div>
    </div>
  );
}
