"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Lock } from "lucide-react";
import styles from "../account.module.css";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/my-journey";
  const confirmed = searchParams.get("confirmed") === "1";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/my-account/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Invalid email or password.");
      }
      router.push(nextPath.startsWith("/my-journey") ? nextPath : "/my-journey");
      router.refresh();
    } catch (err) {
      setError(err.message || "Unable to sign in.");
      setLoading(false);
    }
  };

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

      {error && (
        <div className={styles.errorBanner} role="alert">
          {error}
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

        <button type="submit" disabled={loading} className={styles.submitBtn}>
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>

      <div className={styles.footerLinks}>
        <Link href="/my-account/forgot-password" className={styles.link}>Forgot password?</Link>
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

export default function ConsumerLoginPage() {
  return (
    <Suspense fallback={<div className={styles.card}>Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
