import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  BLOG_CATEGORIES,
  buildBlogUrl,
  computePaginationState,
  estimateReadMinutes,
  filterAndPaginatePosts,
  formatPublishDate,
  isOptimizableImageUrl,
  normalizeCategory,
  normalizePage,
  normalizeSearchQuery,
  sanitizePostgrestIlikeTerm,
  toBlogCardDTO,
} from "../src/lib/blog.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const landingRoot = path.resolve(__dirname, "..");

function makeMockPosts(count) {
  const categories = ["Fertility", "PCOS", "Pregnancy", "Egg Freezing"];
  return Array.from({ length: count }, (_, idx) => {
    const num = idx + 1;
    const category = categories[idx % categories.length];
    const day = String(Math.max(1, 28 - idx)).padStart(2, "0");
    return {
      id: `mock-${num}`,
      slug: `mock-article-${num}`,
      title:
        category === "PCOS"
          ? `PCOS Insulin & Hormonal Guide ${num}`
          : `${category} Editorial Guide ${num}`,
      excerpt: `Evidence-aligned summary for ${category.toLowerCase()} topic ${num}.`,
      category,
      cover_image: `https://example.supabase.co/storage/v1/object/public/blog_images/mock-${num}.webp`,
      author_name: "SORA Team",
      published: true,
      published_at: null,
      created_at: `2026-06-${day}T10:00:00.000Z`,
      content: `<p>${"word ".repeat(400)}</p>`,
    };
  });
}

test("3-article real-world shape yields 1 featured article and 2 latest articles with 1 page", () => {
  const threePosts = makeMockPosts(3);
  const result = filterAndPaginatePosts(threePosts, { page: 1, pageSize: 6 });

  assert.equal(result.featuredPost.id, "mock-1");
  assert.equal(result.articles.length, 2);
  assert.deepEqual(
    result.articles.map((a) => a.id),
    ["mock-2", "mock-3"]
  );
  assert.equal(result.pagination.totalItems, 2);
  assert.equal(result.pagination.totalPages, 1);
  assert.equal(result.pagination.hasPrevious, false);
  assert.equal(result.pagination.hasNext, false);
});

test("multi-page pagination slices 16 mock articles cleanly across 3 pages without duplicating featured post", () => {
  const sixteenPosts = makeMockPosts(16);

  const page1 = filterAndPaginatePosts(sixteenPosts, { page: 1, pageSize: 6 });
  assert.equal(page1.featuredPost.id, "mock-1");
  assert.equal(page1.articles.length, 6);
  assert.deepEqual(
    page1.articles.map((a) => a.id),
    ["mock-2", "mock-3", "mock-4", "mock-5", "mock-6", "mock-7"]
  );
  assert.equal(page1.pagination.totalItems, 15);
  assert.equal(page1.pagination.totalPages, 3);
  assert.equal(page1.pagination.hasPrevious, false);
  assert.equal(page1.pagination.hasNext, true);

  const page2 = filterAndPaginatePosts(sixteenPosts, { page: 2, pageSize: 6 });
  assert.equal(page2.articles.length, 6);
  assert.deepEqual(
    page2.articles.map((a) => a.id),
    ["mock-8", "mock-9", "mock-10", "mock-11", "mock-12", "mock-13"]
  );
  assert.equal(page2.pagination.hasPrevious, true);
  assert.equal(page2.pagination.hasNext, true);

  const page3 = filterAndPaginatePosts(sixteenPosts, { page: 3, pageSize: 6 });
  assert.equal(page3.articles.length, 3);
  assert.deepEqual(
    page3.articles.map((a) => a.id),
    ["mock-14", "mock-15", "mock-16"]
  );
  assert.equal(page3.pagination.hasPrevious, true);
  assert.equal(page3.pagination.hasNext, false);

  // Out-of-bounds page clamps cleanly to last valid page
  const clamped = filterAndPaginatePosts(sixteenPosts, { page: 99, pageSize: 6 });
  assert.equal(clamped.pagination.currentPage, 3);
  assert.equal(clamped.articles.length, 3);
});

test("combined category + search filtering and pagination work together cleanly", () => {
  const posts = makeMockPosts(24);
  const filteredPage1 = filterAndPaginatePosts(posts, {
    category: "PCOS",
    q: "insulin",
    page: 1,
    pageSize: 4,
  });

  // 24 posts across 4 categories -> 6 PCOS posts
  assert.equal(filteredPage1.featuredPost, null);
  assert.equal(filteredPage1.pagination.totalItems, 6);
  assert.equal(filteredPage1.pagination.totalPages, 2);
  assert.equal(filteredPage1.articles.length, 4);
  assert.ok(filteredPage1.articles.every((a) => a.category === "PCOS"));

  const filteredPage2 = filterAndPaginatePosts(posts, {
    category: "PCOS",
    q: "insulin",
    page: 2,
    pageSize: 4,
  });
  assert.equal(filteredPage2.articles.length, 2);
  assert.equal(filteredPage2.pagination.hasPrevious, true);
  assert.equal(filteredPage2.pagination.hasNext, false);
});

test("computePaginationState generates condensed ellipsis items for large page counts", () => {
  const state = computePaginationState({ totalItems: 72, page: 5, pageSize: 6 });
  assert.equal(state.totalPages, 12);
  assert.equal(state.currentPage, 5);
  assert.deepEqual(state.items, [
    1,
    "ellipsis-start",
    4,
    5,
    6,
    "ellipsis-end",
    12,
  ]);
});

test("buildBlogUrl preserves category and search filters across pages and omits defaults", () => {
  assert.equal(buildBlogUrl({ category: "All", q: "", page: 1 }), "/blog");
  assert.equal(
    buildBlogUrl({ category: "PCOS", q: "", page: 1 }),
    "/blog?category=PCOS"
  );
  assert.equal(
    buildBlogUrl({ category: "All", q: "low amh", page: 1 }),
    "/blog?q=low+amh"
  );
  assert.equal(
    buildBlogUrl({ category: "Egg Freezing", q: "amh", page: 3 }),
    "/blog?category=Egg+Freezing&q=amh&page=3"
  );
});

test("helper utilities sanitize inputs, strip HTML content from DTOs, and never fabricate missing metadata", () => {
  assert.deepEqual(BLOG_CATEGORIES, [
    "All",
    "Fertility",
    "PCOS",
    "Pregnancy",
    "Egg Freezing",
  ]);
  assert.equal(normalizeCategory("pcos"), "PCOS");
  assert.equal(normalizeCategory(""), "All");
  assert.equal(normalizePage("-5"), 1);
  assert.equal(normalizePage("abc"), 1);
  assert.equal(normalizeSearchQuery("  low   amh  "), "low amh");
  assert.equal(sanitizePostgrestIlikeTerm("amh, (test)%_\\"), "amh test");

  assert.equal(estimateReadMinutes(""), null);
  assert.equal(estimateReadMinutes("<p>Hello world</p>"), 1);
  assert.equal(formatPublishDate(null), "");

  const dto = toBlogCardDTO({
    id: "1",
    slug: "test",
    title: "Test Title",
    excerpt: "Short excerpt",
    category: "Fertility",
    cover_image: null,
    author_name: "",
    created_at: "2026-06-15T13:37:09.76178+00:00",
    content: "<p>One two three</p>",
  });
  assert.equal(dto.content, undefined);
  assert.equal(dto.readMinutes, 1);
  assert.equal(dto.displayDate, "Jun 15, 2026");

  assert.equal(
    isOptimizableImageUrl(
      "https://crxwaihhwcqgxarikyyw.supabase.co/storage/v1/object/public/blog_images/1.webp"
    ),
    true
  );
  assert.equal(isOptimizableImageUrl("/sora-logo.png"), true);
  assert.equal(isOptimizableImageUrl("https://untrusted-host.example/a.jpg"), false);
});

test("blog/[slug] CSS module remains separated and untouched for article detail views", () => {
  const detailCss = fs.readFileSync(
    path.join(landingRoot, "src/app/blog/page.module.css"),
    "utf8"
  );
  assert.match(detailCss, /\.articleLayout/);
  assert.match(detailCss, /\.blogContent/);
  assert.match(detailCss, /\.relatedPosts/);
  assert.match(detailCss, /\.sidebarCard/);

  const slugSrc = fs.readFileSync(
    path.join(landingRoot, "src/app/blog/[slug]/page.js"),
    "utf8"
  );
  assert.match(slugSrc, /import styles from "\.\.\/page\.module\.css"/);
});

test("editorial copy excludes generic AI marketing phrases across /blog and /blog/[slug]", () => {
  const filesToCheck = [
    "src/app/blog/page.js",
    "src/app/blog/[slug]/page.js",
    "src/components/blog/BlogHero.js",
    "src/components/blog/BlogSearch.js",
    "src/components/blog/BlogTopicNavigation.js",
    "src/components/blog/FeaturedArticle.js",
    "src/components/blog/LatestArticles.js",
    "src/components/blog/NewsletterSection.js",
  ];
  const bannedPhrases = [
    "SORA Fertility · Editorial Publication",
    "Evidence-aligned reading",
    "evidence-aligned reading",
    "Clinical clarity",
    "clinical clarity",
    "Empower your journey",
    "Your trusted companion",
    "Navigate your fertility journey",
    "Curated insights",
    "Discover the science",
    "The SORA Dispatch",
  ];

  for (const rel of filesToCheck) {
    const content = fs.readFileSync(path.join(landingRoot, rel), "utf8");
    for (const phrase of bannedPhrases) {
      assert.equal(
        content.includes(phrase),
        false,
        `Found banned phrase "${phrase}" in ${rel}`
      );
    }
  }
});
