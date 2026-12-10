"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, CheckCircle2, Eye, EyeOff, Lock, UserPlus } from "lucide-react";
import styles from "./order-success.module.css";

export default function OrderOnboardingCard({
  orderRef,
  customerEmail,
  hasAccount = false,
  isClaimed = false,
  viewer = { authenticated: false, matchesOrderEmail: false },
}) {
  const router = useRouter();
  const [mode, setMode] = useState(hasAccount || isClaimed ? "login" : "register");
  const [email, setEmail] = useState(customerEmail || "");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [claimedNow, setClaimedNow] = useState(
    Boolean(viewer?.authenticated && viewer?.matchesOrderEmail && isClaimed)
  );

  // Automatically link an unclaimed paid order when the verified owner is already signed in
  useEffect(() => {
    if (!viewer?.authenticated || !viewer?.matchesOrderEmail || isClaimed || claimedNow) {
      return;
    }
    let active = true;
    fetch("/api/my-journey/library/claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderRef }),
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        if (ok && data?.success) {
          setClaimedNow(true);
        }
      })
      .catch(() => {
        // Non-fatal: library page also reconciles verified-email purchases on load
      });
    return () => {
      active = false;
    };
  }, [viewer?.authenticated, viewer?.matchesOrderEmail, isClaimed, claimedNow, orderRef]);

  if (viewer?.authenticated && viewer?.matchesOrderEmail) {
    return (
      <section className={styles.onboardingCard} aria-label="Library access">
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px", color: "#2e6045" }}>
          <CheckCircle2 size={20} aria-hidden="true" />
          <h2 className={styles.onboardingTitle} style={{ margin: 0 }}>
            Saved to Your SORA Library
          </h2>
        </div>
        <p className={styles.onboardingSub}>
          This purchase is linked to your SORA account ({customerEmail}). You can re-download your guide anytime from My Library.
        </p>
        <Link href="/my-journey/library" className={styles.primaryBtn}>
          <BookOpen size={17} aria-hidden="true" /> Open in My Library
        </Link>
      </section>
    );
  }

  async function handleRegister(e) {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setStatusMessage("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/my-account/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          email,
          password,
          consentAccepted,
          next: "/my-journey/library",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Unable to create your SORA account.");
      }

      if (data.requiresEmailConfirmation) {
        setStatusMessage(
          "Account created! Check your inbox for the verification link. Once verified, this purchase will automatically unlock in My Library. You can still download your guide immediately above."
        );
        setSubmitting(false);
        return;
      }

      router.push("/my-journey/library");
      router.refresh();
    } catch (err) {
      setError(err.message || "Unable to create your account.");
      setSubmitting(false);
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setStatusMessage("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/my-account/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Invalid email or password.");
      }
      router.push("/my-journey/library");
      router.refresh();
    } catch (err) {
      setError(err.message || "Unable to sign in.");
      setSubmitting(false);
    }
  }

  return (
    <section className={styles.onboardingCard} aria-label="Save purchase to your SORA account">
      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
        {mode === "login" ? (
          <Lock size={19} color="#b85d6f" aria-hidden="true" />
        ) : (
          <UserPlus size={19} color="#b85d6f" aria-hidden="true" />
        )}
        <h2 className={styles.onboardingTitle} style={{ margin: 0 }}>
          {mode === "login"
            ? "Sign In to Open in My Library"
            : "Create Your SORA Account"}
        </h2>
      </div>

      <p className={styles.onboardingSub}>
        {mode === "login"
          ? "An account already exists for your purchase email. Sign in to view this guide and all past purchases in My Library."
          : "Save this handbook permanently in My Library so you can re-download it anytime, even after your temporary link expires. You can also skip this step and register later with the same email."}
      </p>

      {error && (
        <div className={styles.errorBanner} role="alert">
          {error}
        </div>
      )}

      {statusMessage && (
        <div className={styles.successBanner} role="status">
          {statusMessage}
        </div>
      )}

      {!statusMessage && (
        <form onSubmit={mode === "login" ? handleLogin : handleRegister} className={styles.formGrid}>
          {mode === "register" && (
            <div>
              <label htmlFor="onboard-name" className={styles.label}>
                First Name <span style={{ fontWeight: 400, color: "#6e5d63" }}>(optional)</span>
              </label>
              <input
                id="onboard-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className={styles.input}
                placeholder="e.g. Ananya"
                autoComplete="given-name"
              />
            </div>
          )}

          <div>
            <label htmlFor="onboard-email" className={styles.label}>
              Purchase Email Address
            </label>
            <input
              id="onboard-email"
              type="email"
              required
              readOnly={Boolean(customerEmail)}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={styles.input}
              autoComplete="email"
            />
          </div>

          <div>
            <label htmlFor="onboard-password" className={styles.label}>
              {mode === "login" ? "Password" : "Create Password (8+ characters, letter & number)"}
            </label>
            <div className={styles.passwordWrap}>
              <input
                id="onboard-password"
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={styles.input}
                placeholder={mode === "login" ? "Enter your password" : "Create a secure password"}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
              />
              <button
                type="button"
                className={styles.eyeBtn}
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          {mode === "register" && (
            <label className={styles.consentRow}>
              <input
                type="checkbox"
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
                required
                style={{ marginTop: "3px" }}
              />
              <span>
                I agree to SORA&apos;s{" "}
                <Link href="/privacy-policy" style={{ color: "#b85d6f" }}>
                  Privacy Policy
                </Link>{" "}
                and{" "}
                <Link href="/terms-of-service" style={{ color: "#b85d6f" }}>
                  Terms of Service
                </Link>
                , and would like to create my private SORA account.
              </span>
            </label>
          )}

          <button type="submit" disabled={submitting} className={styles.primaryBtn}>
            {submitting
              ? mode === "login"
                ? "Signing in..."
                : "Creating account..."
              : mode === "login"
              ? "Sign In & Open My Library"
              : "Create Account & Save to Library"}
          </button>
        </form>
      )}

      <div>
        <button
          type="button"
          className={styles.modeToggle}
          onClick={() => {
            setError("");
            setStatusMessage("");
            setMode((m) => (m === "login" ? "register" : "login"));
          }}
        >
          {mode === "login"
            ? "New to SORA? Create an account instead"
            : "Already have a SORA account? Sign in instead"}
        </button>
      </div>
    </section>
  );
}
