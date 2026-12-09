"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Lock, Mail } from "lucide-react";

export default function ClinicianLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/clinician/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setError(json.message || "Unable to sign in.");
        return;
      }
      router.push("/clinician/availability");
    } catch {
      setError("Network error while signing in.");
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
          width: "min(420px, 100%)",
          background: "#FFFFFF",
          borderRadius: "18px",
          border: "1px solid #E6DDD3",
          padding: "28px",
          boxShadow: "0 8px 24px rgba(60, 22, 40, 0.06)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px" }}>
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
            Clinician Portal
          </span>
        </div>

        <h1 style={{ margin: "0 0 6px 0", fontSize: "1.4rem", color: "#3C1628" }}>Clinician Sign In</h1>
        <p style={{ margin: "0 0 20px 0", fontSize: "0.88rem", color: "#5C5658" }}>
          Sign in with your verified SORA clinician account to manage your consultation availability.
        </p>

        {error && (
          <div
            style={{
              marginBottom: "14px",
              padding: "10px 12px",
              borderRadius: "10px",
              background: "#FEF2F2",
              border: "1px solid #FECACA",
              color: "#991B1B",
              fontSize: "0.85rem",
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "grid", gap: "14px" }}>
          <label style={{ display: "grid", gap: "6px", fontSize: "0.85rem", fontWeight: 600, color: "#3C1628" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <Mail size={14} /> Clinician Email
            </span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="doctor@clinic.com"
              style={{
                padding: "10px 12px",
                borderRadius: "10px",
                border: "1px solid #CFC3B6",
                fontSize: "0.9rem",
              }}
            />
          </label>

          <label style={{ display: "grid", gap: "6px", fontSize: "0.85rem", fontWeight: 600, color: "#3C1628" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <Lock size={14} /> Password
            </span>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{
                padding: "10px 12px",
                borderRadius: "10px",
                border: "1px solid #CFC3B6",
                fontSize: "0.9rem",
              }}
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            style={{
              marginTop: "4px",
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
            {loading ? "Signing in..." : "Sign In to My Availability"}
          </button>
        </form>
      </div>
    </div>
  );
}
