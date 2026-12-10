"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import styles from "../account.module.css";

export default function ConsumerForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || cooldown > 0) return;
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const res = await fetch("/api/my-account/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Unable to send reset email.");
      }
      setMessage(data.message);
      setCooldown(60);
    } catch (err) {
      setError(err.message || "Request failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className={styles.card}>
      <span className={`${styles.badge} ${styles.badgeRose}`}>Account Recovery</span>
      <h1 className={styles.title}>Reset Your Password</h1>
      <p className={styles.subtitle}>
        Enter the email address associated with your SORA account to receive a password reset link.
      </p>

      {error && (
        <div className={styles.errorBanner} role="alert">
          {error}
        </div>
      )}
      {message && (
        <div className={styles.successBanner} role="status">
          {message}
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
          />
        </div>

        <button type="submit" disabled={loading || cooldown > 0} className={styles.submitBtn}>
          {loading
            ? "Sending Link..."
            : cooldown > 0
            ? `Resend Available in ${cooldown}s`
            : message
            ? "Resend Reset Link"
            : "Send Reset Link"}
        </button>
      </form>

      <div className={`${styles.footerLinks} ${styles.footerLinksCentered}`}>
        <Link href="/my-account/login" className={styles.backLink}>
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Back to Sign In</span>
        </Link>
      </div>
    </section>
  );
}
