import { ExternalLink, Mail, MapPin, ShieldCheck } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { buildMetadata } from "@/lib/seo";
import styles from "../components/LegalPage.module.css";

export async function generateMetadata() {
  return buildMetadata(
    "/privacy-policy",
    "Privacy Policy | SORA Fertility",
    "Read how SORA Fertility collects, protects, and safeguards your personal and reproductive-health data across our assessments, tools, and My Journey."
  );
}

export default function PrivacyPolicy() {
  return (
    <div className={styles.page}>
      <Navbar />

      <main className={styles.main}>
        <div className={styles.layout}>
          <aside className={styles.toc} aria-label="On this page">
            <div className={styles.tocTitle}>On This Page</div>
            <ul className={styles.tocList}>
              <li><a href="#collect" className={styles.tocLink}>1. Information We Collect</a></li>
              <li><a href="#use" className={styles.tocLink}>2. How We Use Your Information</a></li>
              <li><a href="#security" className={styles.tocLink}>3. Data Security &amp; Compliance</a></li>
              <li><a href="#adsense" className={styles.tocLink}>4. Third-Party Advertising</a></li>
              <li><a href="#contact" className={styles.tocLink}>5. Contact Us</a></li>
            </ul>
          </aside>

          <article className={styles.article}>
            <span className={styles.eyebrowBadge}>
              <ShieldCheck size={14} aria-hidden="true" />
              Legal &amp; Privacy
            </span>
            <h1 className={styles.title}>Privacy Policy</h1>
            <p className={styles.updated}>Last Updated: June 8, 2026</p>

            <div className={styles.body}>
              <p>
                At SORA Fertility, we recognize that reproductive health and wellness data is deeply personal. This Privacy Policy explains how SORA Fertility collects, uses, discloses, and safeguards your personal and health-related information when you visit our website, use our free planning tools, or engage with your personalized My Journey workspace.
              </p>

              <h2 id="collect">1. Information We Collect</h2>
              <p>
                Depending on how you interact with SORA Fertility, we may collect the following categories of information:
              </p>
              <ul>
                <li><strong>Personal Identifiers:</strong> Information you voluntarily provide when creating an account or subscribing to updates, such as your name, email address, and preferred language or region.</li>
                <li><strong>Self-Reported Cycle &amp; Reproductive Health Inputs:</strong> Data you choose to enter into our fertility calculators, PCOS symptom trackers, or My Journey workspace, including menstrual cycle dates, ovulation observations, and wellness notes.</li>
                <li><strong>Technical Usage Data:</strong> Automatically collected device and browser metadata, such as IP address (anonymized where required), browser type, operating system, and pages visited, used to maintain platform stability and security.</li>
              </ul>

              <h2 id="use">2. How We Use Your Information</h2>
              <p>
                We process your information strictly for purposes that support your wellness experience and our core platform operations:
              </p>
              <ul>
                <li><strong>Personalized Planning Tools:</strong> Generating tailored cycle predictions, ovulation windows, and educational insights based on the inputs you provide.</li>
                <li><strong>Account &amp; Journey Workspace Sync:</strong> Saving your preferences, bookmarked articles, and historical logs securely across your sessions.</li>
                <li><strong>Service Reliability:</strong> Monitoring system performance, diagnosing technical issues, and protecting against unauthorized access or abuse.</li>
              </ul>

              <h2 id="security">3. Data Security and Healthcare Compliance</h2>
              <p>
                Protecting your sensitive health information is foundational to our architecture. All data transmitted between your device and SORA Fertility servers is encrypted in transit using industry-standard TLS protocols, and stored data is protected at rest. Where applicable, our data handling practices align with HIPAA and GDPR principles, ensuring you retain the right to access, export, or delete your data.
              </p>

              <h2 id="adsense">4. Third-Party Advertising and Google AdSense</h2>
              <p>
                To keep our core educational articles and free tools accessible to everyone, SORA Fertility may display third-party advertisements served through Google AdSense. Google and its partners use cookies to serve ads based on your prior visits to this website or other websites on the Internet.
              </p>
              <p>
                You may opt out of personalized advertising at any time using the links below:
              </p>
              <div className={styles.externalBtnRow}>
                <a
                  href="https://www.google.com/settings/ads"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.externalBtn}
                >
                  <span>Google Ads Settings</span>
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
                <a
                  href="https://www.aboutads.info"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.externalBtn}
                >
                  <span>Network Advertising Initiative Opt-Out</span>
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              </div>

              <h2 id="contact">5. Contact Us</h2>
              <p>
                If you have questions about this Privacy Policy, wish to exercise your data protection rights, or would like to contact our Data Protection Officer, please reach out directly:
              </p>
              <div className={styles.contactCard}>
                <div className={styles.contactCardRow}>
                  <span className={styles.contactCardIcon}>
                    <Mail size={16} aria-hidden="true" />
                  </span>
                  <div>
                    <span className={styles.contactCardLabel}>Privacy &amp; Data Inquiries</span>
                    <a href="mailto:privacy@sorafertility.com" className={styles.contactCardValue}>
                      privacy@sorafertility.com
                    </a>
                  </div>
                </div>
                <div className={styles.contactCardRow}>
                  <span className={styles.contactCardIcon}>
                    <MapPin size={16} aria-hidden="true" />
                  </span>
                  <div>
                    <span className={styles.contactCardLabel}>Mailing Address</span>
                    <address className={styles.contactCardValue}>
                      SORA Fertility Data Protection Officer<br />
                      123 Innovation Drive<br />
                      London, UK E1 6AN
                    </address>
                  </div>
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
