"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import styles from "./Footer.module.css";

export default function Footer() {
  const currentYear = new Date().getFullYear();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed, source: "footer" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setFeedback({ type: "error", text: json.message || "Unable to subscribe right now." });
      } else {
        setFeedback({ type: "success", text: json.message || "Subscribed successfully." });
        setEmail("");
      }
    } catch {
      setFeedback({ type: "error", text: "Network error. Please try again." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <div className={styles.footerGrid}>
          <div className={styles.brandCol}>
            <Link href="/" aria-label="SORA Fertility Home" className={styles.logoPill}>
              <Image
                src="/sora-logo.png"
                alt="SORA Fertility"
                width={95}
                height={34}
                className={styles.logoImage}
              />
            </Link>
            <p className={styles.brandDesc}>
              Evidence-based tools for your fertility journey.
            </p>
          </div>

          <div className={styles.navCol}>
            <div className={styles.colTitle}>Explore</div>
            <Link href="/fertility-assessment" className={styles.linkItem}>Fertility Journey</Link>
            <Link href="/pcos-assessment" className={styles.linkItem}>PCOS</Link>
            <Link href="/tools/egg-freezing-planner" className={styles.linkItem}>Egg Freezing</Link>
            <Link href="/tools" className={styles.linkItem}>Free Tools</Link>
          </div>

          <div className={styles.navCol}>
            <div className={styles.colTitle}>Learn</div>
            <Link href="/blog" className={styles.linkItem}>Articles &amp; Guides</Link>
            <Link href="/products" className={styles.linkItem}>Digital Guides</Link>
            <Link href="/tools" className={styles.linkItem}>FAQs</Link>
          </div>

          <div className={styles.navCol}>
            <div className={styles.colTitle}>Support</div>
            <Link href="/contact" className={styles.linkItem}>Contact Us</Link>
            <Link href="/privacy-policy" className={styles.linkItem}>Privacy Policy</Link>
            <Link href="/terms-of-service" className={styles.linkItem}>Terms of Service</Link>
          </div>

          <div className={styles.newsletterCol}>
            <div className={styles.colTitle}>Stay in the loop</div>
            <p className={styles.newsletterDesc}>
              Get practical, science-backed insights on fertility and reproductive health.
            </p>
            <form onSubmit={handleSubscribe} className={styles.newsletterForm}>
              <label htmlFor="footer-newsletter-email" className={styles.srOnly}>
                Email address
              </label>
              <input
                id="footer-newsletter-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className={styles.newsletterInput}
              />
              <button
                type="submit"
                disabled={submitting}
                aria-label="Subscribe to newsletter"
                className={styles.newsletterBtn}
              >
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </form>
            {feedback && (
              <p
                role="status"
                className={feedback.type === "error" ? styles.feedbackErr : styles.feedbackOk}
              >
                {feedback.text}
              </p>
            )}
          </div>
        </div>

        <div className={styles.footerBottom}>
          <div className={styles.medicalDisclaimer}>
            <strong>Medical Disclaimer:</strong> SORA&apos;s tools and educational resources are intended for informational awareness only and do not constitute medical advice, diagnosis, or treatment. Always consult a qualified clinician for personal medical decisions.
          </div>
          <div className={styles.bottomRow}>
            <div className={styles.copyright}>
              &copy; {currentYear} SORA Fertility. All rights reserved.
            </div>
            <div className={styles.bottomLinks}>
              <Link href="/privacy-policy" className={styles.bottomLink}>Privacy</Link>
              <span aria-hidden="true">|</span>
              <Link href="/terms-of-service" className={styles.bottomLink}>Terms</Link>
              <span aria-hidden="true">|</span>
              <Link href="/contact" className={styles.bottomLink}>Contact</Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
