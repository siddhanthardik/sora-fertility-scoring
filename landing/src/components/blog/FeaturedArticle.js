import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { isOptimizableImageUrl } from "@/lib/blog";
import styles from "./journal.module.css";

export default function FeaturedArticle({ post }) {
  if (!post) return null;

  const metaParts = [
    post.author_name ? `By ${post.author_name}` : null,
    post.displayDate || null,
    post.readMinutes ? `${post.readMinutes} min read` : null,
  ].filter(Boolean);

  return (
    <section
      className={styles.featuredSection}
      aria-labelledby="featured-article-heading"
    >
      <div className={styles.sectionHeader}>
        <div className={styles.sectionHeadingGroup}>
          <h2 id="featured-article-heading" className={styles.sectionTitle}>
            Featured Article
          </h2>
        </div>
      </div>

      <Link href={`/blog/${post.slug}`} className={styles.featuredCard}>
        <div className={styles.featuredMedia}>
          {post.cover_image ? (
            isOptimizableImageUrl(post.cover_image) ? (
              <Image
                src={post.cover_image}
                alt={post.title}
                fill
                priority
                sizes="(max-width: 899px) 100vw, 640px"
                className={styles.featuredImg}
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={post.cover_image}
                alt={post.title}
                className={styles.featuredImg}
              />
            )
          ) : (
            <div className={styles.mediaFallback} aria-hidden="true">
              <BookOpen size={40} strokeWidth={1.5} />
            </div>
          )}
        </div>

        <div className={styles.featuredBody}>
          <div className={styles.featuredTagRow}>
            <span className={styles.featuredBadge}>Featured</span>
            {post.category && (
              <span className={styles.categoryPill}>{post.category}</span>
            )}
          </div>

          <h3 className={styles.featuredTitle}>{post.title}</h3>

          {post.excerpt && (
            <p className={styles.featuredExcerpt}>{post.excerpt}</p>
          )}

          {metaParts.length > 0 && (
            <div className={styles.metaRow}>
              {metaParts.map((part, idx) => (
                <span key={`${part}-${idx}`} className={styles.metaItem}>
                  {idx > 0 && (
                    <span className={styles.metaDot} aria-hidden="true">
                      &middot;
                    </span>
                  )}
                  <span>{part}</span>
                </span>
              ))}
            </div>
          )}

          <span className={styles.readCta}>
            Read Article <ArrowRight size={16} aria-hidden="true" />
          </span>
        </div>
      </Link>
    </section>
  );
}
