"use client";

import { useState, useEffect } from "react";
import { Save, User, Lock, Mail, ShieldCheck, Code } from "lucide-react";
import styles from "./settings.module.css";
import WidgetEmbedSection from "../widget/WidgetEmbedSection";

export default function SettingsPage() {
  const [settings, setSettings] = useState({
    name: "",
    owner_name: "",
    owner_email: "",
    notification_email: "",
    password: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/clinic/settings");
        if (active && res.ok) {
          const data = await res.json();
          if (data.settings) {
            setSettings({ ...data.settings, password: "" });
          }
        }
      } catch (error) {
        console.error(error);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveMessage("");
    try {
      const res = await fetch("/api/clinic/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        setSaveMessage("Clinic profile settings saved successfully.");
        setSettings((s) => ({ ...s, password: "" }));
      } else {
        setSaveMessage("Failed to save settings.");
      }
    } catch (error) {
      console.error(error);
      setSaveMessage("Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className={styles.container}>Loading settings...</div>;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1>Clinic Settings</h1>
        <p>Manage your clinic profile, team access, and assessment widget embed.</p>
      </div>

      {saveMessage && (
        <div
          style={{
            marginBottom: "1.25rem",
            padding: "0.85rem 1rem",
            borderRadius: "10px",
            background: "#faf7f2",
            border: "1px solid #e6ddd3",
            color: "#242124",
            fontSize: "0.9rem",
          }}
        >
          {saveMessage}
        </div>
      )}

      {/* Section 1: Clinic Profile */}
      <div className={styles.card} style={{ marginBottom: "2rem" }}>
        <div className={styles.cardBody}>
          <form onSubmit={handleSave}>
            <div className={styles.section}>
              <h3 className={styles.sectionTitle}>
                <User size={18} /> Clinic Profile
              </h3>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label}>Clinic Name</label>
                  <input
                    type="text"
                    value={settings.name}
                    onChange={(e) => setSettings({ ...settings, name: e.target.value })}
                    className={styles.input}
                    required
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.label}>Owner Name</label>
                  <input
                    type="text"
                    value={settings.owner_name}
                    onChange={(e) => setSettings({ ...settings, owner_name: e.target.value })}
                    className={styles.input}
                  />
                </div>
              </div>
            </div>

            <div className={styles.section}>
              <h3 className={styles.sectionTitle}>
                <Mail size={18} /> Notifications &amp; Contact
              </h3>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label}>Login Email (Read-only)</label>
                  <input type="email" value={settings.owner_email} disabled className={styles.input} />
                  <span className={styles.hint}>Contact support to change login email.</span>
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.label}>Lead Notification Email</label>
                  <input
                    type="email"
                    value={settings.notification_email || ""}
                    onChange={(e) => setSettings({ ...settings, notification_email: e.target.value })}
                    className={styles.input}
                    placeholder="Where should we email new leads?"
                  />
                </div>
              </div>
            </div>

            <div className={styles.section}>
              <h3 className={styles.sectionTitle}>
                <Lock size={18} /> Security
              </h3>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label}>New Password</label>
                  <input
                    type="password"
                    value={settings.password}
                    onChange={(e) => setSettings({ ...settings, password: e.target.value })}
                    className={styles.input}
                    placeholder="Leave blank to keep current password"
                  />
                </div>
              </div>
            </div>

            <div className={styles.footer}>
              <button type="submit" disabled={saving} className={styles.saveBtn}>
                <Save size={18} />
                {saving ? "Saving..." : "Save Settings"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Section 2: Team Access */}
      <div className={styles.card} style={{ marginBottom: "2rem" }}>
        <div className={styles.cardBody}>
          <div className={styles.section} style={{ marginBottom: 0 }}>
            <h3 className={styles.sectionTitle}>
              <ShieldCheck size={18} /> Team Access
            </h3>
            <p style={{ margin: "0 0 0.75rem 0", fontSize: "0.9rem", color: "#5c5658", lineHeight: 1.6 }}>
              This portal uses your clinic owner account (<strong>{settings.owner_email || "clinic owner"}</strong>)
              for authenticated access to leads, Care Booking appointments, clinicians, and billing.
            </p>
            <p style={{ margin: 0, fontSize: "0.85rem", color: "#7d7678" }}>
              Clinician verification and private clinical notes remain isolated from general clinic staff access.
              Contact SORA Support if you need additional clinic administrator accounts provisioned.
            </p>
          </div>
        </div>
      </div>

      {/* Section 3: Widget Embed */}
      <section aria-label="Widget Embed Settings">
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem" }}>
          <Code size={20} style={{ color: "#b85d6f" }} />
          <h2 style={{ margin: 0, fontSize: "1.25rem", fontWeight: 600, color: "#242124" }}>
            Widget Embed
          </h2>
        </div>
        <WidgetEmbedSection embedded />
      </section>
    </div>
  );
}
