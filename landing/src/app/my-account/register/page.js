"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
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
  const [successMsg, setSuccessMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setError("");
    setSuccessMsg("");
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
        setSuccessMsg(
          data.message || "Account created. Please verify your email before signing in."
        );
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

      {successMsg && (
        <div className={styles.successBanner} role="status">
          {successMsg}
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
            Minimum 8 characters, including a letter and a number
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
