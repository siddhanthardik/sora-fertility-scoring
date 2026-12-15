import { BlogLandingPage } from "@/components/blog";
import {
  fetchJournalListing,
  JOURNAL_PAGE_SIZE,
  normalizeCategory,
  normalizePage,
  normalizeSearchQuery,
} from "@/lib/blog";
import { buildMetadata, getStructuredData } from "@/lib/seo";

export async function generateMetadata({ searchParams }) {
  const params = (await searchParams) || {};
  const selectedCategory =
    typeof params.category === "string" && params.category && params.category !== "All"
      ? params.category
      : null;
  const hasSearchOrPage = Boolean(
    normalizeSearchQuery(params.q) || normalizePage(params.page) > 1
  );

  const base = await buildMetadata(
    "/blog",
    "Articles & Guides | SORA Fertility",
    "Practical information about fertility, menstrual health, PCOS and pregnancy preparation."
  );

  return {
    ...base,
    alternates: {
      canonical: base.alternates?.canonical || "https://sorafertility.com/blog",
    },
    robots: selectedCategory
      ? { index: false, follow: true }
      : hasSearchOrPage
      ? { index: false, follow: true }
      : base.robots || { index: true, follow: true },
  };
}

function buildFallbackJournalJsonLd(posts = []) {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "The SORA Journal",
    description:
      "Practical information about fertility, menstrual health, PCOS and pregnancy preparation.",
    url: "https://sorafertility.com/blog",
    publisher: {
      "@type": "Organization",
      name: "SORA Fertility",
      logo: {
        "@type": "ImageObject",
        url: "https://sorafertility.com/sora-logo.png",
      },
    },
    blogPost: posts.map((post) => ({
      "@type": "BlogPosting",
      headline: post.title,
      url: `https://sorafertility.com/blog/${post.slug}`,
      ...(post.cover_image ? { image: post.cover_image } : {}),
      ...(post.published_at || post.created_at
        ? {
            datePublished: new Date(
              post.published_at || post.created_at
            ).toISOString(),
          }
        : {}),
      ...(post.author_name
        ? {
            author: {
              "@type": "Person",
              name: post.author_name,
            },
          }
        : {}),
    })),
  });
}

export default async function BlogIndex({ searchParams }) {
  const params = (await searchParams) || {};
  const selectedCategory = normalizeCategory(params.category);
  const searchQuery = normalizeSearchQuery(params.q);
  const requestedPage = normalizePage(params.page);

  const [dbJsonLd, listing] = await Promise.all([
    getStructuredData("/blog"),
    fetchJournalListing({
      category: selectedCategory,
      q: searchQuery,
      page: requestedPage,
      pageSize: JOURNAL_PAGE_SIZE,
    }),
  ]);

  const structuredPosts = [
    ...(listing.featuredPost ? [listing.featuredPost] : []),
    ...listing.articles,
  ];
  const jsonLd = dbJsonLd || buildFallbackJournalJsonLd(structuredPosts);

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd }}
        />
      )}
      <BlogLandingPage
        selectedCategory={selectedCategory}
        searchQuery={searchQuery}
        categories={listing.categories}
        categoryCounts={listing.categoryCounts}
        featuredPost={listing.featuredPost}
        articles={listing.articles}
        pagination={listing.pagination}
        error={listing.error}
      />
    </>
  );
}
