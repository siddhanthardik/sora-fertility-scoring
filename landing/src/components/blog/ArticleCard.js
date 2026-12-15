import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { isOptimizableImageUrl } from "@/lib/blog";
import styles from "./journal.module.css";

export default function ArticleCard({ post }) {
  if (!post) return null;

  const metaParts = [
    post.displayDate || null,
    post.readMinutes ? `${post.readMinutes} min read` : null,
  ].filter(Boolean);

  return (
    <Link href={`/blog/${post.slug}`} className={styles.articleCard}>
      <div className={styles.cardMedia}>
        {post.cover_image ? (
          isOptimizableImageUrl(post.cover_image) ? (
            <Image
              src={post.cover_image}
              alt={post.title}
              fill
              sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 380px"
              className={styles.cardImg}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={post.cover_image}
              alt={post.title}
              loading="lazy"
              className={styles.cardImg}
            />
          )
        ) : (
          <div className={styles.mediaFallback} aria-hidden="true">
            <BookOpen size={32} strokeWidth={1.5} />
          </div>
        )}
      </div>

      <div className={styles.cardBody}>
        <div className={styles.cardCategoryRow}>
          <span className={styles.categoryPill}>
            {post.category || "Fertility"}
          </span>
        </div>

        <h3 className={styles.cardTitle}>{post.title}</h3>

        {post.excerpt && <p className={styles.cardExcerpt}>{post.excerpt}</p>}

        <div className={styles.cardFooter}>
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

          <span className={styles.cardReadCta}>
            Read <ArrowRight size={14} aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
}
