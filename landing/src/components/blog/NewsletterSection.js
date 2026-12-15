import SubscribeForm from "@/app/components/SubscribeForm";
import styles from "./journal.module.css";

export default function NewsletterSection() {
  return (
    <section
      className={styles.newsletterBand}
      aria-labelledby="journal-newsletter-heading"
    >
      <div className={styles.inner}>
        <div className={styles.newsletterCard}>
          <div>
            <h2 id="journal-newsletter-heading" className={styles.newsletterTitle}>
              Stay informed
            </h2>
            <p className={styles.newsletterDesc}>
              Get occasional updates when we publish new articles and guides.
            </p>
          </div>

          <div className={styles.newsletterFormArea}>
            <SubscribeForm
              variant="inline"
              source="blog-journal"
              buttonLabel="Subscribe"
              placeholder="Your email address"
            />
            <p className={styles.newsletterPrivacy}>
              Unsubscribe whenever you like.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
