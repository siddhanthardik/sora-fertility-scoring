"use client";

import { useState, useEffect } from "react";
import { Copy, Save, Code, CheckCircle } from "lucide-react";
import styles from "./widget.module.css";

export default function WidgetEmbedSection({ embedded = false }) {
  const [widget, setWidget] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [config, setConfig] = useState({ primaryColor: "#000000", buttonText: "Start Assessment" });
  const [domains, setDomains] = useState("");
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/clinic/widget");
        if (active && res.ok) {
          const data = await res.json();
          setWidget(data.widget);
          if (data.widget?.widget_config) setConfig(data.widget.widget_config);
          if (data.widget?.allowed_domains) setDomains(data.widget.allowed_domains.join(", "));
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
    setStatusMessage("");
    try {
      const allowed_domains = domains
        .split(",")
        .map((d) => d.trim())
        .filter(Boolean);
      const res = await fetch("/api/clinic/widget", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ widget_config: config, allowed_domains }),
      });
      if (res.ok) {
        setStatusMessage("Widget configuration saved successfully.");
      } else {
        setStatusMessage("Failed to save widget configuration.");
      }
    } catch (error) {
      console.error(error);
      setStatusMessage("Failed to save widget configuration.");
    } finally {
      setSaving(false);
    }
  };

  const hostUrl = typeof window !== "undefined" ? window.location.origin : "";
  const embedCode = `<script src="${hostUrl}/embed.js" data-sora-token="${widget?.widget_token || "YOUR_TOKEN"}"></script>\n<div data-sora-fertility-widget></div>`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(embedCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className={embedded ? "" : styles.container} style={{ padding: embedded ? "1rem 0" : undefined }}>
        Loading widget configuration...
      </div>
    );
  }

  return (
    <div className={embedded ? "" : styles.container}>
      {!embedded && (
        <div className={styles.header}>
          <h1>Widget Embed Center</h1>
          <p>Customize your patient assessment widget and copy the code.</p>
        </div>
      )}

      {statusMessage && (
        <div
          style={{
            marginBottom: "1rem",
            padding: "0.75rem 1rem",
            borderRadius: "10px",
            background: "#faf7f2",
            border: "1px solid #e6ddd3",
            color: "#242124",
            fontSize: "0.875rem",
          }}
        >
          {statusMessage}
        </div>
      )}

      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>
            <Code size={20} /> Your Embed Snippet
          </h2>
          <p className={styles.cardDesc}>
            Paste this code anywhere on your website where you want the assessment button to appear.
          </p>
        </div>
        <div className={styles.cardBody}>
          <div className={styles.codeWrapper}>
            <pre>{embedCode}</pre>
            <button
              type="button"
              onClick={copyToClipboard}
              className={styles.copyBtn}
              aria-label="Copy to clipboard"
            >
              {copied ? <CheckCircle size={16} /> : <Copy size={16} />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>

          <div
            style={{
              marginTop: "1.25rem",
              padding: "1rem 1.15rem",
              background: "#fcfaf7",
              borderRadius: "10px",
              border: "1px solid #e6ddd3",
            }}
          >
            <h3 style={{ fontSize: "0.92rem", fontWeight: "600", margin: "0 0 0.4rem 0", color: "#242124" }}>
              Using WordPress?
            </h3>
            <p style={{ fontSize: "0.85rem", margin: "0", color: "#5c5658", lineHeight: "1.55" }}>
              It works seamlessly with WordPress! Simply use a <strong>Custom HTML</strong> block if
              you&apos;re using the Gutenberg Editor or Elementor, and paste the code above directly into
              the block. Alternatively, you can use an &ldquo;Insert Headers and Footers&rdquo; plugin to
              add the script tag to your site&apos;s header, and place the <code>&lt;div&gt;</code>{" "}
              wherever you want the button to show.
            </p>
          </div>
        </div>
      </div>

      <div className={styles.card} style={{ marginBottom: 0 }}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>Customization &amp; Security</h2>
        </div>
        <div className={styles.cardBody}>
          <form onSubmit={handleSave}>
            <div className={styles.formGroup}>
              <label className={styles.label}>Primary Brand Color</label>
              <div className={styles.colorPickerWrapper}>
                <input
                  type="color"
                  value={config.primaryColor}
                  onChange={(e) => setConfig({ ...config, primaryColor: e.target.value })}
                  className={styles.colorPicker}
                />
                <input
                  type="text"
                  value={config.primaryColor}
                  onChange={(e) => setConfig({ ...config, primaryColor: e.target.value })}
                  className={`${styles.input} ${styles.colorInput}`}
                />
              </div>
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label}>Button Text</label>
              <input
                type="text"
                value={config.buttonText}
                onChange={(e) => setConfig({ ...config, buttonText: e.target.value })}
                className={styles.input}
                placeholder="Start Fertility Assessment"
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label}>Allowed Domains (CORS)</label>
              <span className={styles.hint}>
                Only these domains will be permitted to load your widget. Separate by commas.
              </span>
              <input
                type="text"
                value={domains}
                onChange={(e) => setDomains(e.target.value)}
                className={styles.input}
                placeholder="www.yourclinic.com, app.yourclinic.com"
              />
            </div>

            <button type="submit" disabled={saving} className={styles.saveBtn}>
              <Save size={18} />
              {saving ? "Saving..." : "Save Configuration"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
