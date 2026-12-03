"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import styles from "../account.module.css";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/my-journey";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
    <section className={styles.card}>
      <span className={styles.badge}>Private Personal Workspace</span>
      <h1 className={styles.title}>Sign in to My Journey</h1>
      <p className={styles.subtitle}>
        Access your private cycle records, daily journal, medication log, and document vault.
      </p>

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
          <input
            id="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={styles.input}
            placeholder="Enter your password"
          />
        </div>

        <button type="submit" disabled={loading} className={styles.submitBtn}>
          {loading ? "Signing in..." : "Sign In"}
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
  );
}

export default function ConsumerLoginPage() {
  return (
    <Suspense fallback={<div className={styles.card}>Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
