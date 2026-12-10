"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Download, HeartHandshake, KeyRound, LogOut, Mail, ShieldCheck, Trash2, User } from "lucide-react";
import {
  AlertBanner,
  JourneyPageHeader,
  LoadingSkeleton,
} from "@/components/journey/JourneyPrimitives";
import styles from "../journey.module.css";

export default function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingFertility, setSavingFertility] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [timezone, setTimezone] = useState("Asia/Kolkata");

  // Fertility profile fields
  const [fertilityGoal, setFertilityGoal] = useState("");
  const [lastPeriodStart, setLastPeriodStart] = useState("");
  const [usualCycleLength, setUsualCycleLength] = useState("");
  const [shortestCycleLength, setShortestCycleLength] = useState("");
  const [longestCycleLength, setLongestCycleLength] = useState("");
  const [cycleRegularity, setCycleRegularity] = useState("");
  const [usualPeriodDuration, setUsualPeriodDuration] = useState("");
  const [tracksOvulationTests, setTracksOvulationTests] = useState(false);
  const [tracksBasalTemp, setTracksBasalTemp] = useState(false);
  const [tracksCervicalMucus, setTracksCervicalMucus] = useState(false);
  const [tracksSymptoms, setTracksSymptoms] = useState(false);

  const [confirmDeleteText, setConfirmDeleteText] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [updatingEmail, setUpdatingEmail] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await fetch("/api/my-journey/profile");
        const data = await res.json();
        if (res.ok && data.profile) {
          const p = data.profile;
          setEmail(data.email || p.email || "");
          setDisplayName(p.display_name || "");
          setTimezone(p.timezone || "Asia/Kolkata");
          setFertilityGoal(p.fertility_goal || "");
          setLastPeriodStart(p.last_period_start || "");
          setUsualCycleLength(p.usual_cycle_length ? String(p.usual_cycle_length) : "");
          setShortestCycleLength(p.shortest_cycle_length ? String(p.shortest_cycle_length) : "");
          setLongestCycleLength(p.longest_cycle_length ? String(p.longest_cycle_length) : "");
          setCycleRegularity(p.cycle_regularity || "");
          setUsualPeriodDuration(p.usual_period_duration || "");
          setTracksOvulationTests(p.tracks_ovulation_tests === true);
          setTracksBasalTemp(p.tracks_basal_temperature === true);
          setTracksCervicalMucus(p.tracks_cervical_mucus === true);
          setTracksSymptoms(p.tracks_symptoms === true);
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
        setError(data.message || data.error || "Could not update profile.");
      } else {
        setMessage("Profile preferences saved.");
      }
    } catch {
      setError("Network error while saving.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveFertilityProfile(e) {
    e.preventDefault();
    setSavingFertility(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/my-journey/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: displayName,
          timezone,
          fertility_goal: fertilityGoal || null,
          last_period_start: lastPeriodStart || null,
          usual_cycle_length: usualCycleLength ? Number(usualCycleLength) : null,
          shortest_cycle_length: shortestCycleLength ? Number(shortestCycleLength) : null,
          longest_cycle_length: longestCycleLength ? Number(longestCycleLength) : null,
          cycle_regularity: cycleRegularity || null,
          usual_period_duration: usualPeriodDuration || null,
          tracks_ovulation_tests: tracksOvulationTests,
          tracks_basal_temperature: tracksBasalTemp,
          tracks_cervical_mucus: tracksCervicalMucus,
          tracks_symptoms: tracksSymptoms,
          fertility_onboarding_completed: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || data.error || "Could not update fertility profile.");
      } else {
        setMessage(
          "Fertility profile updated without altering historical cycle records. Your cycle, ovulation, and fertile window estimates have been recalculated."
        );
      }
    } catch {
      setError("Network error while updating fertility profile.");
    } finally {
      setSavingFertility(false);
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

  async function handleChangePassword(e) {
    e.preventDefault();
    if (updatingPassword) return;
    setError("");
    setMessage("");
    if (newPassword !== confirmNewPassword) {
      setError("New passwords do not match.");
      return;
    }
    setUpdatingPassword(true);
    try {
      const res = await fetch("/api/my-journey/security", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "change_password",
          newPassword,
          confirmPassword: confirmNewPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.message || "Could not update password.");
      } else {
        setMessage(data.message || "Password updated.");
        setNewPassword("");
        setConfirmNewPassword("");
      }
    } catch {
      setError("Network error while updating password.");
    } finally {
      setUpdatingPassword(false);
    }
  }

  async function handleChangeEmail(e) {
    e.preventDefault();
    if (updatingEmail) return;
    setError("");
    setMessage("");
    setUpdatingEmail(true);
    try {
      const res = await fetch("/api/my-journey/security", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "change_email", newEmail }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.message || "Could not initiate email change.");
      } else {
        setMessage(data.message || "Confirmation email sent to your new address.");
        setNewEmail("");
      }
    } catch {
      setError("Network error while updating email.");
    } finally {
      setUpdatingEmail(false);
    }
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch("/api/my-account/logout", { method: "POST" });
    } finally {
      window.location.assign("/my-account/login");
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <JourneyPageHeader
        title="Account & Privacy Settings"
        subtitle="Manage your personal profile, fertility setup, security options, private data export, and account deletion."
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

      <section id="fertility-profile" className={styles.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap", marginBottom: "12px" }}>
          <h2 className={styles.cardTitle} style={{ margin: 0, display: "flex", alignItems: "center", gap: "8px" }}>
            <HeartHandshake size={18} color="#B85D6F" /> Fertility Profile
          </h2>
          <Link href="/my-journey/onboarding" className={styles.btnSecondary} style={{ fontSize: "0.8rem", padding: "6px 12px" }}>
            Open Setup Wizard
          </Link>
        </div>
        <p className={styles.muted} style={{ marginBottom: "16px" }}>
          Updating your fertility profile recalculates initial estimates without deleting or overwriting your historical cycle records.
        </p>

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : (
          <form onSubmit={handleSaveFertilityProfile} style={{ display: "grid", gap: "14px" }}>
            <div className={styles.formRow}>
              <div>
                <label htmlFor="fp-goal" className={styles.label}>Fertility Goal</label>
                <select id="fp-goal" value={fertilityGoal} onChange={(e) => setFertilityGoal(e.target.value)} className={styles.select}>
                  <option value="">Not specified</option>
                  <option value="trying_to_conceive">Trying to conceive</option>
                  <option value="planning_future">Planning pregnancy in the future</option>
                  <option value="understanding_health">Understanding my menstrual health</option>
                  <option value="tracking_pcos">Tracking PCOS and cycle health</option>
                  <option value="not_sure">Not sure yet</option>
                </select>
              </div>
              <div>
                <label htmlFor="fp-lmp" className={styles.label}>Reported Last Period Start</label>
                <input id="fp-lmp" type="date" value={lastPeriodStart} onChange={(e) => setLastPeriodStart(e.target.value)} className={styles.input} />
              </div>
            </div>

            <div className={styles.formRow}>
              <div>
                <label htmlFor="fp-usual" className={styles.label}>Usual Cycle Length (Days)</label>
                <input id="fp-usual" type="number" min="14" max="90" value={usualCycleLength} onChange={(e) => setUsualCycleLength(e.target.value)} className={styles.input} placeholder="e.g. 28" />
              </div>
              <div>
                <label htmlFor="fp-reg" className={styles.label}>Cycle Regularity</label>
                <select id="fp-reg" value={cycleRegularity} onChange={(e) => setCycleRegularity(e.target.value)} className={styles.select}>
                  <option value="">Not specified</option>
                  <option value="very_regular">Very regular</option>
                  <option value="mostly_regular">Mostly regular</option>
                  <option value="sometimes_irregular">Sometimes irregular</option>
                  <option value="frequently_irregular">Frequently irregular</option>
                  <option value="not_sure">I am not sure</option>
                </select>
              </div>
            </div>

            <div className={styles.formRow}>
              <div>
                <label htmlFor="fp-short" className={styles.label}>Shortest Cycle (if varies)</label>
                <input id="fp-short" type="number" min="14" max="90" value={shortestCycleLength} onChange={(e) => setShortestCycleLength(e.target.value)} className={styles.input} placeholder="Optional" />
              </div>
              <div>
                <label htmlFor="fp-long" className={styles.label}>Longest Cycle (if varies)</label>
                <input id="fp-long" type="number" min="14" max="90" value={longestCycleLength} onChange={(e) => setLongestCycleLength(e.target.value)} className={styles.input} placeholder="Optional" />
              </div>
            </div>

            <div style={{ maxWidth: "360px" }}>
              <label htmlFor="fp-dur" className={styles.label}>Usual Period Duration</label>
              <select id="fp-dur" value={usualPeriodDuration} onChange={(e) => setUsualPeriodDuration(e.target.value)} className={styles.select}>
                <option value="">Not specified</option>
                <option value="1_3">1–3 days</option>
                <option value="4_5">4–5 days</option>
                <option value="6_7">6–7 days</option>
                <option value="more_than_7">More than 7 days</option>
                <option value="varies">It varies</option>
                <option value="dont_know">I don&apos;t know</option>
              </select>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "14px", fontSize: "0.86rem", color: "#3C1628" }}>
              <label style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <input type="checkbox" checked={tracksOvulationTests} onChange={(e) => setTracksOvulationTests(e.target.checked)} />
                Uses LH ovulation tests
              </label>
              <label style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <input type="checkbox" checked={tracksBasalTemp} onChange={(e) => setTracksBasalTemp(e.target.checked)} />
                Tracks basal body temperature
              </label>
              <label style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <input type="checkbox" checked={tracksCervicalMucus} onChange={(e) => setTracksCervicalMucus(e.target.checked)} />
                Tracks cervical mucus
              </label>
              <label style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <input type="checkbox" checked={tracksSymptoms} onChange={(e) => setTracksSymptoms(e.target.checked)} />
                Tracks fertility symptoms
              </label>
            </div>

            <div>
              <button type="submit" disabled={savingFertility} className={styles.btnPrimary}>
                {savingFertility ? "Updating..." : "Save Fertility Profile"}
              </button>
            </div>
          </form>
        )}
      </section>

      <div className={styles.twoColGrid}>
        <section className={styles.card}>
          <h2 className={styles.cardTitle} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <KeyRound size={18} color="#B85D6F" /> Account Security
          </h2>
          <p className={styles.muted} style={{ margin: "0 0 14px", lineHeight: 1.55 }}>
            Your health records are protected by Supabase row-level security and private storage signed URLs.
          </p>

          <form onSubmit={handleChangePassword} style={{ display: "grid", gap: "10px", marginBottom: "18px" }}>
            <div>
              <label htmlFor="sec-new-pw" className={styles.label}>New Password</label>
              <input
                id="sec-new-pw"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={styles.input}
                placeholder="Min 8 chars, letter & number"
                autoComplete="new-password"
                required
              />
            </div>
            <div>
              <label htmlFor="sec-confirm-pw" className={styles.label}>Confirm New Password</label>
              <input
                id="sec-confirm-pw"
                type="password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className={styles.input}
                placeholder="Re-enter new password"
                autoComplete="new-password"
                required
              />
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
              <button type="submit" disabled={updatingPassword} className={styles.btnPrimary}>
                <ShieldCheck size={15} /> {updatingPassword ? "Updating..." : "Update Password"}
              </button>
              <button type="button" disabled={signingOut} onClick={handleSignOut} className={styles.btnSecondary}>
                <LogOut size={15} /> {signingOut ? "Signing Out..." : "Sign Out"}
              </button>
            </div>
          </form>

          <form onSubmit={handleChangeEmail} style={{ display: "grid", gap: "10px", paddingTop: "14px", borderTop: "1px solid #F1EAE4" }}>
            <div>
              <label htmlFor="sec-new-email" className={styles.label}>Change Email Address</label>
              <input
                id="sec-new-email"
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className={styles.input}
                placeholder="new-email@example.com"
                autoComplete="email"
                required
              />
            </div>
            <div>
              <button type="submit" disabled={updatingEmail} className={styles.btnSecondary}>
                <Mail size={15} /> {updatingEmail ? "Sending..." : "Send Email Change Link"}
              </button>
            </div>
          </form>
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
