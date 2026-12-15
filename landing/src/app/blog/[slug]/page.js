import { createClient } from "@supabase/supabase-js";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Activity, CalendarHeart, Baby, Snowflake } from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import SubscribeForm from "../../components/SubscribeForm";
import SocialShare from "../../components/SocialShare";
import AdsterraAd from "../../components/AdsterraAd";
import { buildMetadata } from "@/lib/seo";
import {
  buildBlogUrl,
  estimateReadMinutes,
  formatPublishDate,
  getPublishedTopicCounts,
} from "@/lib/blog";
import styles from "../page.module.css";


export const revalidate = 300;

export async function generateMetadata({ params }) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    
    if (supabaseUrl && supabaseKey) {
      const supabase = createClient(supabaseUrl, supabaseKey);
      
      const resolvedParams = await params;
      const { data: blog } = await supabase
        .from("blog_posts")
        .select("*")
        .eq("slug", resolvedParams.slug)
        .eq("published", true)
        .single();

      if (blog) {
        const routePath = `/blog/${blog.slug}`;
        const canonicalUrl = `https://sorafertility.com${routePath}`;
        const ogTitle = blog.meta_title || blog.title;
        const ogDescription = blog.meta_description || blog.excerpt || `Read ${blog.title} on the SORA Fertility Blog.`;
        const shareImage = blog.cover_image || "https://sorafertility.com/sora-logo.png";

        const base = await buildMetadata(
          routePath,
          blog.meta_title || `${blog.title} | SORA Fertility Blog`,
          ogDescription,
          {
            defaultCanonical: canonicalUrl,
            defaultOgImage: shareImage,
            ogType: "article",
          }
        );

        return {
          ...base,
          keywords: base.keywords || blog.meta_keywords || "",
          openGraph: {
            ...base.openGraph,
            title: base.openGraph?.title || ogTitle,
            description: base.openGraph?.description || ogDescription,
            type: "article",
            publishedTime: blog.created_at,
            authors: blog.author_name ? [blog.author_name] : [],
          },
          twitter: {
            ...base.twitter,
            card: base.twitter?.card || "summary_large_image",
            title: base.twitter?.title || ogTitle,
            description: base.twitter?.description || ogDescription,
            images: base.twitter?.images?.length ? base.twitter.images : [shareImage],
          },
        };
      }
    }
  } catch (error) {
    console.error("Metadata error:", error);
  }
  
  return { title: "Post Not Found | SORA Fertility" };
}



// Map related_tool to friendly titles and paths
const TOOL_MAP = {
  "egg-freezing-planner": {
    title: "Egg Freezing Planner",
    description: "Explore age-based timeline and planning considerations.",
    href: "/tools/egg-freezing-planner",
    icon: <Snowflake size={24} color="#783447" />
  },
  "fertility-assessment": {
    title: "Fertility Assessment",
    description: "Get a structured overview of cycle and reproductive factors.",
    href: "/fertility-assessment",
    icon: <Activity size={24} color="#783447" />
  },
  "pcos-assessment": {
    title: "PCOS Risk Assessment",
    description: "Evaluate common symptoms against Rotterdam clinical criteria.",
    href: "/pcos-assessment",
    icon: <Activity size={24} color="#783447" />
  },
  "due-date-calculator": {
    title: "Due Date Calculator",
    description: "Calculate estimated delivery dates for natural, IUI and IVF cycles.",
    href: "/tools/due-date-calculator",
    icon: <Baby size={24} color="#783447" />
  },
  "ovulation-calculator": {
    title: "Ovulation Calculator",
    description: "Estimate your fertile window from cycle length and luteal phase.",
    href: "/tools/ovulation-calculator",
    icon: <CalendarHeart size={24} color="#783447" />
  }
};

export default async function BlogPost({ params }) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return <div style={{ padding: '100px', textAlign: 'center' }}>Error: Supabase environment variables are missing.</div>;
  }

  let blog = null;
  let relatedPosts = [];
  let topicData = { categories: [], categoryCounts: {} };
  let serverError = null;

  try {
    const resolvedParams = await params;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const [{ data, error }, loadedTopics] = await Promise.all([
      supabase
        .from("blog_posts")
        .select("*")
        .eq("slug", resolvedParams.slug)
        .single(),
      getPublishedTopicCounts(),
    ]);

    topicData = loadedTopics;

    if (error || !data) {
      notFound();
    }
    blog = data;

    const { data: sameCategory } = await supabase
      .from("blog_posts")
      .select("id, title, slug, excerpt, cover_image, created_at")
      .eq("category", blog.category)
      .neq("id", blog.id)
      .eq("published", true)
      .order("created_at", { ascending: false })
      .limit(3);

    relatedPosts = sameCategory || [];

    if (relatedPosts.length === 0) {
      const { data: fallbackPosts } = await supabase
        .from("blog_posts")
        .select("id, title, slug, excerpt, cover_image, created_at")
        .neq("id", blog.id)
        .eq("published", true)
        .order("created_at", { ascending: false })
        .limit(3);
      relatedPosts = fallbackPosts || [];
    }
  } catch (err) {
    if (err?.digest?.startsWith?.("NEXT_NOT_FOUND")) {
      throw err;
    }
    serverError = err?.message || String(err);
  }

  if (serverError) {
    return (
      <div style={{ padding: '100px', textAlign: 'center' }}>
        <h2>Unexpected Server Error</h2>
        <p>{serverError}</p>
      </div>
    );
  }

  // JSON-LD Structured Data for AI Search Engines
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    "headline": blog.meta_title || blog.title,
    "description": blog.meta_description || blog.excerpt,
    "image": blog.cover_image ? [blog.cover_image] : [],
    "datePublished": new Date(blog.created_at).toISOString(),
    "dateModified": new Date(blog.updated_at).toISOString(),
    "author": [{
      "@type": "Person",
      "name": blog.author_name || "SORA Team"
    }],
    "publisher": {
      "@type": "Organization",
      "name": "SORA Fertility",
      "logo": {
        "@type": "ImageObject",
        "url": "https://sorafertility.com/sora-logo.png"
      }
    }
  };

  const relatedTool = blog.related_tool && TOOL_MAP[blog.related_tool] ? TOOL_MAP[blog.related_tool] : null;
  const sidebarTool = relatedTool || {
    title: "Free Fertility Tools",
    description: "Cycle, ovulation, due date and planning calculators.",
    href: "/tools",
  };
  const formattedDate = formatPublishDate(blog.published_at || blog.created_at) || new Date(blog.created_at).toISOString().split('T')[0];
  const readMinutes = estimateReadMinutes(blog.content);

  return (
    <div className={styles.container}>
      <Navbar />
      
      {/* Inject JSON-LD Schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      
      <main style={{ paddingBottom: '72px', background: 'var(--color-ivory, #faf7f2)' }}>
        <div style={{ maxWidth: '1120px', margin: '0 auto', padding: '32px 20px 0' }}>
          <div className={styles.articleLayout}>
            {/* Main Content Column */}
            <div className={styles.articleMain}>
              <div style={{ marginBottom: '18px' }}>
                <Link href="/blog" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', color: '#5c5658', fontSize: '0.88rem', fontWeight: '600', textDecoration: 'none' }}>
                  <ArrowLeft size={16} /> Back to Articles &amp; Guides
                </Link>
              </div>

              <header style={{ width: '100%', marginBottom: '26px' }}>
                {blog.category && (
                  <span style={{ display: 'inline-block', color: '#783447', fontSize: '0.75rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '10px' }}>
                    {blog.category}
                  </span>
                )}
                <h1 style={{ fontSize: 'clamp(1.85rem, 3.8vw, 2.55rem)', fontWeight: '600', color: '#242124', lineHeight: '1.16', marginBottom: '14px', fontFamily: '"Playfair Display", Georgia, serif', letterSpacing: '-0.02em', width: '100%' }}>
                  {blog.title}
                </h1>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', color: '#5c5658', fontSize: '0.9rem', marginBottom: '14px' }}>
                  {blog.author_name && <span style={{ fontWeight: '600', color: '#242124' }}>By {blog.author_name}</span>}
                  {blog.author_name && <span aria-hidden="true">&middot;</span>}
                  <span>{formattedDate}</span>
                  {readMinutes && <span aria-hidden="true">&middot;</span>}
                  {readMinutes && <span>{readMinutes} min read</span>}
                </div>
                
                <SocialShare
                  title={blog.title}
                  canonicalUrl={`https://sorafertility.com/blog/${blog.slug}`}
                />
              </header>

              {blog.cover_image && (
                <div style={{ width: '100%', maxHeight: '420px', borderRadius: '12px', overflow: 'hidden', border: '1px solid #e6ddd3', marginBottom: '28px', background: '#ffffff' }}>
                  <img src={blog.cover_image} alt={blog.title} style={{ width: '100%', height: 'auto', maxHeight: '420px', objectFit: 'cover', objectPosition: 'center', display: 'block' }} />
                </div>
              )}

              <div style={{ marginBottom: '32px' }}>
                <AdsterraAd size="728x90" className="ad-desktop-only" />
                <AdsterraAd size="300x250" className="ad-mobile-only" />
              </div>

              <div 
                className={styles.blogContent}
                dangerouslySetInnerHTML={{ __html: blog.content }} 
                style={{ maxWidth: '100%' }}
              />

              {/* Sleek CTA Banner */}
              {relatedTool && (
                <div className={styles.ctaBanner} style={{ width: '100%', marginTop: '60px' }}>
                  <div className={styles.ctaBannerContent}>
                    <h3 className={styles.ctaBannerTitle}>Wondering about your timing?</h3>
                    <p className={styles.ctaBannerDesc}>{relatedTool.description} Try the free {relatedTool.title}.</p>
                  </div>
                  <Link href={relatedTool.href} className={styles.ctaBannerBtn}>
                    Use {relatedTool.title} <ArrowRight size={18} />
                  </Link>
                </div>
              )}

              {/* FAQs */}
              {blog.faqs && blog.faqs.length > 0 && (
                <div className={styles.faqContainer}>
                  <h2 className={styles.faqTitle}>Frequently Asked Questions</h2>
                  {blog.faqs.map((faq, idx) => (
                    <div key={idx} className={styles.faqItem}>
                      <h3 className={styles.faqQuestion}>{faq.question}</h3>
                      <p className={styles.faqAnswer}>{faq.answer}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Sidebar Column */}
            <aside className={styles.articleSidebar} aria-label="Article resources">
              <div className={styles.sidebarCardMuted}>
                <span className={styles.sidebarEyebrow}>Relevant Tool</span>
                <h2 className={styles.sidebarHeading}>{sidebarTool.title}</h2>
                <p className={styles.sidebarDesc}>{sidebarTool.description}</p>
                <Link href={sidebarTool.href} className={styles.sidebarActionLink}>
                  Open tool <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>

              {relatedPosts.length > 0 && (
                <div className={styles.sidebarCard}>
                  <h2 className={styles.sidebarHeading}>Related articles</h2>
                  <ul className={styles.sidebarList}>
                    {relatedPosts.map((post) => {
                      const postDate = formatPublishDate(post.published_at || post.created_at);
                      return (
                        <li key={post.id} className={styles.sidebarListItem}>
                          <Link href={`/blog/${post.slug}`} className={styles.sidebarArticleLink}>
                            <span className={styles.sidebarArticleTitle}>{post.title}</span>
                            {postDate && (
                              <span className={styles.sidebarArticleMeta}>{postDate}</span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {topicData.categories.length > 0 && (
                <div className={styles.sidebarCard}>
                  <h2 className={styles.sidebarHeading}>Explore topics</h2>
                  <div className={styles.sidebarTopics}>
                    {topicData.categories.map((cat) => {
                      const count = Number(topicData.categoryCounts[cat] ?? 0);
                      const isEmpty = cat !== "All" && count === 0;
                      return (
                        <Link
                          key={cat}
                          href={buildBlogUrl({ category: cat })}
                          className={`${styles.sidebarTopicChip} ${
                            isEmpty ? styles.sidebarTopicChipEmpty : ""
                          }`}
                        >
                          <span>{cat === "All" ? "All Articles" : cat}</span>
                          <span>({count})</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}

              <SubscribeForm
                source={`blog/${blog.slug}`}
                title="Stay informed"
                description="Get occasional updates when we publish new articles and guides."
                placeholder="Your email address"
                buttonLabel="Subscribe"
              />
              <AdsterraAd size="300x250" />
            </aside>
          </div>



          <div style={{ margin: '64px 0 32px 0', textAlign: 'center' }}>
            <AdsterraAd size="728x90" className="ad-desktop-only" />
            <AdsterraAd size="300x250" className="ad-mobile-only" />
          </div>

          {/* Related Posts Section */}
          {relatedPosts && relatedPosts.length > 0 && (
            <section className={styles.relatedPosts}>
              <h2 className={styles.relatedTitle}>Related Articles</h2>
              <div className={styles.relatedGrid}>
                {relatedPosts.map((post) => (
                  <Link href={`/blog/${post.slug}`} key={post.id} className={styles.blogCard}>
                    {post.cover_image && (
                      <img src={post.cover_image} alt={post.title} className={styles.cardImage} />
                    )}
                    <div className={styles.cardContent}>
                      <span className={styles.cardDate}>{new Date(post.created_at).toISOString().split('T')[0]}</span>
                      <h3 className={styles.cardTitle}>{post.title}</h3>
                      <p className={styles.cardExcerpt}>{post.excerpt && post.excerpt.substring(0, 100)}...</p>
                      <span className={styles.readMore}>Read Article <ArrowRight size={16} /></span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
