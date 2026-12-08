"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  Download,
  Search,
  ShieldCheck,
  ShoppingBag,
  UserCheck,
} from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import StoreCartDrawer from "@/components/StoreCartDrawer";
import {
  formatPriceMinorUnits,
  PRODUCT_CATEGORIES,
  PRODUCT_TYPE_LABELS,
} from "@/lib/commerce/format";
import { useDigitalCart } from "@/lib/commerce/cart";
import { resolveProductCover } from "@/lib/commerce/cover";
import styles from "./products.module.css";

export default function ClientProducts({ initialProducts = [] }) {
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("featured");
  const [cartOpen, setCartOpen] = useState(false);

  const cart = useDigitalCart();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search).get("q") || "";
    if (q) {
      queueMicrotask(() => setSearchQuery(q));
    }
  }, []);

  const categories = useMemo(() => {
    const present = new Set(initialProducts.map((p) => p.category).filter(Boolean));
    const ordered = PRODUCT_CATEGORIES.filter((c) => present.has(c));
    return ["All", ...ordered];
  }, [initialProducts]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = initialProducts.filter((p) => {
      if (activeCategory !== "All" && p.category !== activeCategory) return false;
      if (!q) return true;
      const haystack = [
        p.title,
        p.subtitle,
        p.shortDescription,
        p.category,
        ...(Array.isArray(p.tags) ? p.tags : []),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    const sorted = [...list];
    if (sortBy === "price_asc") {
      sorted.sort((a, b) => (a.priceAmount || 0) - (b.priceAmount || 0));
    } else if (sortBy === "price_desc") {
      sorted.sort((a, b) => (b.priceAmount || 0) - (a.priceAmount || 0));
    } else if (sortBy === "newest") {
      sorted.sort(
        (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
    } else {
      sorted.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
    }
    return sorted;
  }, [initialProducts, activeCategory, searchQuery, sortBy]);

  return (
    <div className={styles.container}>
      <Navbar />

      <header className={styles.hero}>
        <div className={styles.heroInner}>
          <div className={styles.heroContent}>
            <div className={styles.brandMarkRow}>
              <span className={styles.pillBadge}>SORA Digital Store</span>
            </div>
            <h1 className={styles.heroTitle}>
              Evidence-based Digital Guides &amp; Programmes for Your Fertility Journey
            </h1>
            <p className={styles.heroDesc}>
              Thoughtfully structured guides, nutrition workbooks, and cycle planning toolkits
              designed to support calm, informed conversations at every stage of reproductive
              health.
            </p>
            <div className={styles.heroActions}>
              <a href="#catalog" className={styles.primaryCta}>
                Shop Digital Guides <ArrowRight size={16} aria-hidden="true" />
              </a>
              <a href="#how-it-works" className={styles.secondaryCta}>
                How It Works
              </a>
            </div>
          </div>

          <div className={styles.heroImageFrame}>
            <Image
              src="/hero-fertility.jpg"
              alt="Woman in a calm natural setting reading SORA fertility guidance"
              width={560}
              height={380}
              className={styles.heroImage}
              priority
            />
          </div>
        </div>
      </header>

      <section className={styles.benefitsStrip} aria-label="Digital Store benefits">
        <div className={styles.benefitsStripInner}>
          <div className={styles.benefitStripItem}>
            <Download size={17} style={{ color: "#B85D6F" }} aria-hidden="true" />
            <span>Instant Download</span>
          </div>
          <div className={styles.benefitStripItem}>
            <UserCheck size={17} style={{ color: "#5E7C6B" }} aria-hidden="true" />
            <span>Expert-Reviewed</span>
          </div>
          <div className={styles.benefitStripItem}>
            <BookOpen size={17} style={{ color: "#B85D6F" }} aria-hidden="true" />
            <span>Easy to Access</span>
          </div>
          <div className={styles.benefitStripItem}>
            <Clock size={17} style={{ color: "#5E7C6B" }} aria-hidden="true" />
            <span>Lifetime Access</span>
          </div>
        </div>
      </section>

      <main id="catalog" className={styles.main}>
        <div className={styles.storeToolbar}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <Link href="/my-journey/library" className={styles.libraryQuickLink}>
              <BookOpen size={15} aria-hidden="true" /> My Purchased Library
            </Link>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className={styles.cartToggleBtn}
          >
            <ShoppingBag size={16} aria-hidden="true" />
            Cart {cart.hydrated ? `(${cart.items.length})` : "(0)"}
            {cart.hydrated && cart.items.length > 0 && (
              <span>— {formatPriceMinorUnits(cart.totals.subtotalMinor, cart.totals.currency)}</span>
            )}
          </button>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "20px",
          }}
        >
          <div style={{ position: "relative", flex: "1 1 260px", maxWidth: "420px" }}>
            <Search
              size={16}
              style={{
                position: "absolute",
                left: "12px",
                top: "50%",
                transform: "translateY(-50%)",
                color: "#7C6D73",
              }}
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search guides, PCOS, IVF, workbooks..."
              aria-label="Search digital guides"
              style={{
                width: "100%",
                height: "42px",
                padding: "0 14px 0 36px",
                borderRadius: "10px",
                border: "1px solid var(--color-border, #e9e2d9)",
                background: "#fff",
                fontSize: "0.92rem",
                boxSizing: "border-box",
              }}
            />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <label htmlFor="store-sort" style={{ fontSize: "0.84rem", color: "#5c5658", fontWeight: 600 }}>
              Sort:
            </label>
            <select
              id="store-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              style={{
                height: "42px",
                padding: "0 12px",
                borderRadius: "10px",
                border: "1px solid var(--color-border, #e9e2d9)",
                background: "#fff",
                fontSize: "0.9rem",
              }}
            >
              <option value="featured">Featured Order</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Newest Additions</option>
            </select>
          </div>
        </div>

        <div className={styles.filterRow} role="tablist" aria-label="Filter digital products by category">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={activeCategory === cat}
              onClick={() => setActiveCategory(cat)}
              className={`${styles.filterBtn} ${
                activeCategory === cat ? styles.filterBtnActive : ""
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIconWrap}>
              <BookOpen size={26} aria-hidden="true" />
            </div>
            <h2 className={styles.emptyTitle}>
              {initialProducts.length === 0
                ? "No Digital Resources Published Yet"
                : "No Matching Digital Resources"}
            </h2>
            <p className={styles.emptyDesc}>
              {initialProducts.length === 0
                ? "Published guides and workbooks from our editorial catalogue will appear here once active. Meanwhile, explore SORA's free clinical calculators and Fertility Assessment."
                : "Try adjusting your search keywords or selecting All categories to view all published SORA guides and workbooks."}
            </p>
            <div className={styles.emptyActions}>
              {initialProducts.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory("All");
                    setSearchQuery("");
                  }}
                  className={styles.primaryCta}
                >
                  Show All Resources
                </button>
              )}
              <Link href="/tools" className={styles.secondaryCta}>
                Explore Free Calculators
              </Link>
              <Link href="/fertility-assessment" className={styles.secondaryCta}>
                Take Fertility Assessment
              </Link>
            </div>
          </div>
        ) : (
          <div className={styles.grid}>
            {filtered.map((product, index) => {
              const isAvailable = product.isAvailable !== false;
              const hasCompareAt =
                product.compareAtAmount && product.compareAtAmount > product.priceAmount;
              const discountPct = hasCompareAt
                ? Math.round(
                    ((product.compareAtAmount - product.priceAmount) / product.compareAtAmount) *
                      100
                  )
                : 0;
              const inCart = cart.hydrated && cart.hasItem(product.slug);

              return (
                <article key={product.id || product.slug} className={styles.card}>
                  <Link href={`/products/${product.slug}`} className={styles.cardImageWrap}>
                    <Image
                      src={resolveProductCover(product, index)}
                      alt={product.title}
                      width={440}
                      height={240}
                      className={styles.cardImage}
                    />
                    {product.isSample && (
                      <span className={styles.sampleTag}>Development Sample</span>
                    )}
                  </Link>

                  <div className={styles.cardBody}>
                    <div className={styles.metaRow}>
                      <span className={styles.categoryTag}>{product.category}</span>
                      <span className={styles.typeTag}>
                        {PRODUCT_TYPE_LABELS[product.productType] || "Digital Guide"}
                      </span>
                    </div>

                    <h2 className={styles.cardTitle}>
                      <Link
                        href={`/products/${product.slug}`}
                        style={{ color: "inherit", textDecoration: "none" }}
                      >
                        {product.title}
                      </Link>
                    </h2>
                    <p className={styles.cardDesc}>{product.shortDescription}</p>

                    <div className={styles.cardFooter}>
                      <div className={styles.priceRow}>
                        <span className={styles.price}>
                          {formatPriceMinorUnits(product.priceAmount, product.currency)}
                        </span>
                        {hasCompareAt && (
                          <span className={styles.comparePrice}>
                            {formatPriceMinorUnits(product.compareAtAmount, product.currency)}
                          </span>
                        )}
                        {discountPct > 0 && (
                          <span className={styles.discountTag}>Save {discountPct}%</span>
                        )}
                      </div>

                      {isAvailable ? (
                        <div className={styles.cardActionRow}>
                          <Link
                            href={`/checkout?product=${encodeURIComponent(product.slug)}`}
                            className={styles.viewBtn}
                          >
                            Buy Now <ArrowRight size={15} aria-hidden="true" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              if (!inCart) cart.addItem(product);
                              setCartOpen(true);
                            }}
                            aria-label={
                              inCart ? `View ${product.title} in cart` : `Add ${product.title} to cart`
                            }
                            className={styles.cardCartBtn}
                          >
                            {inCart ? (
                              <>
                                <Check size={15} aria-hidden="true" /> In Cart
                              </>
                            ) : (
                              <>
                                <ShoppingBag size={15} aria-hidden="true" /> Add
                              </>
                            )}
                          </button>
                        </div>
                      ) : (
                        <div style={{ fontSize: "0.84rem", fontWeight: 600, color: "#7C6D73" }}>
                          Currently Unavailable
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <section className={styles.editorialSection} aria-labelledby="why-choose-heading">
          <h2 id="why-choose-heading" className={styles.editorialHeading}>
            Why Choose SORA Digital Guides?
          </h2>
          <p className={styles.editorialSub}>
            Written to translate clinical reproductive-health concepts into calm, structured
            checklists and practical daily reference materials.
          </p>
          <div className={styles.threeColGrid}>
            <div className={styles.editorialCard}>
              <h3 className={styles.editorialCardTitle}>Structured &amp; Plain-Language</h3>
              <p className={styles.editorialCardDesc}>
                Clear explanations of cycle patterns, hormone terminology, and appointment
                preparation without overwhelming jargon.
              </p>
            </div>
            <div className={styles.editorialCard}>
              <h3 className={styles.editorialCardTitle}>One-Time INR Purchase</h3>
              <p className={styles.editorialCardDesc}>
                Every guide and workbook is a transparent one-time purchase in INR—completely
                separate from recurring memberships.
              </p>
            </div>
            <div className={styles.editorialCard}>
              <h3 className={styles.editorialCardTitle}>Private &amp; Always Accessible</h3>
              <p className={styles.editorialCardDesc}>
                Files are stored privately and delivered via expiring signed links, while staying
                saved in your SORA account&apos;s My Library.
              </p>
            </div>
          </div>
        </section>

        <section id="how-it-works" className={styles.editorialSection} aria-labelledby="how-it-works-heading">
          <h2 id="how-it-works-heading" className={styles.editorialHeading}>
            Digital Access &amp; Downloads
          </h2>
          <p className={styles.editorialSub}>
            Every purchase is verified server-side through Razorpay before your private download
            access is unlocked.
          </p>
          <div className={styles.threeColGrid}>
            <div className={styles.editorialCard}>
              <h3 className={styles.editorialCardTitle}>1. Select &amp; Checkout</h3>
              <p className={styles.editorialCardDesc}>
                Buy a single resource directly or combine multiple guides and workbooks in your
                cart for one unified INR checkout.
              </p>
            </div>
            <div className={styles.editorialCard}>
              <h3 className={styles.editorialCardTitle}>2. Instant Private Link</h3>
              <p className={styles.editorialCardDesc}>
                Immediately after payment signature verification, your order confirmation page
                generates time-limited signed download links.
              </p>
            </div>
            <div className={styles.editorialCard}>
              <h3 className={styles.editorialCardTitle}>3. Revisit Anytime</h3>
              <p className={styles.editorialCardDesc}>
                Sign in with the same email anytime to re-download any purchased PDF or toolkit
                inside{" "}
                <Link href="/my-journey/library" style={{ color: "#B85D6F", fontWeight: 600 }}>
                  My Library
                </Link>
                .
              </p>
            </div>
          </div>
        </section>

        <section className={styles.assessmentBanner} aria-label="Personalised fertility guidance">
          <div>
            <h2 className={styles.assessmentBannerTitle}>
              Want personalised context before choosing a guide?
            </h2>
            <p className={styles.assessmentBannerDesc}>
              Take SORA&apos;s free Fertility Assessment or explore our clinical calculators to
              understand your cycle stage and next steps.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
            <Link href="/fertility-assessment" className={styles.primaryCta}>
              Take Fertility Assessment <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href="/tools" className={styles.secondaryCta}>
              Free Tools
            </Link>
          </div>
        </section>

        <div className={styles.disclaimerBox}>
          <ShieldCheck
            size={16}
            style={{ verticalAlign: "text-bottom", marginRight: "6px", color: "#5E7C6B" }}
            aria-hidden="true"
          />
          <strong>Educational &amp; Wellness Notice:</strong> All SORA digital guides, workbooks, and
          programmes are educational resources designed to support personal awareness and
          organisation. They do not constitute medical diagnosis or replace care from a qualified
          clinician.
        </div>
      </main>

      <StoreCartDrawer open={cartOpen} onClose={() => setCartOpen(false)} cart={cart} />
      <Footer />
    </div>
  );
}
