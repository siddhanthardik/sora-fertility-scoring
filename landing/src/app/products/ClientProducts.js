"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, BookOpen, Sparkles } from "lucide-react";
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
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("featured");

  const categories = ["All", ...PRODUCT_CATEGORIES];
  const hasAnyProducts = initialProducts.length > 0;
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleProducts = initialProducts
    .filter((p) => {
      if (selectedCategory !== "All" && p.category !== selectedCategory) return false;
      if (normalizedQuery) {
        const hay = `${p.title || ""} ${p.short_description || ""} ${p.category || ""}`.toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "price_asc") return (a.price_paise || 0) - (b.price_paise || 0);
      if (sortBy === "price_desc") return (b.price_paise || 0) - (a.price_paise || 0);
      return 0;
    });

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
        {hasAnyProducts && (
          <>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", marginBottom: "18px", alignItems: "center", justifyContent: "space-between" }}>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search digital guides & programmes..."
                aria-label="Search digital guides"
                style={{
                  flex: "1 1 240px",
                  maxWidth: "420px",
                  padding: "11px 14px",
                  borderRadius: "999px",
                  border: "1px solid #DFD2C8",
                  background: "#fff",
                  fontSize: "0.94rem",
                }}
              />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort digital guides"
                style={{
                  padding: "10px 14px",
                  borderRadius: "999px",
                  border: "1px solid #DFD2C8",
                  background: "#fff",
                  fontSize: "0.9rem",
                }}
              >
                <option value="featured">Sort: Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>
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
          </>
        )}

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
                  {(product.is_sample || product.metadata?.is_sample) && (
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
                      {Number.isInteger(product.compare_at_paise) &&
                        product.compare_at_paise > product.price_paise && (
                          <span
                            style={{
                              marginLeft: "8px",
                              fontSize: "0.85rem",
                              textDecoration: "line-through",
                              opacity: 0.55,
                            }}
                          >
                            {formatPriceMinorUnits(product.compare_at_paise, product.currency)}
                          </span>
                        )}
                    </span>
                    <Link href={`/products/${product.slug}`} className={styles.viewBtn}>
                      View Details <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : hasAnyProducts ? (
          <div className={styles.emptyState}>
            <h2 className={styles.emptyTitle}>No guides in {selectedCategory} yet</h2>
            <p className={styles.emptyDesc}>
              We are expanding this category. You can browse all available guides or explore our free interactive fertility tools.
            </p>
            <div className={styles.emptyActions}>
              <button
                type="button"
                onClick={() => setSelectedCategory("All")}
                className={styles.primaryCta}
              >
                View All Categories
              </button>
              <Link href="/tools" className={styles.secondaryCta}>
                Explore Free Tools
              </Link>
            </div>
          </div>
        ) : (
          <div className={styles.emptyState}>
            <div className={styles.emptyIconWrap}>
              <BookOpen size={28} aria-hidden="true" />
            </div>
            <span className={styles.sagePill}>
              <Sparkles size={13} aria-hidden="true" /> In Preparation
            </span>
            <h2 className={styles.emptyTitle}>Digital Guides Are Being Prepared</h2>
            <p className={styles.emptyDesc}>
              Our team is carefully preparing evidence-aligned digital guides and structured programmes for fertility awareness, PCOS, and IVF preparation. While our catalogue is being finalised, all of SORA&apos;s calculators, assessments, and articles remain freely available.
            </p>
            <div className={styles.emptyActions}>
              <Link href="/tools" className={styles.primaryCta}>
                Explore Free Tools <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link href="/blog" className={styles.secondaryCta}>
                Visit Learning Hub
              </Link>
            </div>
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
