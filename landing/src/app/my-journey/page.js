import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CalendarDays,
  Clock,
  FolderLock,
  NotebookPen,
  Pill,
  Stethoscope,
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

  return (
    <div>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Welcome back, {greetingName}</h1>
        <p className={styles.pageSubtitle}>
          Your private personal fertility journey workspace. Everything you record here stays visible only to you.
        </p>
      </header>

      <div className={styles.noticeBanner}>
        <strong>Personal Record Notice:</strong> SORA helps you organise cycle dates, daily notes, medications you enter, and medical documents. SORA does not diagnose conditions, prescribe medicines, or replace your clinician.
      </div>

      <div className={styles.grid2}>
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
              <CalendarDays size={18} color="#b85d6f" /> Cycle Overview
            </span>
            <Link href="/my-journey/cycle" className={styles.btnSecondary}>
              Manage
            </Link>
          </h2>
          {cycles.length > 0 ? (
            cycles.map((c) => (
              <div key={c.id} className={styles.listItem}>
                <div>
                  <strong>{c.period_start}</strong>
                  <div style={{ fontSize: "0.84rem", color: "#5c5658" }}>
                    {c.period_end ? `Ended ${c.period_end}` : "End date not set"}
                    {c.flow_intensity ? ` • ${c.flow_intensity}` : ""}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <p className={styles.emptyText}>
              No cycle records yet. Log your most recent period start date to begin your private cycle history.
            </p>
          )}
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
              <NotebookPen size={18} color="#b85d6f" /> Recent Journal Entries
            </span>
            <Link href="/my-journey/journal" className={styles.btnSecondary}>
              Write Entry
            </Link>
          </h2>
          {journal.length > 0 ? (
            journal.map((j) => (
              <div key={j.id} className={styles.listItem}>
                <div>
                  <strong>{j.entry_date}</strong>
                  <div style={{ fontSize: "0.84rem", color: "#5c5658" }}>
                    {j.mood ? `Mood: ${j.mood}` : "Daily check-in"}
                    {j.energy_level ? ` • Energy: ${j.energy_level}/5` : ""}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <p className={styles.emptyText}>
              No journal entries yet. Record how you feel today, energy levels, and any personal observations.
            </p>
          )}
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
              <Pill size={18} color="#5e7c6b" /> Medications
            </span>
            <Link href="/my-journey/medications" className={styles.btnSecondary}>
              View All
            </Link>
          </h2>
          {medications.length > 0 ? (
            medications.map((m) => (
              <div key={m.id} className={styles.listItem}>
                <div>
                  <strong>{m.medication_name}</strong>
                  <div style={{ fontSize: "0.84rem", color: "#5c5658" }}>
                    {m.dosage_text || "No dosage entered"} • {m.status}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <p className={styles.emptyText}>
              No medications logged yet. Keep a personal list of supplements or prescribed medications you want to track.
            </p>
          )}
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
              <FolderLock size={18} color="#5e7c6b" /> Recent Documents
            </span>
            <Link href="/my-journey/reports" className={styles.btnSecondary}>
              Open Vault
            </Link>
          </h2>
          {documents.length > 0 ? (
            documents.map((d) => (
              <div key={d.id} className={styles.listItem}>
                <div>
                  <strong>{d.file_name}</strong>
                  <div style={{ fontSize: "0.84rem", color: "#5c5658" }}>
                    {d.document_type.replace(/_/g, " ")}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <p className={styles.emptyText}>
              Your private document vault is empty. Upload lab reports, ultrasound summaries, or clinic notes securely.
            </p>
          )}
        </section>
      </div>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
            <Stethoscope size={18} color="#b85d6f" /> Upcoming Appointments
          </span>
          <Link href="/my-journey/appointments" className={styles.btnSecondary}>
            Manage
          </Link>
        </h2>
        {appointments.length > 0 ? (
          appointments.map((a) => (
            <div key={a.id} className={styles.listItem}>
              <div>
                <strong>{a.doctor_or_clinic}</strong>
                <div style={{ fontSize: "0.84rem", color: "#5c5658" }}>
                  {new Date(a.appointment_at).toLocaleString()} • {a.status}
                </div>
              </div>
            </div>
          ))
        ) : (
          <p className={styles.emptyText}>
            No appointments scheduled. Add upcoming consultations and questions you want to ask your specialist.
          </p>
        )}
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
            <Clock size={18} color="#5e7c6b" /> Personal Timeline
          </span>
          <Link href="/my-journey/timeline" className={styles.btnSecondary}>
            Full Timeline
          </Link>
        </h2>
        {timeline.length > 0 ? (
          timeline.map((item) => (
            <div key={item.id} className={styles.listItem}>
              <div>
                <strong>{item.title}</strong>
                <div style={{ fontSize: "0.84rem", color: "#5c5658" }}>
                  {item.date} • {item.subtitle}
                </div>
              </div>
            </div>
          ))
        ) : (
          <p className={styles.emptyText}>
            Your chronological timeline will appear automatically as you add cycle dates, journal notes, medications, documents, or appointments.
          </p>
        )}
      </section>
    </div>
  );
}
