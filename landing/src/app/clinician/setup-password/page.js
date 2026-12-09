"use client";

import { Suspense, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff, Lock } from "lucide-react";

function ClinicianSetupPasswordForm() {
  const searchParams = useSearchParams();
  const code = searchParams.get("code") || "";
  const tokenHash = searchParams.get("token_hash") || "";
  const type = searchParams.get("type") || "invite";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setError("");
    setSuccessMessage("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    let hashAccessToken = "";
    if (typeof window !== "undefined" && window.location.hash) {
      const hashParams = new URLSearchParams(window.location.hash.slice(1));
      hashAccessToken = hashParams.get("access_token") || "";
    }

    setLoading(true);
    try {
      const res = await fetch("/api/clinician/setup-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password,
          code: code || undefined,
          tokenHash: tokenHash || undefined,
          type: type || undefined,
          accessToken: hashAccessToken || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setError(json.message || "Unable to set clinician password.");
        return;
      }
      setSuccessMessage(json.message || "Password set successfully.");
      setPassword("");
      setConfirmPassword("");
    } catch {
      setError("Network error while setting password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#FAF7F2",
        display: "grid",
        placeItems: "center",
        padding: "24px",
        fontFamily: "'Inter', system-ui, sans-serif",
      }}
    >
      <div
        style={{
          width: "min(440px, 100%)",
          background: "#FFFFFF",
          borderRadius: "18px",
          border: "1px solid #E6DDD3",
          padding: "28px",
          boxShadow: "0 8px 24px rgba(60, 22, 40, 0.06)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "18px" }}>
          <Image src="/sora-logo.png" alt="SORA" width={118} height={38} style={{ height: 32, width: "auto" }} />
          <span
            style={{
              fontSize: "0.75rem",
              fontWeight: 600,
              color: "#B85D6F",
              background: "#F8ECEE",
              padding: "4px 10px",
              borderRadius: "999px",
            }}
          >
            Clinician Onboarding
          </span>
        </div>

        <h1 style={{ margin: "0 0 6px 0", fontSize: "1.35rem", color: "#3C1628" }}>Set Your Clinician Password</h1>
        <p style={{ margin: "0 0 18px 0", fontSize: "0.86rem", color: "#5C5658", lineHeight: 1.5 }}>
          Choose a password (minimum 8 characters, including a letter and a number) to activate your Clinician Portal access.
        </p>

        {error && (
          <div style={{ marginBottom: "14px", padding: "10px 12px", borderRadius: "10px", background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", fontSize: "0.85rem" }}>
            {error}
          </div>
        )}

        {successMessage && (
          <div style={{ marginBottom: "14px", padding: "12px", borderRadius: "10px", background: "#EEF5F1", border: "1px solid #C7DDD0", color: "#2D4C3B", fontSize: "0.86rem", display: "grid", gap: "8px" }}>
            <div>{successMessage}</div>
            <Link href="/clinician/login" style={{ fontWeight: 700, color: "#B85D6F", textDecoration: "underline" }}>
              Continue to Clinician Login →
            </Link>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "grid", gap: "14px" }}>
          <label style={{ display: "grid", gap: "6px", fontSize: "0.85rem", fontWeight: 600, color: "#3C1628" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <Lock size={14} /> New Password
            </span>
            <div style={{ position: "relative" }}>
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ width: "100%", boxSizing: "border-box", padding: "10px 38px 10px 12px", borderRadius: "10px", border: "1px solid #CFC3B6" }}
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((v) => !v)}
                style={{ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", background: "transparent", border: "none", cursor: "pointer", color: "#5C5658" }}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          <label style={{ display: "grid", gap: "6px", fontSize: "0.85rem", fontWeight: 600, color: "#3C1628" }}>
            Confirm Password
            <input
              type={showPassword ? "text" : "password"}
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              style={{ padding: "10px 12px", borderRadius: "10px", border: "1px solid #CFC3B6" }}
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            style={{
              padding: "11px 16px",
              borderRadius: "10px",
              border: "none",
              background: "#B85D6F",
              color: "#FFFFFF",
              fontWeight: 600,
              fontSize: "0.92rem",
              cursor: loading ? "not-allowed" : "pointer",
            }}
          >
            {loading ? "Saving Password..." : "Activate Account & Save Password"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function ClinicianSetupPasswordPage() {
  return (
    <Suspense fallback={<div style={{ padding: "40px", textAlign: "center" }}>Loading...</div>}>
      <ClinicianSetupPasswordForm />
    </Suspense>
  );
}
