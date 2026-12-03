import { redirect } from "next/navigation";
import {
  createConsumerAuthedClient,
  getConsumerSession,
} from "@/lib/consumer-auth";
import { buildJourneyTimeline } from "@/lib/journey/validation";
import styles from "../journey.module.css";

export const revalidate = 0;

export default async function TimelinePage() {
  const { user, accessToken } = await getConsumerSession();
  if (!user || !accessToken) {
    redirect("/my-account/login");
  }

  const client = createConsumerAuthedClient(accessToken);
  const [cyclesRes, journalRes, medsRes, docsRes, apptsRes] = await Promise.all([
    client.from("cycle_records").select("*").eq("user_id", user.id),
    client.from("daily_journal_entries").select("*").eq("user_id", user.id),
    client.from("medication_records").select("*").eq("user_id", user.id),
    client.from("health_documents").select("id, file_name, document_type, document_date, notes, created_at").eq("user_id", user.id),
    client.from("consumer_appointments").select("*").eq("user_id", user.id),
  ]);

  const timeline = buildJourneyTimeline({
    cycles: cyclesRes.data || [],
    journal: journalRes.data || [],
    medications: medsRes.data || [],
    documents: docsRes.data || [],
    appointments: apptsRes.data || [],
  });

  return (
    <div>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Personal Journey Timeline</h1>
        <p className={styles.pageSubtitle}>
          A chronological view of your own cycle logs, journal entries, medications, documents, and appointments.
        </p>
      </header>

      <section className={styles.card}>
        {timeline.length === 0 ? (
          <p className={styles.emptyText}>
            Your timeline is empty. Add your first cycle record, daily check-in, medication, document, or appointment to see it here.
          </p>
        ) : (
          timeline.map((item) => (
            <div key={item.id} className={styles.listItem}>
              <div>
                <div style={{ fontSize: "0.78rem", fontWeight: 700, textTransform: "uppercase", color: "#5e7c6b" }}>
                  {item.date} • {item.type}
                </div>
                <strong>{item.title}</strong>
                <div style={{ fontSize: "0.86rem", color: "#5c5658" }}>{item.subtitle}</div>
                {item.detail && <div style={{ fontSize: "0.86rem", marginTop: "4px" }}>{item.detail}</div>}
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
