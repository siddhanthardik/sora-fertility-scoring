"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff, Lock } from "lucide-react";
import { sanitizeConsumerRedirectPath } from "@/lib/consumer-auth";
import styles from "../account.module.css";

const SIGNIN_TIMEOUT_MS = 15000;

function LoginForm() {
  const searchParams = useSearchParams();
  const safeNext = sanitizeConsumerRedirectPath(searchParams.get("next"), "/my-journey");
  const confirmed = searchParams.get("confirmed") === "1";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [error, setError] = useState("");
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendMessage, setResendMessage] = useState("");

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const t = setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || redirecting) return;
    setError("");
    setResendMessage("");
    setNeedsConfirmation(false);
    setLoading(true);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SIGNIN_TIMEOUT_MS);

    try {
      const res = await fetch("/api/my-account/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        if (data?.code === "email_not_confirmed") {
          setNeedsConfirmation(true);
        }
        throw new Error(data.message || "Invalid email or password.");
      }

      setRedirecting(true);
      setLoading(false);
      window.location.assign(safeNext);
    } catch (err) {
      if (err?.name === "AbortError") {
        setError("Sign-in took too long to respond. Please check your connection and try again.");
      } else {
        setError(err?.message || "Unable to sign in right now. Please try again.");
      }
      setLoading(false);
      setRedirecting(false);
    } finally {
      clearTimeout(timer);
    }
  };

  const handleResend = async () => {
    if (resending || resendCooldown > 0 || !email) return;
    setResending(true);
    setResendMessage("");
    try {
      const res = await fetch("/api/my-account/resend-confirmation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, next: safeNext }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Unable to resend confirmation email.");
      }
      setResendMessage(data.message || "Confirmation email sent.");
      setResendCooldown(60);
    } catch (err) {
      setError(err.message || "Unable to resend confirmation email.");
    } finally {
      setResending(false);
    }
  };

  const isBusy = loading || redirecting;

  return (
    <div className={styles.authWrap}>
      <section className={styles.card}>
        <span className={styles.badge}>Private Personal Workspace</span>
        <h1 className={styles.title}>Sign in to My Journey</h1>
        <p className={styles.subtitle}>
          Access your private cycle records, daily journal, medication log, and document vault.
        </p>

        {confirmed && !error && (
          <div className={styles.successBanner} role="status">
            Your email address is confirmed. Sign in below to open your personal fertility journey.
          </div>
        )}

        {resendMessage && (
          <div className={styles.successBanner} role="status">
            {resendMessage}
          </div>
        )}

        {error && (
          <div className={styles.errorBanner} role="alert">
            <div>{error}</div>
            {needsConfirmation && (
              <button
                type="button"
                onClick={handleResend}
                disabled={resending || resendCooldown > 0}
                style={{
                  marginTop: "8px",
                  background: "#fff",
                  border: "1px solid #913443",
                  color: "#913443",
                  borderRadius: "8px",
                  padding: "6px 12px",
                  fontSize: "0.82rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {resending
                  ? "Sending..."
                  : resendCooldown > 0
                  ? `Resend Confirmation (${resendCooldown}s)`
                  : "Resend Confirmation Email"}
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className={styles.formGroup}>
            <label htmlFor="email" className={styles.label}>
              Email Address
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={styles.input}
              placeholder="you@example.com"
              disabled={isBusy}
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="password" className={styles.label}>
              Password
            </label>
            <div className={styles.passwordWrap}>
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={styles.input}
                placeholder="Enter your password"
                disabled={isBusy}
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
          </div>

          <button type="submit" disabled={isBusy} className={styles.submitBtn}>
            {redirecting ? "Opening My Journey..." : loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className={styles.footerLinks}>
          <Link href="/my-account/forgot-password" className={styles.link}>
            Forgot password?
          </Link>
          <span>
            New here?{" "}
            <Link href="/my-account/register" className={styles.link}>
              Create account
            </Link>
          </span>
        </div>
      </section>

      <div className={styles.privacyNote}>
        <Lock size={14} aria-hidden="true" />
        <span>Your personal health logs remain private and encrypted.</span>
      </div>
    </div>
  );
}

export default function LoginClient() {
  return (
    <Suspense fallback={<div className={styles.card}>Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
