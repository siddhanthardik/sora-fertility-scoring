"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Trash2 } from "lucide-react";
import styles from "../journey.module.css";

export default function AccountSettingsPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [confirmDeleteText, setConfirmDeleteText] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    async function loadProfile() {
      try {
        const res = await fetch("/api/my-journey/profile");
        const data = await res.json();
        if (res.ok && data.success) {
          setEmail(data.email || "");
          setDisplayName(data.profile?.display_name || "");
          setTimezone(data.profile?.timezone || "Asia/Kolkata");
        }
      } catch {
        setError("Unable to load profile settings.");
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const res = await fetch("/api/my-journey/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ display_name: displayName, timezone }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Update failed.");
      setMessage("Profile settings saved.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    if (deleting) return;
    setError("");
    setDeleting(true);
    try {
      const res = await fetch("/api/my-journey/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmationText: confirmDeleteText }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Deletion failed.");
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err.message);
      setDeleting(false);
    }
  };

  return (
    <div>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Account &amp; Privacy Settings</h1>
        <p className={styles.pageSubtitle}>
          Manage your profile, export a copy of your personal data, or permanently delete your account.
        </p>
      </header>

      {error && <div className={styles.errorBanner} role="alert">{error}</div>}
      {message && <div className={styles.noticeBanner} role="status">{message}</div>}

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Profile Preferences</h2>
        {loading ? (
          <p className={styles.emptyText}>Loading profile...</p>
        ) : (
          <form onSubmit={handleSave}>
            <div className={styles.formRow}>
              <div>
                <label className={styles.label}>Account Email</label>
                <input type="email" disabled value={email} className={styles.input} />
              </div>
              <div>
                <label htmlFor="displayName" className={styles.label}>Display Name</label>
                <input id="displayName" type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)} className={styles.input} placeholder="Your name" />
              </div>
            </div>
            <div style={{ marginBottom: "16px", maxWidth: "360px" }}>
              <label htmlFor="timezone" className={styles.label}>Timezone</label>
              <select id="timezone" value={timezone} onChange={(e) => setTimezone(e.target.value)} className={styles.select}>
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="UTC">UTC</option>
                <option value="Europe/London">Europe/London</option>
                <option value="America/New_York">America/New_York</option>
              </select>
            </div>
            <button type="submit" disabled={saving} className={styles.btnPrimary}>
              {saving ? "Saving..." : "Save Profile"}
            </button>
          </form>
        )}
      </section>

      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Export Your Data</h2>
        <p className={styles.emptyText} style={{ marginBottom: "16px" }}>
          Download a JSON copy of your profile, cycle records, journal entries, medications, document metadata, and appointments.
        </p>
        <a href="/api/my-journey/export" className={styles.btnSecondary}>
          <Download size={15} aria-hidden="true" /> Download Personal Data (JSON)
        </a>
      </section>

      <section className={styles.card} style={{ borderColor: "#f0c2c8" }}>
        <h2 className={styles.cardTitle} style={{ color: "#913443" }}>
          Delete Account Permanently
        </h2>
        <p className={styles.emptyText} style={{ marginBottom: "16px" }}>
          This permanently deletes your SORA account, all cycle records, journal entries, medication records, appointments, and uploaded documents from your private vault. This action cannot be undone.
        </p>
        <form onSubmit={handleDeleteAccount}>
          <div style={{ marginBottom: "14px", maxWidth: "360px" }}>
            <label htmlFor="confirmDelete" className={styles.label}>
              Type <strong>DELETE MY ACCOUNT</strong> to confirm:
            </label>
            <input
              id="confirmDelete"
              type="text"
              value={confirmDeleteText}
              onChange={(e) => setConfirmDeleteText(e.target.value)}
              className={styles.input}
              placeholder="DELETE MY ACCOUNT"
            />
          </div>
          <button
            type="submit"
            disabled={deleting || confirmDeleteText !== "DELETE MY ACCOUNT"}
            className={styles.btnDanger}
          >
            <Trash2 size={15} aria-hidden="true" />
            {deleting ? "Deleting Account..." : "Permanently Delete My Account"}
          </button>
        </form>
      </section>
    </div>
  );
}
