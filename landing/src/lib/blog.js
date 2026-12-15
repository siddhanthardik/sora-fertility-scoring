import { createClient } from "@supabase/supabase-js";

export const BLOG_CATEGORIES = [
  "All",
  "Fertility",
  "PCOS",
  "Pregnancy",
  "Egg Freezing",
];

export const JOURNAL_PAGE_SIZE = 6;

/**
 * Estimate reading time in minutes from HTML or plain-text article content.
 * Returns null when content is absent so missing data is never fabricated.
 */
export function estimateReadMinutes(content) {
  if (!content || typeof content !== "string") return null;
  const plain = content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const words = plain ? plain.split(" ").length : 0;
  if (!words) return null;
  return Math.max(1, Math.ceil(words / 200));
}

/**
 * Format an ISO or date-like value into a calm editorial date string (e.g. "Jun 15, 2026").
 * Returns an empty string when no valid date exists.
 */
export function formatPublishDate(dateValue) {
  if (!dateValue) return "";
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Convert a raw blog_posts database row into a lightweight listing DTO
 * without forwarding full HTML body content across the RSC boundary.
 */
export function toBlogCardDTO(post) {
  if (!post || typeof post !== "object") return null;
  const dateSource = post.published_at || post.created_at || null;
  return {
    id: post.id,
    slug: post.slug,
    title: post.title || "",
    excerpt: post.excerpt || "",
    category: post.category || "Fertility",
    cover_image: post.cover_image || null,
    author_name: post.author_name || "",
    published_at: post.published_at || null,
    created_at: post.created_at || null,
    displayDate: formatPublishDate(dateSource),
    readMinutes: estimateReadMinutes(post.content),
  };
}

export function normalizeCategory(rawCategory, availableCategories = BLOG_CATEGORIES) {
  if (typeof rawCategory !== "string") return "All";
  const trimmed = rawCategory.trim();
  if (!trimmed) return "All";
  const matched = availableCategories.find(
    (cat) => cat.toLowerCase() === trimmed.toLowerCase()
  );
  return matched || trimmed;
}

export function normalizeSearchQuery(rawQuery) {
  if (typeof rawQuery !== "string") return "";
  return rawQuery.replace(/\s+/g, " ").trim().slice(0, 100);
}

export function normalizePage(rawPage) {
  const parsed = Number.parseInt(String(rawPage ?? "1"), 10);
  if (Number.isNaN(parsed) || parsed < 1) return 1;
  return parsed;
}

/**
 * Determine whether a cover image URL matches Next.js configured image remotePatterns
 * or a root-relative path so next/image never throws on third-party URLs.
 */
export function isOptimizableImageUrl(src) {
  if (!src || typeof src !== "string") return false;
  const trimmed = src.trim();
  if (trimmed.startsWith("/")) return true;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return false;
    const isSupabaseHost =
      parsed.hostname.endsWith(".supabase.co") ||
      parsed.hostname.endsWith(".supabase.in");
    return isSupabaseHost && parsed.pathname.startsWith("/storage/v1/object/public/");
  } catch {
    return false;
  }
}

/**
 * Sanitize user search input before embedding inside a PostgREST `.or()` filter expression.
 */
export function sanitizePostgrestIlikeTerm(query) {
  return String(query || "")
    .replace(/[,()*\\]/g, " ")
    .replace(/[%_]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Build a clean canonical-friendly /blog URL preserving active filters and pagination.
 */
export function buildBlogUrl({ category = "All", q = "", page = 1 } = {}) {
  const params = new URLSearchParams();
  const cleanCategory = normalizeCategory(category);
  const cleanQ = normalizeSearchQuery(q);
  const cleanPage = normalizePage(page);

  if (cleanCategory && cleanCategory !== "All") {
    params.set("category", cleanCategory);
  }
  if (cleanQ) {
    params.set("q", cleanQ);
  }
  if (cleanPage > 1) {
    params.set("page", String(cleanPage));
  }

  const qs = params.toString();
  return qs ? `/blog?${qs}` : "/blog";
}

/**
 * Compute pagination metadata and condensed page items (numbers + "ellipsis" markers).
 */
export function computePaginationState({
  totalItems = 0,
  page = 1,
  pageSize = JOURNAL_PAGE_SIZE,
} = {}) {
  const safePageSize = Math.max(1, Number(pageSize) || JOURNAL_PAGE_SIZE);
  const safeTotal = Math.max(0, Number(totalItems) || 0);
  const totalPages = safeTotal === 0 ? 0 : Math.ceil(safeTotal / safePageSize);
  const requestedPage = normalizePage(page);
  const currentPage = totalPages === 0 ? 1 : Math.min(requestedPage, totalPages);
  const offset = (currentPage - 1) * safePageSize;

  const items = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i += 1) {
      items.push(i);
    }
  } else {
    items.push(1);
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    if (start > 2) items.push("ellipsis-start");
    for (let i = start; i <= end; i += 1) {
      items.push(i);
    }
    if (end < totalPages - 1) items.push("ellipsis-end");
    items.push(totalPages);
  }

  return {
    currentPage,
    totalPages,
    pageSize: safePageSize,
    totalItems: safeTotal,
    offset,
    hasPrevious: currentPage > 1 && totalPages > 0,
    hasNext: currentPage < totalPages,
    items,
  };
}

/**
 * Pure filtering & pagination helper used for unit testing pagination logic
 * with mock fixtures without touching production database records.
 */
export function filterAndPaginatePosts(
  posts = [],
  { category = "All", q = "", page = 1, pageSize = JOURNAL_PAGE_SIZE } = {}
) {
  const cleanCategory = normalizeCategory(category);
  const cleanQ = normalizeSearchQuery(q).toLowerCase();
  const isUnfiltered = cleanCategory === "All" && !cleanQ;

  const sorted = [...posts]
    .filter((p) => p && p.published !== false)
    .sort((a, b) => {
      const da = new Date(a.published_at || a.created_at || 0).getTime();
      const db = new Date(b.published_at || b.created_at || 0).getTime();
      return db - da;
    });

  const featuredPost = isUnfiltered && sorted.length > 0 ? sorted[0] : null;
  const pool = sorted.filter((post) => {
    if (featuredPost && post.id === featuredPost.id) return false;
    if (cleanCategory !== "All" && (post.category || "Fertility") !== cleanCategory) {
      return false;
    }
    if (cleanQ) {
      const haystack = `${post.title || ""} ${post.excerpt || ""} ${post.category || ""}`.toLowerCase();
      if (!haystack.includes(cleanQ)) return false;
    }
    return true;
  });

  const pagination = computePaginationState({
    totalItems: pool.length,
    page,
    pageSize,
  });

  const articles = pool
    .slice(pagination.offset, pagination.offset + pagination.pageSize)
    .map(toBlogCardDTO);

  return {
    featuredPost: featuredPost ? toBlogCardDTO(featuredPost) : null,
    articles,
    pagination,
  };
}

function getSupabaseBlogClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) return null;
  return createClient(supabaseUrl, supabaseKey);
}

/**
 * Fetch lightweight published topic counts across blog_posts without loading article bodies.
 */
export async function getPublishedTopicCounts() {
  const defaultCounts = Object.fromEntries(BLOG_CATEGORIES.map((c) => [c, 0]));
  const supabase = getSupabaseBlogClient();
  if (!supabase) {
    return { categories: BLOG_CATEGORIES, categoryCounts: defaultCounts };
  }

  try {
    const nowIso = new Date().toISOString();
    const { data, error } = await supabase
      .from("blog_posts")
      .select("category")
      .eq("published", true)
      .or(`published_at.is.null,published_at.lte.${nowIso}`);

    if (error || !Array.isArray(data)) {
      return { categories: BLOG_CATEGORIES, categoryCounts: defaultCounts };
    }

    const categoryCounts = { ...defaultCounts, All: data.length };
    const discovered = new Set(BLOG_CATEGORIES);

    for (const row of data) {
      const cat = (row.category || "Fertility").trim() || "Fertility";
      discovered.add(cat);
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    }

    return {
      categories: Array.from(discovered),
      categoryCounts,
    };
  } catch {
    return { categories: BLOG_CATEGORIES, categoryCounts: defaultCounts };
  }
}

/**
 * Fetch published blog posts from Supabase with server-side search, category filtering,
 * dynamic topic counts, and server-side range pagination.
 */
export async function fetchJournalListing({
  category = "All",
  q = "",
  page = 1,
  pageSize = JOURNAL_PAGE_SIZE,
} = {}) {
  const cleanCategory = normalizeCategory(category);
  const cleanQ = normalizeSearchQuery(q);
  const requestedPage = normalizePage(page);
  const isUnfiltered = cleanCategory === "All" && !cleanQ;

  const emptyPagination = computePaginationState({ totalItems: 0, page: 1, pageSize });
  const defaultCounts = Object.fromEntries(BLOG_CATEGORIES.map((c) => [c, 0]));

  const supabase = getSupabaseBlogClient();
  if (!supabase) {
    return {
      ok: false,
      error: "Editorial database connection is currently unavailable.",
      featuredPost: null,
      articles: [],
      categories: BLOG_CATEGORIES,
      categoryCounts: defaultCounts,
      pagination: emptyPagination,
      totalPublished: 0,
    };
  }

  try {
    const nowIso = new Date().toISOString();
    const publishedScheduleClause = `published_at.is.null,published_at.lte.${nowIso}`;

    // 1. Fetch lightweight category values across all published articles for accurate topic counts
    const { data: categoryRows, error: catError } = await supabase
      .from("blog_posts")
      .select("category")
      .eq("published", true)
      .or(publishedScheduleClause);

    if (catError) {
      return {
        ok: false,
        error: "We could not load The SORA Journal right now. Please try again shortly.",
        featuredPost: null,
        articles: [],
        categories: BLOG_CATEGORIES,
        categoryCounts: defaultCounts,
        pagination: emptyPagination,
        totalPublished: 0,
      };
    }

    const categoryCounts = { ...defaultCounts };
    const discoveredCategories = new Set(BLOG_CATEGORIES);
    const rows = Array.isArray(categoryRows) ? categoryRows : [];
    categoryCounts.All = rows.length;

    for (const row of rows) {
      const cat = (row.category || "Fertility").trim() || "Fertility";
      discoveredCategories.add(cat);
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    }

    const categories = Array.from(discoveredCategories);

    // 2. Determine Featured Article on unfiltered views (most recent published post)
    let featuredPostRow = null;
    if (isUnfiltered) {
      const { data: featuredData, error: featuredError } = await supabase
        .from("blog_posts")
        .select("id, title, slug, excerpt, category, cover_image, author_name, content, published_at, created_at")
        .eq("published", true)
        .or(publishedScheduleClause)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (featuredError) {
        return {
          ok: false,
          error: "We could not load The SORA Journal right now. Please try again shortly.",
          featuredPost: null,
          articles: [],
          categories,
          categoryCounts,
          pagination: emptyPagination,
          totalPublished: rows.length,
        };
      }

      featuredPostRow = featuredData || null;
    }

    // 3. Build server-side filtered & paginated query for Latest Articles
    const buildFilteredQuery = (from, to) => {
      let query = supabase
        .from("blog_posts")
        .select(
          "id, title, slug, excerpt, category, cover_image, author_name, content, published_at, created_at",
          { count: "exact" }
        )
        .eq("published", true);

      const safeSearch = sanitizePostgrestIlikeTerm(cleanQ);
      if (safeSearch) {
        query = query
          .or(publishedScheduleClause)
          .or(
            `title.ilike.%${safeSearch}%,excerpt.ilike.%${safeSearch}%,category.ilike.%${safeSearch}%`
          );
      } else {
        query = query.or(publishedScheduleClause);
      }

      if (cleanCategory !== "All") {
        query = query.eq("category", cleanCategory);
      }

      if (featuredPostRow?.id) {
        query = query.neq("id", featuredPostRow.id);
      }

      return query
        .order("created_at", { ascending: false })
        .range(from, to);
    };

    const initialOffset = (requestedPage - 1) * pageSize;
    let { data: listData, count, error: listError } = await buildFilteredQuery(
      initialOffset,
      initialOffset + pageSize - 1
    );

    if (listError) {
      return {
        ok: false,
        error: "We could not load articles right now. Please try again shortly.",
        featuredPost: null,
        articles: [],
        categories,
        categoryCounts,
        pagination: emptyPagination,
        totalPublished: rows.length,
      };
    }

    const totalMatching = Number.isFinite(count) ? count : (listData?.length || 0);
    const pagination = computePaginationState({
      totalItems: totalMatching,
      page: requestedPage,
      pageSize,
    });

    // If requested page exceeded totalPages, fetch the clamped last page
    if (totalMatching > 0 && requestedPage > pagination.totalPages) {
      const clampedRes = await buildFilteredQuery(
        pagination.offset,
        pagination.offset + pagination.pageSize - 1
      );
      if (!clampedRes.error && Array.isArray(clampedRes.data)) {
        listData = clampedRes.data;
      }
    }

    const articles = Array.isArray(listData) ? listData.map(toBlogCardDTO).filter(Boolean) : [];

    return {
      ok: true,
      error: null,
      featuredPost: featuredPostRow ? toBlogCardDTO(featuredPostRow) : null,
      articles,
      categories,
      categoryCounts,
      pagination,
      totalPublished: rows.length,
    };
  } catch {
    return {
      ok: false,
      error: "Unexpected error loading The SORA Journal. Please refresh and try again.",
      featuredPost: null,
      articles: [],
      categories: BLOG_CATEGORIES,
      categoryCounts: defaultCounts,
      pagination: emptyPagination,
      totalPublished: 0,
    };
  }
}
