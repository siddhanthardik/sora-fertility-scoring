import Link from "next/link";
import { buildBlogUrl } from "@/lib/blog";
import styles from "./journal.module.css";

export default function BlogTopicNavigation({
  categories = [],
  categoryCounts = {},
  selectedCategory = "All",
  searchQuery = "",
}) {
  return (
    <section
      className={styles.topicSection}
      aria-label="Explore articles by topic"
    >
      <div className={styles.inner}>
        <div className={styles.topicBar}>
          <span className={styles.topicLabel}>Explore by Topic</span>

          <nav
            className={styles.topicList}
            aria-label="Journal topic filters"
          >
            {categories.map((category) => {
              const isActive =
                selectedCategory.toLowerCase() === category.toLowerCase();
              const count = Number(categoryCounts[category] ?? 0);
              const isEmptyCategory = category !== "All" && count === 0;
              const href = buildBlogUrl({
                category,
                q: searchQuery,
                page: 1,
              });

              return (
                <Link
                  key={category}
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className={`${styles.topicChip} ${
                    isActive ? styles.topicChipActive : ""
                  } ${!isActive && isEmptyCategory ? styles.topicChipEmpty : ""}`}
                >
                  <span>{category === "All" ? "All Articles" : category}</span>
                  <span className={styles.topicCount}>({count})</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </section>
  );
}
