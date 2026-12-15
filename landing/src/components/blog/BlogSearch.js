"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { buildBlogUrl } from "@/lib/blog";
import styles from "./journal.module.css";

export default function BlogSearch({
  initialQuery = "",
  selectedCategory = "All",
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [isPending, startTransition] = useTransition();

  const navigateWithQuery = (nextQuery) => {
    const targetUrl = buildBlogUrl({
      category: selectedCategory,
      q: nextQuery,
      page: 1,
    });
    startTransition(() => {
      router.push(targetUrl);
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    navigateWithQuery(query);
  };

  const handleClear = () => {
    setQuery("");
    if (initialQuery) {
      navigateWithQuery("");
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={styles.searchForm}
      role="search"
      aria-label="Search The SORA Journal"
    >
      <div className={styles.searchInputWrap}>
        <Search size={17} className={styles.searchIcon} aria-hidden="true" />
        <label htmlFor="sora-journal-search" className="sr-only">
          Search articles
        </label>
        <input
          id="sora-journal-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search articles..."
          className={styles.searchInput}
        />
        {query && (
          <button
            type="button"
            onClick={handleClear}
            className={styles.searchClearBtn}
            aria-label="Clear search query"
          >
            <X size={15} aria-hidden="true" />
          </button>
        )}
      </div>

      <button
        type="submit"
        disabled={isPending}
        className={styles.searchSubmitBtn}
      >
        {isPending ? "Searching..." : "Search"}
      </button>
    </form>
  );
}
