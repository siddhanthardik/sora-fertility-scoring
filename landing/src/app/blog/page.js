import React from "react";
import { createClient } from "@supabase/supabase-js";
import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import AdsterraAd from "../components/AdsterraAd";
import styles from "./page.module.css";
import { buildMetadata, getStructuredData } from "@/lib/seo";

export async function generateMetadata({ searchParams }) {
  const params = (await searchParams) || {};
  const selectedCategory =
    typeof params.category === "string" && params.category && params.category !== "All"
      ? params.category
      : null;

  const base = await buildMetadata(
    "/blog",
    "SORA Learning Hub | Reproductive-Health Education",
    "Explore calm, evidence-aligned reproductive-health articles, free fertility tools, and upcoming structured guides from SORA."
  );
  return {
    ...base,
    alternates: {
      canonical: base.alternates?.canonical || "https://sorafertility.com/blog",
    },
    robots: selectedCategory
      ? { index: false, follow: true }
      : base.robots || { index: true, follow: true },
  };
}

async function fetchPublishedArticles(selectedCategory) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      return [];
    }

    const supabase = createClient(supabaseUrl, supabaseKey);
    let query = supabase
      .from("blog_posts")
      .select("id, title, slug, excerpt, category, cover_image, created_at")
      .eq("published", true)
      .order("created_at", { ascending: false });

    if (selectedCategory !== "All") {
      query = query.eq("category", selectedCategory);
    }

    const { data, error } = await query;
    if (error || !Array.isArray(data)) {
      return [];
    }
    return data;
  } catch {
    return [];
  }
}

export default async function BlogIndex({ searchParams }) {
  const jsonLd = await getStructuredData("/blog");
  const params = (await searchParams) || {};
  const selectedCategory = typeof params.category === "string" && params.category ? params.category : "All";

  const blogs = await fetchPublishedArticles(selectedCategory);
  const hasBlogs = blogs.length > 0;
  const categories = ["All", "Fertility", "PCOS", "Pregnancy", "Egg Freezing"];

  return (
    <div className={styles.container} style={{ background: "var(--color-ivory, #faf7f2)", minHeight: "100vh" }}>
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />}
      <Navbar />

      <section
        style={{
          background: "var(--color-ivory, #faf7f2)",
          borderBottom: "1px solid var(--color-border, #e6ddd3)",
          padding: "56px 24px 44px",
        }}
      >
        <div style={{ maxWidth: "1080px", margin: "0 auto" }}>
          <span
            style={{
              display: "inline-block",
              fontSize: "0.75rem",
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "var(--color-rose, #b85d6f)",
              marginBottom: "10px",
            }}
          >
            SORA Learning Hub
          </span>
            <h1
              style={{
                fontFamily: "var(--font-display)",
                fontSize: "clamp(1.9rem, 3.2vw, 2.6rem)",
                fontWeight: 500,
                color: "var(--color-charcoal, #242124)",
              margin: "0 0 12px 0",
              lineHeight: 1.2,
            }}
          >
            Articles &amp; Reproductive-Health Education
          </h1>
          <p
            style={{
              fontSize: "1.02rem",
              color: "var(--color-charcoal-muted, #5c5658)",
              maxWidth: "660px",
              margin: "0 0 28px 0",
              lineHeight: 1.6,
            }}
          >
            Clear, reassuring reading on fertility signals, PCOS, cycle tracking, and planning ahead — written without clinical jargon.
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }} role="navigation" aria-label="Article categories">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <Link
                  key={cat}
                  href={cat === "All" ? "/blog" : `/blog?category=${encodeURIComponent(cat)}`}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    height: "36px",
                    padding: "0 14px",
                    borderRadius: "9999px",
                    fontSize: "0.875rem",
                    fontWeight: 600,
                    textDecoration: "none",
                    background: active ? "var(--color-rose, #b85d6f)" : "#ffffff",
                    color: active ? "#ffffff" : "var(--color-charcoal-muted, #5c5658)",
                    border: active ? "1px solid var(--color-rose, #b85d6f)" : "1px solid var(--color-border, #e6ddd3)",
                  }}
                >
                  {cat}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <main style={{ maxWidth: "1080px", margin: "0 auto", padding: "48px 24px 80px" }}>
        {hasBlogs ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))", gap: "24px" }}>
            {blogs.map((post, index) => (
              <React.Fragment key={post.id}>
                <Link href={`/blog/${post.slug}`} style={{ textDecoration: "none" }}>
                  <article
                    style={{
                      background: "#ffffff",
                      borderRadius: "12px",
                      overflow: "hidden",
                      border: "1px solid var(--color-border, #e6ddd3)",
                      height: "100%",
                      display: "flex",
                      flexDirection: "column",
                    }}
                  >
                    {post.cover_image ? (
                      <div style={{ height: "190px", width: "100%", overflow: "hidden" }}>
                        <img src={post.cover_image} alt={post.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      </div>
                    ) : (
                      <div
                        style={{
                          height: "190px",
                          width: "100%",
                          background: "var(--color-ivory-soft, #f4efe8)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <BookOpen size={40} color="#b85d6f" />
                      </div>
                    )}
                    <div style={{ padding: "22px", display: "flex", flexDirection: "column", flex: 1 }}>
                      <div
                        style={{
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          color: "var(--color-sage, #5e7c6b)",
                          textTransform: "uppercase",
                          letterSpacing: "0.06em",
                          marginBottom: "8px",
                        }}
                      >
                        {post.category || "Education"}
                      </div>
                      <h2
                        style={{
                          fontSize: "1.18rem",
                          fontWeight: 700,
                          color: "var(--color-charcoal, #242124)",
                          margin: "0 0 10px 0",
                          lineHeight: 1.35,
                        }}
                      >
                        {post.title}
                      </h2>
                      <p
                        style={{
                          color: "var(--color-charcoal-muted, #5c5658)",
                          fontSize: "0.92rem",
                          lineHeight: 1.6,
                          margin: "0 0 18px 0",
                          display: "-webkit-box",
                          WebkitLineClamp: 3,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {post.excerpt}
                      </p>
                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          color: "var(--color-rose, #b85d6f)",
                          fontWeight: 600,
                          fontSize: "0.9rem",
                          marginTop: "auto",
                        }}
                      >
                        Read Article <ArrowRight size={15} />
                      </div>
                    </div>
                  </article>
                </Link>
              </React.Fragment>
            ))}
          </div>
        ) : (
          <section
            style={{
              background: "#ffffff",
              border: "1px solid var(--color-border, #e6ddd3)",
              borderRadius: "12px",
              padding: "40px 32px",
            }}
          >
            <span
              style={{
                display: "inline-block",
                fontSize: "0.75rem",
                fontWeight: 600,
                color: "var(--color-sage, #5e7c6b)",
                background: "var(--color-sage-tint, #edf2ee)",
                border: "1px solid var(--color-sage-border, #c5d5ca)",
                padding: "4px 10px",
                borderRadius: "9999px",
                marginBottom: "14px",
              }}
            >
              Editorial Library In Preparation
            </span>
            <h2
              style={{
                fontFamily: "var(--font-display)",
                fontSize: "1.5rem",
                fontWeight: 700,
                color: "var(--color-charcoal, #242124)",
                margin: "0 0 10px 0",
              }}
            >
              {selectedCategory === "All"
                ? "Articles are currently being prepared"
                : `${selectedCategory} articles are currently being prepared`}
            </h2>
            <p
              style={{
                color: "var(--color-charcoal-muted, #5c5658)",
                fontSize: "0.98rem",
                lineHeight: 1.65,
                maxWidth: "620px",
                margin: "0 0 24px 0",
              }}
            >
              Our editorial team is reviewing upcoming educational articles for publication. In the
              meantime, you can explore SORA&apos;s free awareness assessments, calculators, and
              personal fertility workspace below.
            </p>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", marginBottom: "28px" }}>
              <Link href="/fertility-assessment" className="sora-btn sora-btn-primary">
                Take Fertility Assessment
              </Link>
              <Link href="/pcos-assessment" className="sora-btn sora-btn-secondary">
                Take PCOS Assessment
              </Link>
              <Link href="/tools" className="sora-btn sora-btn-secondary">
                Explore Free Tools
              </Link>
              <Link href="/products" className="sora-btn sora-btn-secondary">
                Explore Digital Store
              </Link>
            </div>

            {selectedCategory !== "All" && (
              <Link
                href="/blog"
                style={{
                  color: "var(--color-rose, #b85d6f)",
                  fontWeight: 600,
                  fontSize: "0.92rem",
                  textDecoration: "none",
                }}
              >
                View all learning categories &rarr;
              </Link>
            )}
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
