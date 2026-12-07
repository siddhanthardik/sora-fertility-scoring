import Link from "next/link";
import Image from "next/image";
import styles from "./Footer.module.css";

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <div className={styles.footerTop}>
          <div className={styles.footerBrand}>
            <Link href="/" aria-label="SORA Fertility Home">
              <Image
                src="/sora-logo.png"
                alt="SORA Fertility"
                width={116}
                height={34}
                className={styles.logoImage}
              />
            </Link>
            <p className={styles.brandDesc}>
              A calm, private reproductive-health companion helping you understand your fertility, cycle patterns, and planning options with clarity.
            </p>
          </div>

          <div className={styles.footerLinksWrapper}>
            <div className={styles.linkGroup}>
              <div className={styles.linkGroupTitle}>Explore</div>
              <Link href="/fertility-assessment" className={styles.linkItem}>Fertility Journey</Link>
              <Link href="/pcos-assessment" className={styles.linkItem}>PCOS &amp; Hormonal Health</Link>
              <Link href="/tools/egg-freezing-planner" className={styles.linkItem}>Fertility Planning</Link>
              <Link href="/tools" className={styles.linkItem}>Free Tools</Link>
              <Link href="/blog" className={styles.linkItem}>Learn</Link>
            </div>

            <div className={styles.linkGroup}>
              <div className={styles.linkGroupTitle}>Company &amp; Account</div>
              <Link href="/my-journey" className={styles.linkItem}>My Journey</Link>
              <Link href="/membership" className={styles.linkItem}>Membership</Link>
              <Link href="/products" className={styles.linkItem}>Digital Guides</Link>
              <Link href="/about" className={styles.linkItem}>About Us</Link>
              <Link href="/contact" className={styles.linkItem}>Contact Support</Link>
              <Link href="/sample-report" className={styles.linkItem}>Sample Fertility Report</Link>
            </div>

            <div className={styles.linkGroup}>
              <div className={styles.linkGroupTitle}>Legal</div>
              <Link href="/privacy-policy" className={styles.linkItem}>Privacy Policy</Link>
              <Link href="/terms-of-service" className={styles.linkItem}>Terms of Service</Link>
              <Link href="/cookie-policy" className={styles.linkItem}>Cookie Policy</Link>
              <Link href="/sitemap.xml" className={styles.linkItem}>Sitemap</Link>
            </div>
          </div>
        </div>

        <div className={styles.footerBottom}>
          <div className={styles.medicalDisclaimer}>
            <strong>Medical Disclaimer:</strong> SORA&apos;s tools and educational resources are intended for informational awareness only and do not constitute medical advice, diagnosis, or a treatment plan. SORA does not diagnose infertility, treat PCOS, or replace a qualified clinician. Always consult a reproductive-health specialist for personal medical decisions.
          </div>
          <div className={styles.copyright}>
            &copy; {currentYear} SORA Fertility Technologies. All rights reserved.
          </div>
        </div>
      </div>
    </footer>
  );
}
