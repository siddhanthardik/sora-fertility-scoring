"use client";

import { useCallback, useEffect, useState } from "react";
import { Globe, ShieldCheck } from "lucide-react";
import {
  ErrorState,
  LoadingState,
  SuperadminShell,
} from "@/components/superadmin";

export default function SuperadminSettingsPage() {
  const [widgetHostUrl, setWidgetHostUrl] = useState("https://www.sorafertility.com");
  const [envStatus, setEnvStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/superadmin/settings");
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.message || "Unable to load platform settings.");
      } else {
        setWidgetHostUrl(data.settings?.widgetHostUrl || "https://www.sorafertility.com");
        setEnvStatus(data.settings?.environmentStatus || null);
      }
    } catch {
      setError("Network error while loading platform settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) loadSettings();
    });
    return () => {
      active = false;
    };
  }, [loadSettings]);

  async function saveSettings(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/superadmin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ widgetHostUrl }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.message || "Unable to save settings.");
      } else {
        setWidgetHostUrl(data.widgetHostUrl || widgetHostUrl);
        setNotice("Platform settings saved and audited.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <SuperadminShell
      title="Platform Settings"
      subtitle="Manage global widget embed host URL and inspect environment security configuration."
    >
      {error && <ErrorState message={error} onRetry={loadSettings} />}
      {notice && (
        <div style={{ background: "#EDF2EE", border: "1px solid #C5D5CA", color: "#395745", padding: "10px 14px", borderRadius: "10px", marginBottom: "16px", fontSize: "0.88rem", fontWeight: 600 }}>
          {notice}
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading platform settings..." />
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "20px" }}>
          <section style={{ background: "#FFFFFF", border: "1px solid #E9E2D9", borderRadius: "14px", padding: "24px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px" }}>
              <Globe size={20} style={{ color: "#B85D6F" }} />
              <h2 style={{ margin: 0, fontSize: "1.08rem", color: "#3C1628" }}>Widget Embed Host</h2>
            </div>
            <p style={{ margin: "0 0 16px", fontSize: "0.88rem", color: "#5C5658", lineHeight: 1.55 }}>
              Used to generate clinic embed snippets across Registered Clinics.
            </p>
            <form onSubmit={saveSettings} style={{ display: "grid", gap: "12px" }}>
              <input
                type="url"
                required
                value={widgetHostUrl}
                onChange={(e) => setWidgetHostUrl(e.target.value)}
                placeholder="https://www.sorafertility.com"
                style={{ width: "100%", padding: "10px 12px", borderRadius: "8px", border: "1px solid #D6CCC0", fontSize: "0.92rem", boxSizing: "border-box" }}
              />
              <button
                type="submit"
                disabled={saving}
                style={{ padding: "10px 16px", borderRadius: "9px", border: "none", background: "#B85D6F", color: "#FFFFFF", fontWeight: 600, cursor: "pointer" }}
              >
                {saving ? "Saving..." : "Save Configuration"}
              </button>
            </form>
          </section>

          <section style={{ background: "#FFFFFF", border: "1px solid #E9E2D9", borderRadius: "14px", padding: "24px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px" }}>
              <ShieldCheck size={20} style={{ color: "#5E7C6B" }} />
              <h2 style={{ margin: 0, fontSize: "1.08rem", color: "#3C1628" }}>Environment Security Status</h2>
            </div>
            <p style={{ margin: "0 0 14px", fontSize: "0.86rem", color: "#5C5658", lineHeight: 1.55 }}>
              Superadmin credentials and session secrets are managed exclusively via server environment variables.
            </p>
            {envStatus && (
              <div style={{ display: "grid", gap: "8px", fontSize: "0.86rem" }}>
                {[
                  { label: "Superadmin Email Configured", ok: envStatus.superadminEmailConfigured },
                  { label: "Superadmin Password Configured", ok: envStatus.superadminPasswordConfigured },
                  { label: "Session Secret Configured", ok: envStatus.superadminSessionSecretConfigured },
                  { label: "Cron Secret Configured", ok: envStatus.cronSecretConfigured },
                ].map((row) => (
                  <div
                    key={row.label}
                    style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 10px", background: "#FAF7F2", borderRadius: "8px" }}
                  >
                    <span>{row.label}</span>
                    <span style={{ fontWeight: 700, color: row.ok ? "#395745" : "#9E2A2B" }}>
                      {row.ok ? "Configured" : "Not Set"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </SuperadminShell>
  );
}
