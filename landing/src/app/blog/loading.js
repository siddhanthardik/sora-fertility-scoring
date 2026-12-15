import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";
import styles from "@/components/blog/journal.module.css";

export default function BlogLoading() {
  return (
    <div className={styles.journalPage} aria-busy="true" aria-label="Loading The SORA Journal">
      <Navbar />

      <main className={styles.main}>
        <section className={styles.heroSection}>
          <div className={styles.inner}>
            <div className={styles.heroContent}>
              <div
                className={styles.skeletonBlock}
                style={{ width: "180px", height: "14px", marginBottom: "16px" }}
              />
              <div
                className={styles.skeletonBlock}
                style={{ width: "320px", maxWidth: "100%", height: "46px", marginBottom: "16px" }}
              />
              <div
                className={styles.skeletonBlock}
                style={{ width: "520px", maxWidth: "100%", height: "20px", marginBottom: "28px" }}
              />
              <div
                className={styles.skeletonBlock}
                style={{ width: "460px", maxWidth: "100%", height: "44px" }}
              />
            </div>
          </div>
        </section>

        <div className={styles.contentBand}>
          <div className={styles.inner}>
            <div className={styles.featuredSection}>
              <div
                className={styles.skeletonBlock}
                style={{ width: "100%", height: "340px", borderRadius: "16px" }}
              />
            </div>

            <div className={styles.articlesGridTwo}>
              {[1, 2].map((idx) => (
                <div
                  key={idx}
                  className={styles.skeletonBlock}
                  style={{ width: "100%", height: "360px", borderRadius: "12px" }}
                />
              ))}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
