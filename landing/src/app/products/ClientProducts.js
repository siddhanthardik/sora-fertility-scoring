"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import {
  formatPriceMinorUnits,
  PRODUCT_CATEGORIES,
  PRODUCT_TYPE_LABELS,
} from "@/lib/commerce/format";
import styles from "./products.module.css";

export default function ClientProducts({ initialProducts = [] }) {
  const [selectedCategory, setSelectedCategory] = useState("All");

  const categories = ["All", ...PRODUCT_CATEGORIES];
  const visibleProducts = initialProducts.filter(
    (p) => selectedCategory === "All" || p.category === selectedCategory
  );

  return (
    <div className={styles.container}>
      <Navbar />

      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <span className={styles.pillBadge}>SORA Digital Guides &amp; Education</span>
          <h1 className={styles.heroTitle}>Reproductive-Health Guides &amp; Programmes</h1>
          <p className={styles.heroDesc}>
            Thoughtful, evidence-aligned educational resources to help you navigate fertility awareness, PCOS, IVF preparation, and family planning.
          </p>
        </div>
      </section>

      <main className={styles.main}>
        <div className={styles.filterRow} role="tablist" aria-label="Product categories">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat}
              onClick={() => setSelectedCategory(cat)}
              className={`${styles.filterBtn} ${
                selectedCategory === cat ? styles.filterBtnActive : ""
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {visibleProducts.length > 0 ? (
          <div className={styles.grid}>
            {visibleProducts.map((product) => (
              <article key={product.id} className={styles.card}>
                <div className={styles.cardImageWrap}>
                  <Image
                    src={product.cover_image_url || "/hero-fertility.jpg"}
                    alt={product.title}
                    width={480}
                    height={300}
                    className={styles.cardImage}
                  />
                  {product.metadata?.is_sample && (
                    <span className={styles.sampleTag}>Development Sample</span>
                  )}
                </div>

                <div className={styles.cardBody}>
                  <div className={styles.metaRow}>
                    <span className={styles.categoryTag}>{product.category}</span>
                    <span className={styles.typeTag}>
                      {PRODUCT_TYPE_LABELS[product.product_type] || "Digital Guide"}
                    </span>
                  </div>
                  <h2 className={styles.cardTitle}>{product.title}</h2>
                  <p className={styles.cardDesc}>{product.short_description}</p>
                  <div className={styles.cardFooter}>
                    <span className={styles.price}>
                      {formatPriceMinorUnits(product.price_paise, product.currency)}
                    </span>
                    <Link href={`/products/${product.slug}`} className={styles.viewBtn}>
                      View Details <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className={styles.emptyState}>
            <h2>No published products in this category yet</h2>
            <p>
              Our digital guides and structured programmes are being prepared for release. Meanwhile, explore our{" "}
              <Link href="/tools" style={{ color: "#b85d6f", fontWeight: 600 }}>
                free fertility tools
              </Link>{" "}
              or{" "}
              <Link href="/blog" style={{ color: "#b85d6f", fontWeight: 600 }}>
                learning articles
              </Link>
              .
            </p>
          </div>
        )}

        <div className={styles.disclaimerBox}>
          <strong>Educational Disclaimer:</strong> SORA&apos;s digital guides and programmes are for personal education only and do not constitute medical advice, diagnosis, or treatment. Always consult a qualified reproductive-health clinician for medical decisions.
        </div>
      </main>

      <Footer />
    </div>
  );
}
