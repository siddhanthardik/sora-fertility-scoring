import { Cookie, ExternalLink, Mail } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { buildMetadata } from "@/lib/seo";
import styles from "../components/LegalPage.module.css";

export async function generateMetadata() {
  return buildMetadata(
    "/cookie-policy",
    "Cookie Policy | SORA Fertility",
    "Learn how SORA Fertility uses essential, functional, and analytics cookies and how you can manage your cookie preferences."
  );
}

export default function CookiePolicy() {
  return (
    <div className={styles.page}>
      <Navbar />

      <main className={styles.main}>
        <div className={styles.layout}>
          <aside className={styles.toc} aria-label="On this page">
            <div className={styles.tocTitle}>On This Page</div>
            <ul className={styles.tocList}>
              <li><a href="#what" className={styles.tocLink}>1. What Are Cookies?</a></li>
              <li><a href="#why" className={styles.tocLink}>2. Why We Use Cookies</a></li>
              <li><a href="#types" className={styles.tocLink}>3. Types of Cookies We Use</a></li>
              <li><a href="#control" className={styles.tocLink}>4. How Can I Control Cookies?</a></li>
              <li><a href="#contact" className={styles.tocLink}>5. Contact Us</a></li>
            </ul>
          </aside>

          <article className={styles.article}>
            <span className={styles.eyebrowBadge}>
              <Cookie size={14} aria-hidden="true" />
              Legal &amp; Cookies
            </span>
            <h1 className={styles.title}>Cookie Policy</h1>
            <p className={styles.updated}>Last Updated: June 8, 2026</p>

            <div className={styles.body}>
              <p>
                This Cookie Policy explains how SORA Fertility (&quot;we&quot;, &quot;us&quot;, and &quot;our&quot;) uses cookies and similar technologies to recognize you when you visit our websites. It explains what these technologies are and why we use them, as well as your rights to control our use of them.
              </p>

              <h2 id="what">1. What Are Cookies?</h2>
              <p>
                Cookies are small data files that are placed on your computer or mobile device when you visit a website. Cookies are widely used by website owners in order to make their websites work, or to work more efficiently, as well as to provide reporting information.
              </p>

              <h2 id="why">2. Why We Use Cookies</h2>
              <p>
                We use first-party and third-party cookies for several reasons. Some cookies are required for technical reasons in order for our websites to operate, and we refer to these as &quot;essential&quot; or &quot;strictly necessary&quot; cookies. Other cookies help us understand usage trends or support ad-supported free educational access.
              </p>

              <h2 id="types">3. Types of Cookies We Use</h2>
              <ul>
                <li><strong>Essential cookies:</strong> Strictly necessary to provide you with services available through our websites and to access secure areas (such as My Journey or the clinic portal).</li>
                <li><strong>Performance and functionality cookies:</strong> Used to enhance the performance and functionality of our websites, such as remembering preferences.</li>
                <li><strong>Analytics and customization cookies:</strong> Collect aggregate information to help us understand how our websites and free tools are being used.</li>
                <li><strong>Advertising cookies:</strong> Third-party vendors, including Google, use cookies to serve ads based on prior visits to this website or other websites.</li>
              </ul>

              <h2 id="control">4. How Can I Control Cookies?</h2>
              <p>
                You have the right to decide whether to accept or reject cookies. You can amend your web browser controls to accept or refuse cookies, or manage personalized Google advertising preferences directly:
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
              </div>

              <h2 id="contact">5. Contact Us</h2>
              <p>
                If you have any questions about our use of cookies or other technologies, please reach out to our privacy team:
              </p>
              <div className={styles.contactCard}>
                <div className={styles.contactCardTop}>
                  <div className={styles.contactCardRow}>
                    <span className={styles.contactCardIcon}>
                      <Mail size={16} aria-hidden="true" />
                    </span>
                    <div>
                      <span className={styles.contactCardLabel}>Privacy &amp; Cookie Inquiries</span>
                      <a href="mailto:privacy@sorafertility.com" className={styles.contactCardValue}>
                        privacy@sorafertility.com
                      </a>
                    </div>
                  </div>
                  <a href="mailto:privacy@sorafertility.com" className={styles.contactActionBtn}>
                    Email Privacy Team
                  </a>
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
