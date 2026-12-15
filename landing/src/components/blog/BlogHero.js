import BlogSearch from "./BlogSearch";
import styles from "./journal.module.css";

export default function BlogHero({
  initialQuery = "",
  selectedCategory = "All",
}) {
  return (
    <section className={styles.heroSection}>
      <div className={styles.inner}>
        <div className={styles.heroContent}>
          <h1 className={styles.heroTitle}>Articles &amp; Guides</h1>

          <p className={styles.heroIntro}>
            Practical information about fertility, menstrual health, PCOS and
            pregnancy preparation.
          </p>

          <BlogSearch
            key={initialQuery}
            initialQuery={initialQuery}
            selectedCategory={selectedCategory}
          />
        </div>
      </div>
    </section>
  );
}
