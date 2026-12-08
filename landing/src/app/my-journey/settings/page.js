"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Download, KeyRound, ShieldCheck, Trash2, User } from "lucide-react";
import {
  AlertBanner,
  JourneyPageHeader,
  LoadingSkeleton,
} from "@/components/journey/JourneyPrimitives";
import styles from "../journey.module.css";

export default function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [confirmDeleteText, setConfirmDeleteText] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await fetch("/api/my-journey/profile");
        const data = await res.json();
        if (res.ok && data.profile) {
          setEmail(data.profile.email || "");
          setDisplayName(data.profile.display_name || "");
          setTimezone(data.profile.timezone || "Asia/Kolkata");
        }
      } catch {
        setError("Failed to load profile.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/my-journey/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ display_name: displayName, timezone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not update profile.");
      } else {
        setMessage("Profile preferences saved.");
      }
    } catch {
      setError("Network error while saving.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAccount(e) {
    e.preventDefault();
    setDeleting(true);
    setError("");
    try {
      const res = await fetch("/api/my-journey/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmationText: confirmDeleteText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Account deletion failed.");
        setDeleting(false);
        return;
      }
      window.location.href = "/";
    } catch {
      setError("Network error while deleting account.");
      setDeleting(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <JourneyPageHeader
        title="Account & Privacy Settings"
        subtitle="Manage your personal profile, security options, private data export, and account deletion."
        breadcrumbs={[{ label: "Overview", href: "/my-journey" }, { label: "Settings" }]}
      />

      {error && <AlertBanner type="error" message={error} />}
      {message && <AlertBanner type="success" message={message} />}

      <section className={styles.card}>
        <h2 className={styles.cardTitle} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <User size={18} color="#B85D6F" /> Personal Profile
        </h2>
        {loading ? (
          <LoadingSkeleton rows={2} />
        ) : (
          <form onSubmit={handleSave}>
            <div className={styles.formRow}>
              <div>
                <label className={styles.label}>Account Email</label>
                <input type="email" disabled value={email} className={styles.input} />
              </div>
              <div>
                <label htmlFor="displayName" className={styles.label}>Display Name</label>
                <input
                  id="displayName"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className={styles.input}
                  placeholder="Your preferred name"
                />
              </div>
            </div>
            <div style={{ marginBottom: "18px", maxWidth: "360px" }}>
              <label htmlFor="timezone" className={styles.label}>Timezone</label>
              <select
                id="timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className={styles.select}
              >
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

      <div className={styles.twoColGrid}>
        <section className={styles.card}>
          <h2 className={styles.cardTitle} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <KeyRound size={18} color="#B85D6F" /> Account Security
          </h2>
          <p className={styles.muted} style={{ margin: "0 0 16px", lineHeight: 1.55 }}>
            Your health records are protected by Supabase row-level security and private storage signed URLs. To update your password, request a secure reset link.
          </p>
          <Link href="/my-account/forgot-password" className={styles.btnSecondary}>
            <ShieldCheck size={15} /> Reset Password
          </Link>
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Download size={18} color="#5E7C6B" /> Export Your Data
          </h2>
          <p className={styles.muted} style={{ margin: "0 0 16px", lineHeight: 1.55 }}>
            Download a JSON copy of your profile, cycle records, journal entries, medications, document metadata, and appointments.
          </p>
          <a href="/api/my-journey/export" className={styles.btnSecondary}>
            <Download size={15} aria-hidden="true" /> Download Personal Data (JSON)
          </a>
        </section>
      </div>

      <section className={styles.card} style={{ borderColor: "#f0c2c8", background: "#FFF9FA" }}>
        <h2 className={styles.cardTitle} style={{ color: "#913443" }}>
          Delete Account Permanently
        </h2>
        <p className={styles.muted} style={{ marginBottom: "16px", lineHeight: 1.55 }}>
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
