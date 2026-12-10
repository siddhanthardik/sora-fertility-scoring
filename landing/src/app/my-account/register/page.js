"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, MailCheck } from "lucide-react";
import styles from "../account.module.css";

export default function ConsumerRegisterPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [pendingVerification, setPendingVerification] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendMessage, setResendMessage] = useState("");
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const t = setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setError("");
    setResendMessage("");
    setLoading(true);
    try {
      const res = await fetch("/api/my-account/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName, email, password, consentAccepted }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Unable to create account.");
      }

      if (data.requiresEmailConfirmation) {
        setPendingVerification(true);
        setResendCooldown(60);
        setLoading(false);
        return;
      }

      router.push("/my-journey");
      router.refresh();
    } catch (err) {
      setError(err.message || "Registration failed.");
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (resending || resendCooldown > 0 || !email) return;
    setError("");
    setResendMessage("");
    setResending(true);
    try {
      const res = await fetch("/api/my-account/resend-confirmation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Unable to resend confirmation email.");
      }
      setResendMessage(data.message || "Confirmation email sent. Please check your inbox.");
      setResendCooldown(60);
    } catch (err) {
      setError(err.message || "Unable to resend confirmation email.");
    } finally {
      setResending(false);
    }
  };

  if (pendingVerification) {
    return (
      <section className={styles.card}>
        <span className={styles.badge}>Verification Pending</span>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
          <MailCheck size={24} color="#395745" aria-hidden="true" />
          <h1 className={styles.title} style={{ margin: 0 }}>
            Check Your Email
          </h1>
        </div>
        <p className={styles.subtitle}>
          We sent a confirmation link to <strong>{email}</strong>. Click the link in that email to activate your SORA account and link any eligible purchases to My Library.
        </p>

        {error && (
          <div className={styles.errorBanner} role="alert">
            {error}
          </div>
        )}
        {resendMessage && (
          <div className={styles.successBanner} role="status">
            {resendMessage}
          </div>
        )}

        <div style={{ display: "grid", gap: "10px", marginTop: "8px" }}>
          <button
            type="button"
            disabled={resending || resendCooldown > 0}
            onClick={handleResendConfirmation}
            className={styles.submitBtn}
          >
            {resending
              ? "Sending..."
              : resendCooldown > 0
              ? `Resend Confirmation Email (${resendCooldown}s)`
              : "Resend Confirmation Email"}
          </button>

          <Link
            href="/my-account/login"
            className={styles.link}
            style={{ textAlign: "center", padding: "8px" }}
          >
            Already confirmed? Sign in
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.card}>
      <span className={styles.badge}>Private Personal Account</span>
      <h1 className={styles.title}>Create Your SORA Account</h1>
      <p className={styles.subtitle}>
        Keep your cycle records, daily journal, appointments, and lab reports organised in one private space.
      </p>

      {error && (
        <div className={styles.errorBanner} role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className={styles.formGroup}>
          <label htmlFor="displayName" className={styles.label}>
            First Name or Nickname <span className={styles.optionalTag}>(optional)</span>
          </label>
          <input
            id="displayName"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className={styles.input}
            placeholder="e.g. Ananya"
          />
        </div>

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
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={styles.input}
              placeholder="Create a password"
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

        <label className={styles.checkboxRow}>
          <input
            type="checkbox"
            checked={consentAccepted}
            onChange={(e) => setConsentAccepted(e.target.checked)}
          />
          <span>
            I agree to SORA&apos;s{" "}
            <Link href="/privacy-policy" className={styles.link}>
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link href="/terms-of-service" className={styles.link}>
              Terms of Service
            </Link>
            , and understand SORA is a personal organization tool, not medical care.
          </span>
        </label>

        <button type="submit" disabled={loading} className={styles.submitBtn}>
          {loading ? "Creating Account..." : "Create Account"}
        </button>
      </form>

      <div className={`${styles.footerLinks} ${styles.footerLinksCentered}`}>
        <span>
          Already have an account?{" "}
          <Link href="/my-account/login" className={styles.link}>
            Sign in
          </Link>
        </span>
      </div>
    </section>
  );
}
