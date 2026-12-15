import Link from "next/link";
import ArticleCard from "./ArticleCard";
import styles from "./journal.module.css";

export default function LatestArticles({
  articles = [],
  selectedCategory = "All",
  searchQuery = "",
  totalItems = 0,
  error = null,
}) {
  const isFiltered = selectedCategory !== "All" || Boolean(searchQuery);

  let sectionHeading = "Latest Articles";

  if (searchQuery && selectedCategory !== "All") {
    sectionHeading = `${selectedCategory} results for "${searchQuery}"`;
  } else if (searchQuery) {
    sectionHeading = `Search results for "${searchQuery}"`;
  } else if (selectedCategory !== "All") {
    sectionHeading = `${selectedCategory}`;
  }

  const gridClassName =
    articles.length === 2 ? styles.articlesGridTwo : styles.articlesGrid;

  return (
    <section aria-labelledby="latest-articles-heading">
      <div className={styles.sectionHeader}>
        <div className={styles.sectionHeadingGroup}>
          <h2 id="latest-articles-heading" className={styles.sectionTitle}>
            {sectionHeading}
          </h2>
        </div>

        <div className={styles.sectionMeta}>
          {!error && (
            <span>
              {totalItems} {totalItems === 1 ? "article" : "articles"}
            </span>
          )}
          {isFiltered && (
            <Link href="/blog" className={styles.clearFilterLink}>
              Clear filters
            </Link>
          )}
        </div>
      </div>

      {error ? (
        <div className={styles.statePanel} role="alert">
          <h3 className={styles.stateTitle}>
            Unable to load articles right now
          </h3>
          <p className={styles.stateDesc}>{error}</p>
          <div className={styles.stateActions}>
            <Link href="/blog" className="sora-btn sora-btn-primary">
              Try again
            </Link>
            <Link href="/tools" className="sora-btn sora-btn-secondary">
              Free Tools
            </Link>
          </div>
        </div>
      ) : articles.length > 0 ? (
        <div className={gridClassName}>
          {articles.map((post) => (
            <ArticleCard key={post.id} post={post} />
          ))}
        </div>
      ) : (
        <div className={styles.statePanel}>
          <h3 className={styles.stateTitle}>
            {searchQuery
              ? `No articles matched "${searchQuery}"`
              : selectedCategory === "All"
              ? "No articles published yet"
              : `No ${selectedCategory} articles published yet`}
          </h3>
          <p className={styles.stateDesc}>
            {searchQuery
              ? "Try another keyword or browse all published articles and tools."
              : "New articles are added here as they are reviewed and published. In the meantime, you can browse all articles or use our free tools."}
          </p>

          <div className={styles.stateActions}>
            {isFiltered && (
              <Link href="/blog" className="sora-btn sora-btn-primary">
                All Articles
              </Link>
            )}
            <Link
              href="/fertility-assessment"
              className={
                isFiltered
                  ? "sora-btn sora-btn-secondary"
                  : "sora-btn sora-btn-primary"
              }
            >
              Fertility Assessment
            </Link>
            <Link href="/pcos-assessment" className="sora-btn sora-btn-secondary">
              PCOS Assessment
            </Link>
            <Link href="/tools" className="sora-btn sora-btn-secondary">
              Free Tools
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
