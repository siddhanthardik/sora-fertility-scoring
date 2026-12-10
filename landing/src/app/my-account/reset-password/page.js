"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Eye, EyeOff } from "lucide-react";
import styles from "../account.module.css";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const code = searchParams.get("code") || "";
  const tokenHash = searchParams.get("token_hash") || "";
  const queryError = searchParams.get("error_description") || searchParams.get("error") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [linkExpired, setLinkExpired] = useState(Boolean(queryError));
  const [error, setError] = useState(
    queryError ? "This password reset link is invalid or has expired. Please request a new one." : ""
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setError("");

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
      const res = await fetch("/api/my-account/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password,
          confirmPassword,
          code: code || undefined,
          tokenHash: tokenHash || undefined,
          accessToken: hashAccessToken || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        if (res.status === 401) {
          setLinkExpired(true);
        }
        throw new Error(data.message || "Unable to update password.");
      }
      setCompleted(true);
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err.message || "Unable to reset password.");
    } finally {
      setLoading(false);
    }
  };

  if (completed) {
    return (
      <section className={styles.card}>
        <span className={`${styles.badge} ${styles.badgeRose}`}>Password Updated</span>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
          <CheckCircle2 size={24} color="#395745" aria-hidden="true" />
          <h1 className={styles.title} style={{ margin: 0 }}>
            Password Reset Complete
          </h1>
        </div>
        <p className={styles.subtitle}>
          Your SORA Fertility password has been updated. You can now sign in with your new password.
        </p>
        <Link
          href="/my-account/login"
          className={styles.submitBtn}
          style={{ display: "block", textAlign: "center", textDecoration: "none" }}
        >
          Sign In to My Journey
        </Link>
      </section>
    );
  }

  return (
    <section className={styles.card}>
      <span className={`${styles.badge} ${styles.badgeRose}`}>Account Recovery</span>
      <h1 className={styles.title}>Choose a New Password</h1>
      <p className={styles.subtitle}>
        Enter a new password (minimum 8 characters, including at least one letter and one number).
      </p>

      {error && (
        <div className={styles.errorBanner} role="alert">
          <div>{error}</div>
          {linkExpired && (
            <div style={{ marginTop: "8px" }}>
              <Link href="/my-account/forgot-password" className={styles.link}>
                Request a new password reset link
              </Link>
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className={styles.formGroup}>
          <label htmlFor="password" className={styles.label}>
            New Password
          </label>
          <div className={styles.passwordWrap}>
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={styles.input}
              placeholder="Enter new password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className={styles.eyeBtn}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          <p className={styles.fieldHint}>
            Minimum 8 characters, including at least one letter and one number.
          </p>
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="confirmPassword" className={styles.label}>
            Confirm New Password
          </label>
          <div className={styles.passwordWrap}>
            <input
              id="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={styles.input}
              placeholder="Re-enter new password"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              className={styles.eyeBtn}
              aria-label={showConfirmPassword ? "Hide password" : "Show password"}
            >
              {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <button type="submit" disabled={loading} className={styles.submitBtn}>
          {loading ? "Updating..." : "Update Password"}
        </button>
      </form>

      <div className={`${styles.footerLinks} ${styles.footerLinksCentered}`}>
        <Link href="/my-account/login" className={styles.link}>
          Go to Sign In
        </Link>
      </div>
    </section>
  );
}

export default function ConsumerResetPasswordPage() {
  return (
    <Suspense fallback={<div className={styles.card}>Loading...</div>}>
      <ResetPasswordForm />
    </Suspense>
  );
}
