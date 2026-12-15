import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buildBlogUrl } from "@/lib/blog";
import styles from "./journal.module.css";

export default function BlogPagination({
  pagination,
  selectedCategory = "All",
  searchQuery = "",
}) {
  if (!pagination || pagination.totalPages <= 1) {
    return null;
  }

  const { currentPage, totalPages, totalItems, hasPrevious, hasNext, items } =
    pagination;

  const prevHref = buildBlogUrl({
    category: selectedCategory,
    q: searchQuery,
    page: Math.max(1, currentPage - 1),
  });
  const nextHref = buildBlogUrl({
    category: selectedCategory,
    q: searchQuery,
    page: Math.min(totalPages, currentPage + 1),
  });

  return (
    <nav className={styles.paginationNav} aria-label="Article pagination">
      <span className={styles.paginationSummary}>
        Page {currentPage} of {totalPages} &middot; {totalItems}{" "}
        {totalItems === 1 ? "article" : "articles"}
      </span>

      <div className={styles.paginationControls}>
        {hasPrevious ? (
          <Link
            href={prevHref}
            className={styles.pageBtn}
            aria-label="Previous page"
          >
            <ChevronLeft size={16} aria-hidden="true" />
            <span>Previous</span>
          </Link>
        ) : (
          <span
            className={`${styles.pageBtn} ${styles.pageBtnDisabled}`}
            aria-disabled="true"
          >
            <ChevronLeft size={16} aria-hidden="true" />
            <span>Previous</span>
          </span>
        )}

        {items.map((item) => {
          if (typeof item === "string") {
            return (
              <span key={item} className={styles.pageEllipsis} aria-hidden="true">
                &hellip;
              </span>
            );
          }

          const isCurrent = item === currentPage;
          const pageHref = buildBlogUrl({
            category: selectedCategory,
            q: searchQuery,
            page: item,
          });

          return (
            <Link
              key={item}
              href={pageHref}
              aria-current={isCurrent ? "page" : undefined}
              aria-label={`Page ${item}`}
              className={`${styles.pageBtn} ${
                isCurrent ? styles.pageBtnActive : ""
              }`}
            >
              {item}
            </Link>
          );
        })}

        {hasNext ? (
          <Link
            href={nextHref}
            className={styles.pageBtn}
            aria-label="Next page"
          >
            <span>Next</span>
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
        ) : (
          <span
            className={`${styles.pageBtn} ${styles.pageBtnDisabled}`}
            aria-disabled="true"
          >
            <span>Next</span>
            <ChevronRight size={16} aria-hidden="true" />
          </span>
        )}
      </div>
    </nav>
  );
}
