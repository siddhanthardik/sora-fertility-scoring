import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";
import BlogHero from "./BlogHero";
import BlogTopicNavigation from "./BlogTopicNavigation";
import FeaturedArticle from "./FeaturedArticle";
import LatestArticles from "./LatestArticles";
import BlogPagination from "./BlogPagination";
import NewsletterSection from "./NewsletterSection";
import styles from "./journal.module.css";

export default function BlogLandingPage({
  fontClassName = "",
  selectedCategory = "All",
  searchQuery = "",
  categories = [],
  categoryCounts = {},
  featuredPost = null,
  articles = [],
  pagination = null,
  error = null,
}) {
  return (
    <div className={`${styles.journalPage} ${fontClassName}`.trim()}>
      <Navbar />

      <main className={styles.main}>
        <BlogHero
          initialQuery={searchQuery}
          selectedCategory={selectedCategory}
        />

        <BlogTopicNavigation
          categories={categories}
          categoryCounts={categoryCounts}
          selectedCategory={selectedCategory}
          searchQuery={searchQuery}
        />

        <div className={styles.contentBand}>
          <div className={styles.inner}>
            {featuredPost && !error && <FeaturedArticle post={featuredPost} />}

            <LatestArticles
              articles={articles}
              selectedCategory={selectedCategory}
              searchQuery={searchQuery}
              totalItems={pagination?.totalItems ?? articles.length}
              error={error}
            />

            {!error && (
              <BlogPagination
                pagination={pagination}
                selectedCategory={selectedCategory}
                searchQuery={searchQuery}
              />
            )}
          </div>
        </div>

        <NewsletterSection />
      </main>

      <Footer />
    </div>
  );
}
