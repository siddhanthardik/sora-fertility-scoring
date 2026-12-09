"use client";

import { useState, useEffect } from "react";
import { Download, Search, Activity, Users, Clock } from "lucide-react";
import styles from "../clinic.module.css";
import LeadDetailsModal from "../../components/LeadDetailsModal";

export default function ClinicLeadsPage() {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedLead, setSelectedLead] = useState(null);
  const itemsPerPage = 10;

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const leadsRes = await fetch("/api/clinic/leads");
        if (!active) return;

        if (leadsRes.ok) {
          const data = await leadsRes.json();
          setLeads(data.leads || []);
        } else {
          setError("Unable to load patient leads right now.");
        }
      } catch (err) {
        console.error(err);
        if (active) setError("Unable to load patient leads right now.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const updateStatus = async (assessmentId, status) => {
    try {
      await fetch("/api/clinic/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assessmentId, status }),
      });
      const res = await fetch("/api/clinic/leads");
      if (res.ok) {
        const data = await res.json();
        setLeads(data.leads || []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSearch = (e) => {
    setSearchQuery(e.target.value);
    setCurrentPage(1);
  };

  const filteredLeads = leads.filter(
    (lead) =>
      (lead.name && lead.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (lead.email && lead.email.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const totalPages = Math.ceil(filteredLeads.length / itemsPerPage) || 1;
  const paginatedLeads = filteredLeads.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return (
    <div className={styles.dashboardContainer}>
      <div className={styles.header}>
        <h1>Leads</h1>
        <p>Manage incoming patient assessment enquiries and follow-up status.</p>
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

      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <div className={`${styles.iconWrapper} ${styles.iconBlue}`}>
            <Users size={22} />
          </div>
          <p className={styles.kpiLabel}>Total Leads</p>
          <h3 className={styles.kpiValue}>{leads.length}</h3>
        </div>

        <div className={styles.kpiCard}>
          <div className={`${styles.iconWrapper} ${styles.iconAmber}`}>
            <Clock size={22} />
          </div>
          <p className={styles.kpiLabel}>New / Uncontacted</p>
          <h3 className={styles.kpiValue}>{leads.filter((l) => (l.status || "new") === "new").length}</h3>
        </div>

        <div className={styles.kpiCard}>
          <div className={`${styles.iconWrapper} ${styles.iconRed}`}>
            <Activity size={22} />
          </div>
          <p className={styles.kpiLabel}>High Risk Patients</p>
          <h3 className={styles.kpiValue}>{leads.filter((l) => l.triage_tier === "high").length}</h3>
        </div>
      </div>

      <div className={styles.tableContainer}>
        <div className={styles.tableHeader}>
          <div className={styles.searchWrapper}>
            <Search className={styles.searchIcon} size={18} />
            <input
              type="text"
              placeholder="Search leads..."
              className={styles.searchInput}
              value={searchQuery}
              onChange={handleSearch}
            />
          </div>
        </div>

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Date</th>
                <th>Patient</th>
                <th>Risk Band</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5" className={styles.emptyState}>
                    Loading leads...
                  </td>
                </tr>
              ) : paginatedLeads.length === 0 ? (
                <tr>
                  <td colSpan="5" className={styles.emptyState}>
                    No leads found.
                  </td>
                </tr>
              ) : (
                paginatedLeads.map((lead) => (
                  <tr key={lead.id} onClick={() => setSelectedLead(lead)} style={{ cursor: "pointer" }}>
                    <td>{new Date(lead.created_at).toLocaleDateString()}</td>
                    <td>
                      <div className={styles.patientName}>{lead.name}</div>
                      <div className={styles.patientContact}>{lead.email}</div>
                      <div className={styles.patientContact}>{lead.phone}</div>
                    </td>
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
                    <td onClick={(e) => e.stopPropagation()}>
                      <select
                        value={lead.status || "new"}
                        onChange={(e) => updateStatus(lead.id, e.target.value)}
                        className={styles.statusSelect}
                      >
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="consultation_booked">Consultation Booked</option>
                        <option value="archived">Archived</option>
                      </select>
                    </td>
                    <td style={{ textAlign: "right" }} onClick={(e) => e.stopPropagation()}>
                      {lead.pdf_url ? (
                        <a
                          href={lead.pdf_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.actionBtn}
                        >
                          <Download size={16} /> PDF Report
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSelectedLead(lead)}
                          className={styles.actionBtn}
                        >
                          View Details
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {!loading && filteredLeads.length > 0 && (
          <div className={styles.pagination}>
            <div className={styles.paginationInfo}>
              Showing <span>{(currentPage - 1) * itemsPerPage + 1}</span> to{" "}
              <span>{Math.min(currentPage * itemsPerPage, filteredLeads.length)}</span> of{" "}
              <span>{filteredLeads.length}</span> leads
            </div>
            <div className={styles.paginationControls}>
              <button
                className={styles.pageBtn}
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
              >
                Previous
              </button>

              {Array.from({ length: totalPages }).map((_, idx) => {
                const page = idx + 1;
                if (
                  page === 1 ||
                  page === totalPages ||
                  (page >= currentPage - 1 && page <= currentPage + 1)
                ) {
                  return (
                    <button
                      key={page}
                      className={`${styles.pageBtn} ${currentPage === page ? styles.pageBtnActive : ""}`}
                      onClick={() => setCurrentPage(page)}
                    >
                      {page}
                    </button>
                  );
                }
                if (page === currentPage - 2 || page === currentPage + 2) {
                  return (
                    <span key={page} style={{ padding: "0.375rem", color: "#94a3b8" }}>
                      ...
                    </span>
                  );
                }
                return null;
              })}

              <button
                className={styles.pageBtn}
                onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {selectedLead && <LeadDetailsModal lead={selectedLead} onClose={() => setSelectedLead(null)} />}
    </div>
  );
}
