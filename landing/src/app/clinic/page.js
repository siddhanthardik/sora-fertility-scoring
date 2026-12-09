"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Users, Clock, CalendarCheck, Hourglass, ArrowRight } from "lucide-react";
import styles from "./clinic.module.css";
import LeadDetailsModal from "../components/LeadDetailsModal";

function formatShortDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function formatSlotDateTime(iso, tz = "Asia/Kolkata") {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: tz,
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(d);
  } catch {
    return d.toLocaleString();
  }
}

export default function ClinicDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [clinicName, setClinicName] = useState("");
  const [summary, setSummary] = useState({
    totalLeads: 0,
    newLeads: 0,
    upcomingAppointments: 0,
    pendingAppointments: 0,
  });
  const [recentLeads, setRecentLeads] = useState([]);
  const [upcomingAppointments, setUpcomingAppointments] = useState([]);
  const [careUnavailable, setCareUnavailable] = useState(false);
  const [careNotLinked, setCareNotLinked] = useState(false);
  const [selectedLead, setSelectedLead] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/clinic/dashboard");
        if (!active) return;
        if (!res.ok) {
          setError("Unable to load clinic dashboard data right now.");
          return;
        }
        const data = await res.json();
        if (data.clinic?.owner_name || data.clinic?.name) {
          const fullName = data.clinic.owner_name || data.clinic.name;
          const parts = fullName.trim().split(" ");
          let displayName = parts[0];
          if ((displayName.toLowerCase() === "dr." || displayName.toLowerCase() === "dr") && parts.length > 1) {
            displayName = `${parts[0]} ${parts[1]}`;
          }
          setClinicName(displayName);
        }
        setSummary(
          data.summary || {
            totalLeads: 0,
            newLeads: 0,
            upcomingAppointments: 0,
            pendingAppointments: 0,
          }
        );
        setRecentLeads(data.recentLeads || []);
        setUpcomingAppointments(data.upcomingAppointments || []);
        setCareUnavailable(Boolean(data.careUnavailable));
        setCareNotLinked(Boolean(data.careNotLinked));
      } catch (err) {
        console.error(err);
        if (active) setError("Unable to load clinic dashboard data right now.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className={styles.dashboardContainer}>
      <div className={styles.header}>
        <h1>Welcome{clinicName ? `, ${clinicName}` : ""}</h1>
        <p>Overview of patient enquiries, consultations, and clinic activity.</p>
      </div>

      {error && (
        <div
          style={{
            marginBottom: "1.5rem",
            padding: "0.9rem 1.15rem",
            borderRadius: "12px",
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#991b1b",
            fontSize: "0.9rem",
          }}
        >
          {error}
        </div>
      )}

      {/* Four Compact Summary Cards */}
      <div
        className={styles.kpiGrid}
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "1rem" }}
      >
        <div className={styles.kpiCard} style={{ padding: "1.25rem" }}>
          <div className={`${styles.iconWrapper} ${styles.iconBlue}`} style={{ width: 40, height: 40, marginBottom: "0.75rem" }}>
            <Users size={20} />
          </div>
          <p className={styles.kpiLabel}>Total Leads</p>
          <h3 className={styles.kpiValue}>{loading ? "—" : summary.totalLeads}</h3>
        </div>

        <div className={styles.kpiCard} style={{ padding: "1.25rem" }}>
          <div className={`${styles.iconWrapper} ${styles.iconAmber}`} style={{ width: 40, height: 40, marginBottom: "0.75rem" }}>
            <Clock size={20} />
          </div>
          <p className={styles.kpiLabel}>New / Uncontacted Leads</p>
          <h3 className={styles.kpiValue}>{loading ? "—" : summary.newLeads}</h3>
        </div>

        <div className={styles.kpiCard} style={{ padding: "1.25rem" }}>
          <div className={`${styles.iconWrapper} ${styles.iconBlue}`} style={{ width: 40, height: 40, marginBottom: "0.75rem", background: "#eef5f1", color: "#5e7c6b" }}>
            <CalendarCheck size={20} />
          </div>
          <p className={styles.kpiLabel}>Upcoming Appointments</p>
          <h3 className={styles.kpiValue}>{loading ? "—" : summary.upcomingAppointments}</h3>
        </div>

        <div className={styles.kpiCard} style={{ padding: "1.25rem" }}>
          <div className={`${styles.iconWrapper} ${styles.iconAmber}`} style={{ width: 40, height: 40, marginBottom: "0.75rem" }}>
            <Hourglass size={20} />
          </div>
          <p className={styles.kpiLabel}>Pending Appointments</p>
          <h3 className={styles.kpiValue}>{loading ? "—" : summary.pendingAppointments}</h3>
        </div>
      </div>

      {/* Recent Leads */}
      <div className={styles.tableContainer} style={{ marginBottom: "1.75rem" }}>
        <div className={styles.tableHeader}>
          <div>
            <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 600, color: "#242124" }}>
              Recent Leads
            </h2>
          </div>
          <Link
            href="/clinic/leads"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.35rem",
              fontSize: "0.85rem",
              fontWeight: 600,
              color: "#b85d6f",
              textDecoration: "none",
            }}
          >
            View all leads <ArrowRight size={15} />
          </Link>
        </div>

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Patient</th>
                <th>Date</th>
                <th>Risk Band</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5" className={styles.emptyState}>
                    Loading recent leads...
                  </td>
                </tr>
              ) : recentLeads.length === 0 ? (
                <tr>
                  <td colSpan="5" className={styles.emptyState}>
                    No leads recorded yet.
                  </td>
                </tr>
              ) : (
                recentLeads.map((lead) => (
                  <tr key={lead.id}>
                    <td>
                      <div className={styles.patientName}>{lead.name}</div>
                      <div className={styles.patientContact}>{lead.email}</div>
                    </td>
                    <td>{formatShortDate(lead.created_at)}</td>
                    <td>
                      <span
                        className={`${styles.badge} ${
                          lead.triage_tier === "high"
                            ? styles.badgeHigh
                            : lead.triage_tier === "medium"
                              ? styles.badgeMedium
                              : styles.badgeLow
                        }`}
                      >
                        {lead.triage_tier || "pending"}
                      </span>
                    </td>
                    <td style={{ textTransform: "capitalize" }}>
                      {(lead.status || "new").replace(/_/g, " ")}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button
                        type="button"
                        onClick={() => setSelectedLead(lead)}
                        className={styles.actionBtn}
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Upcoming Appointments */}
      <div className={styles.tableContainer}>
        <div className={styles.tableHeader}>
          <div>
            <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 600, color: "#242124" }}>
              Upcoming Appointments
            </h2>
          </div>
          <Link
            href="/clinic/appointments"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.35rem",
              fontSize: "0.85rem",
              fontWeight: 600,
              color: "#b85d6f",
              textDecoration: "none",
            }}
          >
            Manage appointments <ArrowRight size={15} />
          </Link>
        </div>

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Patient</th>
                <th>Clinician</th>
                <th>Date &amp; Time</th>
                <th>Consultation Mode</th>
                <th>Booking Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5" className={styles.emptyState}>
                    Loading upcoming appointments...
                  </td>
                </tr>
              ) : careUnavailable ? (
                <tr>
                  <td colSpan="5" className={styles.emptyState}>
                    Care Booking appointments will appear here once the Phase 10 booking database migration is active.
                  </td>
                </tr>
              ) : careNotLinked ? (
                <tr>
                  <td colSpan="5" className={styles.emptyState}>
                    No Care Booking clinic profile is linked to this account yet.
                  </td>
                </tr>
              ) : upcomingAppointments.length === 0 ? (
                <tr>
                  <td colSpan="5" className={styles.emptyState}>
                    No upcoming consultation appointments scheduled.
                  </td>
                </tr>
              ) : (
                upcomingAppointments.map((appt) => (
                  <tr key={appt.id}>
                    <td>
                      <div className={styles.patientName}>{appt.patientName}</div>
                      <div className={styles.patientContact}>{appt.bookingRef}</div>
                    </td>
                    <td>{appt.clinician?.displayName || "Assigned Clinician"}</td>
                    <td>{formatSlotDateTime(appt.slotStartAt, appt.clinicianTimezone)}</td>
                    <td style={{ textTransform: "capitalize" }}>
                      {appt.consultationMode === "in_person" ? "In-Person" : "Online"}
                    </td>
                    <td>
                      <span
                        className={styles.badge}
                        style={{
                          background:
                            appt.displayStatus?.key === "confirmed"
                              ? "#eef5f1"
                              : appt.displayStatus?.key === "awaiting_payment"
                                ? "#fffbeb"
                                : "#f3f4f6",
                          color:
                            appt.displayStatus?.key === "confirmed"
                              ? "#3f5b4c"
                              : appt.displayStatus?.key === "awaiting_payment"
                                ? "#b45309"
                                : "#4b5563",
                        }}
                      >
                        {appt.displayStatus?.label || appt.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedLead && <LeadDetailsModal lead={selectedLead} onClose={() => setSelectedLead(null)} />}
    </div>
  );
}
