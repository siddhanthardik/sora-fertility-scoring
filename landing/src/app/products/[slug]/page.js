import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2 } from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import ProductPurchaseActions from "./ProductPurchaseActions";
import ProductCoverImage from "./ProductCoverImage";
import ProductDescriptionMarkdown from "./ProductDescriptionMarkdown";
import ProductFaqAccordion from "./ProductFaqAccordion";
import ProductViewTracker from "./ProductViewTracker";
import {
  getPublishedProductBySlug,
  listRelatedPublishedProducts,
  toPublicProductDTO,
} from "@/lib/commerce/catalog";
import {
  calculateDiscountPercent,
  formatPriceMinorUnits,
  PRODUCT_TYPE_LABELS,
} from "@/lib/commerce/format";
import { DEFAULT_PRODUCT_COVER, resolveProductCover } from "@/lib/commerce/cover";
import { buildMetadata } from "@/lib/seo";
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
  const routePath = `/products/${product.slug}`;
  const canonicalUrl = `https://www.sorafertility.com${routePath}`;
  const coverUrl = resolveProductCover(product);

  return buildMetadata(routePath, title, description, {
    defaultCanonical: canonicalUrl,
    defaultOgImage: coverUrl,
    ogType: "website",
  });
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

  const discountPct = calculateDiscountPercent(dto.priceAmount, dto.compareAtAmount);
  const hasCompareAt = discountPct > 0 && Number.isInteger(dto.compareAtAmount);
  const coverUrl = resolveProductCover(product);
  const fallbackCover = DEFAULT_PRODUCT_COVER;
  const sampleImages = Array.isArray(meta.sample_pages)
    ? meta.sample_pages.filter((u) => typeof u === "string" && (u.startsWith("/") || /^https:\/\//i.test(u)))
    : Array.isArray(meta.preview_images)
    ? meta.preview_images.filter((u) => typeof u === "string" && (u.startsWith("/") || /^https:\/\//i.test(u)))
    : [];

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
      <ProductViewTracker
        productSlug={publicProduct.slug}
        amountPaise={publicProduct.price_paise}
        currency={publicProduct.currency}
      />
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
          {/* LEFT COLUMN (Desktop): Cover -> Key Benefits -> FAQs */}
          <div className={styles.leftCol}>
            <div className={`${styles.detailImageCard} ${styles.blockCover}`}>
              <ProductCoverImage
                src={coverUrl}
                fallbackSrc={fallbackCover}
                alt={product.title}
                priority
              />
              {product.metadata?.is_sample && (
                <span className={styles.sampleTag}>Development Sample</span>
              )}
            </div>

            {benefitsList.length > 0 && (
              <section
                className={`${styles.benefitsCard} ${styles.blockBenefits}`}
                aria-label="Key Benefits"
              >
                <h2 className={styles.leftSectionTitle}>Key Benefits</h2>
                <ul className={styles.benefitsList}>
                  {benefitsList.map((item, idx) => (
                    <li key={idx} className={styles.benefitItem}>
                      <CheckCircle2
                        size={18}
                        className={styles.benefitIcon}
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <div className={styles.blockFaqs}>
              <ProductFaqAccordion faqs={faqsList} />
            </div>
          </div>

          {/* RIGHT COLUMN (Desktop): Header & Buy -> Description -> Inside the Handbook */}
          <div className={styles.rightCol}>
            <section className={`${styles.detailPanel} ${styles.blockHeaderBuy}`}>
              <div className={styles.metaRow}>
                <span className={styles.categoryTag}>{product.category}</span>
                <span className={styles.typeTag}>
                  {PRODUCT_TYPE_LABELS[product.product_type] || "Digital Guide"}
                </span>
              </div>

              <h1 className={styles.detailTitle}>{product.title}</h1>
              {meta.subtitle && <p className={styles.detailSubtitle}>{meta.subtitle}</p>}

              <div className={styles.detailPriceRow}>
                <span className={styles.detailPrice}>
                  {formatPriceMinorUnits(dto.priceAmount, dto.currency)}
                </span>
                {hasCompareAt && (
                  <>
                    <span className={styles.comparePrice}>
                      {formatPriceMinorUnits(dto.compareAtAmount, dto.currency)}
                    </span>
                    <span className={styles.discountTag}>{discountPct}% OFF</span>
                  </>
                )}
              </div>

              <ProductPurchaseActions product={dto} />
            </section>

            <section
              className={`${styles.detailPanel} ${styles.blockDescription}`}
              aria-label="Product Description"
            >
              <ProductDescriptionMarkdown content={product.description} />

              {receiveList.length > 0 && (
                <div className={styles.detailSubBlock}>
                  <h2 className={styles.sectionHeading}>What You&apos;ll Receive</h2>
                  <ul className={styles.receiveList}>
                    {receiveList.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {product.intended_audience && (
                <div className={styles.detailSubBlock}>
                  <h2 className={styles.sectionHeading}>Who Is This Guide For?</h2>
                  <p className={styles.detailDesc} style={{ marginBottom: 0 }}>
                    {product.intended_audience}
                  </p>
                </div>
              )}
            </section>

            {(meta.preview_content || sampleImages.length > 0) && (
              <section
                className={`${styles.previewCard} ${styles.blockPreview}`}
                aria-label="Inside the Handbook"
              >
                <div className={styles.previewHeader}>
                  <BookOpen size={18} className={styles.previewIcon} aria-hidden="true" />
                  <h2 className={styles.previewTitle}>Inside the Handbook</h2>
                </div>

                {meta.preview_content && (
                  <ProductDescriptionMarkdown content={meta.preview_content} compact />
                )}

                {sampleImages.length > 0 && (
                  <div className={styles.previewGallery}>
                    {sampleImages.map((imgUrl, idx) => (
                      <div key={idx} className={styles.previewGalleryItem}>
                        <Image
                          src={imgUrl}
                          alt={`${product.title} sample page ${idx + 1}`}
                          width={420}
                          height={540}
                          className={styles.previewGalleryImg}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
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
