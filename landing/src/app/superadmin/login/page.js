"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import styles from "../superadmin.module.css";

function getSafeNextPath() {
  if (typeof window === "undefined") return "/superadmin";
  const raw = new URLSearchParams(window.location.search).get("next") || "";
  if (raw.startsWith("/superadmin") && !raw.startsWith("//")) {
    return raw;
  }
  return "/superadmin";
}

export default function SuperadminLoginPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/superadmin/session")
      .then((res) => {
        if (active && res.ok) {
          router.replace(getSafeNextPath());
        }
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/superadmin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) {
        setError(result.message || "Invalid superadmin email or password.");
        return;
      }
      setPassword("");
      router.replace(getSafeNextPath());
      router.refresh();
    } catch {
      setError("Authentication failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) {
    return (
      <div className={styles.loginContainer}>
        <div>Loading SORA Superadmin...</div>
      </div>
    );
  }

  return (
    <div className={styles.loginContainer}>
      <div className={styles.loginCard}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "22px" }}>
          <Image src="/sora-logo.png" alt="SORA Logo" width={116} height={36} style={{ width: "auto", height: "30px", objectFit: "contain" }} priority />
          <span style={{ fontSize: "0.72rem", fontWeight: 600, color: "#5c5658", background: "#faf7f2", border: "1px solid #e6ddd3", padding: "3px 10px", borderRadius: "999px" }}>
            Superadmin Console
          </span>
        </div>
        <div style={{ marginBottom: "20px" }}>
          <h1 style={{ fontSize: "1.35rem", fontWeight: 600, color: "#242124", margin: "0 0 6px" }}>
            Superadmin Access
          </h1>
          <p style={{ color: "#5c5658", fontSize: "0.86rem", lineHeight: 1.5, margin: 0 }}>
            Enter your Superadmin email and access code to manage SORA Fertility clinics, leads, and system settings.
          </p>
        </div>
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: "14px" }}>
            <label htmlFor="superadmin-login-email" style={{ display: "block", fontSize: "0.8rem", fontWeight: 600, color: "#242124", marginBottom: "6px" }}>
              Superadmin Email
            </label>
            <input
              id="superadmin-login-email"
              type="email"
              required
              className={styles.loginInput}
              placeholder="admin@sorafertility.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="superadmin-login-password" style={{ display: "block", fontSize: "0.8rem", fontWeight: 600, color: "#242124", marginBottom: "6px" }}>
              Access Code
            </label>
            <input
              id="superadmin-login-password"
              type="password"
              required
              className={styles.loginInput}
              placeholder="Enter access code..."
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button type="submit" disabled={submitting} className={styles.loginBtn}>
            {submitting ? "Authenticating..." : "Authenticate"}
          </button>
          {error && <div className={styles.errorMsg}>{error}</div>}
        </form>
        <div style={{ marginTop: "20px", paddingTop: "16px", borderTop: "1px solid #efe7de", fontSize: "0.74rem", lineHeight: 1.5, color: "#6b6466", display: "flex", gap: "8px", alignItems: "flex-start" }}>
          <ShieldCheck size={15} style={{ flexShrink: 0, marginTop: "2px", color: "#5e7c6b" }} aria-hidden="true" />
          <span>
            Restricted administrative access. All authentication attempts and session activities are logged for clinical operations security.
          </span>
        </div>
      </div>
    </div>
  );
}
