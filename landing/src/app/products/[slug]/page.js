import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import ProductPurchaseActions from "./ProductPurchaseActions";
import {
  getPublishedProductBySlug,
  listRelatedPublishedProducts,
  toPublicProductDTO,
} from "@/lib/commerce/catalog";
import {
  formatPriceMinorUnits,
  PRODUCT_TYPE_LABELS,
} from "@/lib/commerce/format";
import { resolveProductCover } from "@/lib/commerce/cover";
import styles from "../products.module.css";

export const revalidate = 0;

const DEFAULT_FAQS = [
  {
    question: "How do I receive this resource?",
    answer:
      "After verified Razorpay payment, you receive an instant download link on your confirmation page and permanent access inside your SORA account's My Library.",
  },
  {
    question: "Is this a recurring subscription?",
    answer:
      "No. Digital guides, workbooks, and bundles are a one-time INR purchase, separate from SORA+ memberships.",
  },
  {
    question: "What is the medical scope of this resource?",
    answer:
      "This digital resource is for educational awareness and personal organisation only and does not replace consultation with a qualified reproductive-health clinician.",
  },
];

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const product = await getPublishedProductBySlug(slug);
  if (!product) {
    return {
      title: "Product Not Found | SORA Fertility",
      robots: { index: false, follow: false },
    };
  }
  const meta = product.metadata && typeof product.metadata === "object" ? product.metadata : {};
  const title = meta.seo_title || `${product.title} | SORA Digital Store`;
  const description = meta.seo_description || product.short_description;
  const canonicalUrl = `https://www.sorafertility.com/products/${product.slug}`;
  const coverUrl = resolveProductCover(product);

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: "website",
      images: coverUrl ? [{ url: coverUrl, alt: product.title }] : undefined,
    },
    robots: { index: true, follow: true },
  };
}

export default async function ProductDetailPage({ params }) {
  const { slug } = await params;
  const product = await getPublishedProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const dto = toPublicProductDTO(product);
  const meta = product.metadata && typeof product.metadata === "object" ? product.metadata : {};
  const receiveList = Array.isArray(product.what_you_receive)
    ? product.what_you_receive
    : [];
  const benefitsList = Array.isArray(meta.benefits) ? meta.benefits : [];
  const faqsList =
    Array.isArray(meta.faqs) && meta.faqs.length > 0 ? meta.faqs : DEFAULT_FAQS;
  const related = await listRelatedPublishedProducts(product, { limit: 3 });

  const hasCompareAt =
    Number.isInteger(meta.compare_at_paise) && meta.compare_at_paise > product.price_paise;
  const discountPct = hasCompareAt
    ? Math.round(((meta.compare_at_paise - product.price_paise) / meta.compare_at_paise) * 100)
    : 0;

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.short_description,
    category: product.category,
    offers: {
      "@type": "Offer",
      priceCurrency: product.currency || "INR",
      price: (product.price_paise / 100).toFixed(2),
      availability: "https://schema.org/InStock",
      url: `https://www.sorafertility.com/products/${product.slug}`,
    },
  };

  return (
    <div className={styles.container}>
      <Navbar />

      <main className={styles.main}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
        />

        <Link href="/products" className={styles.breadcrumb}>
          <ArrowLeft size={16} aria-hidden="true" /> Back to Digital Store
        </Link>

        <div className={styles.detailGrid}>
          <div className={styles.detailImageCard}>
            <Image
              src={resolveProductCover(product)}
              alt={product.title}
              width={640}
              height={460}
              className={styles.detailImage}
              priority
            />
            {product.metadata?.is_sample && (
              <span className={styles.sampleTag}>Development Sample</span>
            )}
          </div>

          <div className={styles.detailPanel}>
            <div className={styles.metaRow}>
              <span className={styles.categoryTag}>{product.category}</span>
              <span className={styles.typeTag}>
                {PRODUCT_TYPE_LABELS[product.product_type] || "Digital Guide"}
              </span>
            </div>

            <h1 className={styles.detailTitle}>{product.title}</h1>
            {meta.subtitle && (
              <p className={styles.detailDesc} style={{ marginTop: "-6px", opacity: 0.85 }}>
                {meta.subtitle}
              </p>
            )}

            <div className={styles.priceRow} style={{ marginBottom: "20px" }}>
              <span className={styles.detailPrice} style={{ margin: 0 }}>
                {formatPriceMinorUnits(product.price_paise, product.currency)}
              </span>
              {hasCompareAt && (
                <span className={styles.comparePrice}>
                  {formatPriceMinorUnits(meta.compare_at_paise, product.currency)}
                </span>
              )}
              {discountPct > 0 && (
                <span className={styles.discountTag}>Save {discountPct}%</span>
              )}
            </div>

            <p className={styles.detailDesc}>{product.description}</p>

            {receiveList.length > 0 && (
              <>
                <h2 className={styles.sectionHeading}>What you will receive</h2>
                <ul className={styles.receiveList}>
                  {receiveList.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </>
            )}

            {benefitsList.length > 0 && (
              <>
                <h2 className={styles.sectionHeading}>Key benefits</h2>
                <ul className={styles.receiveList}>
                  {benefitsList.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </>
            )}

            {meta.preview_content && (
              <div className={styles.disclaimerBox} style={{ marginTop: 0, marginBottom: "18px" }}>
                <strong>Inside Preview:</strong>
                <p style={{ margin: "6px 0 0", whiteSpace: "pre-line" }}>{meta.preview_content}</p>
              </div>
            )}

            {product.intended_audience && (
              <>
                <h2 className={styles.sectionHeading}>Intended audience</h2>
                <p className={styles.detailDesc}>{product.intended_audience}</p>
              </>
            )}

            <ProductPurchaseActions product={dto} />

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                marginTop: "14px",
                fontSize: "0.84rem",
                color: "#5E7C6B",
                fontWeight: 600,
              }}
            >
              <ShieldCheck size={16} aria-hidden="true" />
              <span>Instant signed download + lifetime access in My Library</span>
            </div>

            <div className={styles.disclaimerBox} style={{ marginTop: "24px" }}>
              <strong>Frequently Asked Questions</strong>
              <div style={{ marginTop: "12px", display: "grid", gap: "12px" }}>
                {faqsList.map((faq, idx) => (
                  <div key={idx}>
                    <div style={{ fontWeight: 700, color: "#242124", marginBottom: "3px" }}>
                      {faq.question}
                    </div>
                    <div style={{ lineHeight: 1.55 }}>{faq.answer}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {related.length > 0 && (
          <section className={styles.relatedSection} aria-label="Related digital resources">
            <h2 className={styles.relatedTitle}>Related SORA Digital Resources</h2>
            <div className={styles.grid}>
              {related.map((rel, idx) => {
                const relDto = toPublicProductDTO(rel);
                return (
                  <article key={relDto.id || relDto.slug} className={styles.card}>
                    <Link href={`/products/${relDto.slug}`} className={styles.cardImageWrap}>
                      <Image
                        src={resolveProductCover(relDto, idx)}
                        alt={relDto.title}
                        width={420}
                        height={220}
                        className={styles.cardImage}
                      />
                    </Link>
                    <div className={styles.cardBody}>
                      <div className={styles.metaRow}>
                        <span className={styles.categoryTag}>{relDto.category}</span>
                        <span className={styles.typeTag}>
                          {PRODUCT_TYPE_LABELS[relDto.productType] || "Digital Guide"}
                        </span>
                      </div>
                      <h3 className={styles.cardTitle}>{relDto.title}</h3>
                      <p className={styles.cardDesc}>{relDto.shortDescription}</p>
                      <div className={styles.cardFooter} style={{ flexDirection: "row" }}>
                        <span className={styles.price}>
                          {formatPriceMinorUnits(relDto.priceAmount, relDto.currency)}
                        </span>
                        <Link href={`/products/${relDto.slug}`} className={styles.viewBtn}>
                          View <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
