"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { sanitizeConsumerRedirectPath } from "@/lib/consumer-auth";
import styles from "../account.module.css";

const CONFIRM_TIMEOUT_MS = 15000;

function ConfirmAccountContent() {
  const searchParams = useSearchParams();
  const startedRef = useRef(false);
  const payloadRef = useRef(null);

  const [status, setStatus] = useState("verifying"); // verifying | success | fallback | error
  const [message, setMessage] = useState("Confirming your email address and signing you in...");
  const [canRetry, setCanRetry] = useState(false);

  const verifyConfirmation = useCallback(async (payload) => {
    setStatus("verifying");
    setCanRetry(false);
    setMessage("Confirming your email address and signing you in...");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CONFIRM_TIMEOUT_MS);

    try {
      const res = await fetch("/api/my-account/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.success) {
        if (res.status === 401) {
          setStatus("error");
          setMessage(
            data.message ||
              "This confirmation link has expired or has already been used. Please sign in or create a new account."
          );
          return;
        }
        setStatus("fallback");
        setMessage(
          "Your email confirmation could not establish an automatic session. If your email is confirmed, please sign in below."
        );
        return;
      }

      setStatus("success");
      setMessage("Your email is confirmed. Taking you to your personal fertility journey...");
      window.location.assign(sanitizeConsumerRedirectPath(data.redirectTo, "/my-journey"));
    } catch (err) {
      setStatus("error");
      setCanRetry(true);
      setMessage(
        err?.name === "AbortError"
          ? "Verification timed out. Please retry or continue to sign in."
          : "Unable to verify your confirmation right now. Please retry or try signing in."
      );
    } finally {
      clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const code = searchParams.get("code") || "";
    const tokenHash = searchParams.get("token_hash") || "";
    const queryType = searchParams.get("type") || "";
    const nextPath = sanitizeConsumerRedirectPath(searchParams.get("next"), "/my-journey");
    const queryError = searchParams.get("error_description") || searchParams.get("error") || "";

    let accessToken = "";
    let refreshToken = "";
    let expiresIn = "";
    let hashType = "";
    let hashError = "";

    if (typeof window !== "undefined") {
      if (window.location.hash) {
        const hashParams = new URLSearchParams(window.location.hash.slice(1));
        accessToken = hashParams.get("access_token") || "";
        refreshToken = hashParams.get("refresh_token") || "";
        expiresIn = hashParams.get("expires_in") || "";
        hashType = hashParams.get("type") || "";
        hashError =
          hashParams.get("error_description") || hashParams.get("error") || "";
      }

      if (window.location.hash || code || tokenHash || queryError) {
        window.history.replaceState(null, "", window.location.pathname);
      }
    }

    async function start() {
      await Promise.resolve();

      if (hashError || queryError) {
        setStatus("error");
        setMessage(
          "This confirmation link has expired or is invalid. Please sign in or request a new confirmation link."
        );
        return;
      }

      if (!code && !tokenHash && !accessToken) {
        setStatus("fallback");
        setMessage(
          "Your email may already be confirmed. Please sign in to access your personal fertility journey."
        );
        return;
      }

      const payload = {
        code: code || undefined,
        tokenHash: tokenHash || undefined,
        type: hashType || queryType || "signup",
        accessToken: accessToken || undefined,
        refreshToken: refreshToken || undefined,
        expiresIn: expiresIn ? Number(expiresIn) : undefined,
        next: nextPath,
      };
      payloadRef.current = payload;
      await verifyConfirmation(payload);
    }

    start();
  }, [searchParams, verifyConfirmation]);

  return (
    <section className={styles.card}>
      <span className={styles.badge}>Email Confirmation</span>
      <h1 className={styles.title}>
        {status === "success"
          ? "Email Confirmed"
          : status === "verifying"
          ? "Confirming Your Account"
          : status === "error"
          ? "Confirmation Link Issue"
          : "Sign In to Continue"}
      </h1>

      {status === "verifying" && <p className={styles.subtitle}>{message}</p>}

      {status === "success" && (
        <div className={styles.successBanner} role="status">
          {message}
        </div>
      )}

      {(status === "fallback" || status === "error") && (
        <>
          <div
            className={status === "error" ? styles.errorBanner : styles.successBanner}
            role={status === "error" ? "alert" : "status"}
          >
            {message}
          </div>
          <div style={{ display: "grid", gap: "10px" }}>
            {canRetry && (
              <button
                type="button"
                onClick={() => verifyConfirmation(payloadRef.current)}
                className={styles.submitBtn}
              >
                Retry Verification
              </button>
            )}
            <Link
              href="/my-account/login?confirmed=1"
              className={styles.submitBtn}
              style={{ display: "block", textAlign: "center", textDecoration: "none" }}
            >
              Continue to Sign In
            </Link>
          </div>
        </>
      )}
    </section>
  );
}

export default function ConfirmAccountPage() {
  return (
    <Suspense fallback={<section className={styles.card}>Confirming your account...</section>}>
      <ConfirmAccountContent />
    </Suspense>
  );
}
