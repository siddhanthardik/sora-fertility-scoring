import { Mail, MapPin, Stethoscope } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { buildMetadata } from "@/lib/seo";
import styles from "../components/LegalPage.module.css";

export async function generateMetadata() {
  return buildMetadata(
    "/terms-of-service",
    "Terms of Service | SORA Fertility",
    "Review SORA Fertility's Terms of Service, educational medical disclaimer, user responsibilities, and service policies."
  );
}

export default function TermsOfService() {
  return (
    <div className={styles.page}>
      <Navbar />

      <main className={styles.main}>
        <div className={styles.layout}>
          <aside className={styles.toc} aria-label="On this page">
            <div className={styles.tocTitle}>On This Page</div>
            <ul className={styles.tocList}>
              <li><a href="#acceptance" className={styles.tocLink}>1. Acceptance of Terms</a></li>
              <li><a href="#disclaimer" className={styles.tocLink}>2. Medical Disclaimer</a></li>
              <li><a href="#responsibilities" className={styles.tocLink}>3. User Responsibilities</a></li>
              <li><a href="#availability" className={styles.tocLink}>4. Service Availability</a></li>
              <li><a href="#liability" className={styles.tocLink}>5. Limitation of Liability</a></li>
              <li><a href="#contact" className={styles.tocLink}>6. Contact Us</a></li>
            </ul>
          </aside>

          <article className={styles.article}>
            <span className={styles.eyebrowBadge}>Legal &amp; Terms</span>
            <h1 className={styles.title}>Terms of Service</h1>
            <p className={styles.updated}>Last Updated: June 8, 2026</p>

            <div className={styles.body}>
              <p>
                Welcome to SORA Fertility. These Terms of Service (&quot;Terms&quot;) govern your access to and use of the SORA Fertility website, digital tools, educational resources, and personalized reproductive-health companion services (collectively, the &quot;SORA Fertility Services&quot;). By accessing or using our platform, you agree to be bound by these Terms and our Privacy Policy.
              </p>

              <h2 id="acceptance">1. Acceptance of Terms</h2>
              <p>
                By creating an account, browsing our educational library, or using any of our free cycle-tracking or PCOS assessment tools, you confirm that you are at least 18 years of age (or the age of majority in your jurisdiction) and have the legal capacity to enter into a binding agreement.
              </p>
              <p>
                If you are accessing SORA Fertility Services on behalf of a clinic, organization, or another individual, you represent that you have the authority to bind that entity to these Terms.
              </p>

              <h2 id="disclaimer">2. Medical Disclaimer</h2>
              <div className={styles.callout}>
                <div className={styles.calloutHeader}>
                  <Stethoscope size={17} className={styles.calloutIcon} aria-hidden="true" />
                  <span>We are not a healthcare provider</span>
                </div>
                <p style={{ margin: 0 }}>
                  SORA Fertility provides educational content, cycle-tracking utilities, and wellness insights for informational purposes only. We are not a healthcare provider, and our services do not constitute medical advice, clinical diagnosis, or treatment.
                </p>
                <p style={{ margin: 0 }}>
                  Licensed clinicians and your personal healthcare team retain full responsibility for patient care, medical decisions, and treatment plans. Never disregard professional medical advice or delay seeking care because of information you have read on SORA Fertility.
                </p>
              </div>

              <h2 id="responsibilities">3. User Responsibilities</h2>
              <p>
                You are responsible for maintaining the confidentiality of your account credentials and for all activities that occur under your account. When using SORA Fertility Services, you agree to:
              </p>
              <ul>
                <li>Provide accurate, current, and complete information when creating your profile or using our tracking tools.</li>
                <li>Use the platform strictly for lawful, personal, or authorized clinical purposes in compliance with applicable regulations (e.g., HIPAA, GDPR).</li>
                <li>Refrain from attempting to reverse-engineer, scrape, or disrupt the integrity or security of our systems.</li>
                <li>Respect the intellectual property rights of SORA Fertility and our contributing medical authors.</li>
              </ul>

              <h2 id="availability">4. Service Availability</h2>
              <p>
                We strive to ensure that SORA Fertility Services are reliable, accurate, and continuously accessible. However, we do not guarantee uninterrupted or error-free operation. We may occasionally perform scheduled maintenance, deploy updates, or modify features to improve the experience.
              </p>

              <h2 id="liability">5. Limitation of Liability</h2>
              <p>
                To the fullest extent permitted by applicable law, SORA Fertility and its affiliates, officers, employees, and medical advisors shall not be liable for any indirect, incidental, special, consequential, or punitive damages arising out of or related to your use of, or inability to use, the SORA Fertility Services.
              </p>

              <h2 id="contact">6. Contact Us</h2>
              <p>
                If you have any questions, concerns, or requests regarding these Terms of Service, please reach out to our legal and compliance team:
              </p>
              <div className={styles.contactCard}>
                <div className={styles.contactCardTop}>
                  <div className={styles.contactCardRow}>
                    <span className={styles.contactCardIcon}>
                      <Mail size={16} aria-hidden="true" />
                    </span>
                    <a href="mailto:legal@sorafertility.com" className={styles.contactCardValue}>
                      legal@sorafertility.com
                    </a>
                  </div>
                  <a href="mailto:legal@sorafertility.com" className={styles.contactActionBtn}>
                    Email Legal Team
                  </a>
                </div>
                <div className={styles.contactCardRow}>
                  <span className={styles.contactCardIcon}>
                    <MapPin size={16} aria-hidden="true" />
                  </span>
                  <address className={styles.contactCardValue}>
                    SORA Fertility Inc.<br />
                    548 Market Street, Suite 41290<br />
                    San Francisco, CA 94104, United States
                  </address>
                </div>
              </div>
            </div>
          </article>
        </div>
      </main>

      <Footer />
    </div>
  );
}
