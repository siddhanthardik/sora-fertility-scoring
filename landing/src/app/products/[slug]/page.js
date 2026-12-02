import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import { getPublishedProductBySlug } from "@/lib/commerce/catalog";
import {
  formatPriceMinorUnits,
  PRODUCT_TYPE_LABELS,
} from "@/lib/commerce/format";
import styles from "../products.module.css";

export const revalidate = 0;

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const product = await getPublishedProductBySlug(slug);
  if (!product) {
    return { title: "Product Not Found | SORA Fertility" };
  }
  return {
    title: `${product.title} | SORA Fertility`,
    description: product.short_description,
  };
}

export default async function ProductDetailPage({ params }) {
  const { slug } = await params;
  const product = await getPublishedProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const receiveList = Array.isArray(product.what_you_receive)
    ? product.what_you_receive
    : [];

  return (
    <div className={styles.container}>
      <Navbar />

      <main className={styles.main}>
        <Link href="/products" className={styles.breadcrumb}>
          <ArrowLeft size={16} aria-hidden="true" /> Back to Digital Guides
        </Link>

        <div className={styles.detailGrid}>
          <div className={styles.detailImageCard}>
            <Image
              src={product.cover_image_url || "/hero-fertility.jpg"}
              alt={product.title}
              width={600}
              height={420}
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
            <p className={styles.detailPrice}>
              {formatPriceMinorUnits(product.price_paise, product.currency)}
            </p>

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

            {product.intended_audience && (
              <>
                <h2 className={styles.sectionHeading}>Intended audience</h2>
                <p className={styles.detailDesc}>{product.intended_audience}</p>
              </>
            )}

            <Link
              href={`/checkout?product=${encodeURIComponent(product.slug)}`}
              className={styles.purchaseBtn}
            >
              Continue to Checkout <ArrowRight size={17} aria-hidden="true" />
            </Link>

            <div className={styles.disclaimerBox} style={{ marginTop: "24px" }}>
              <strong>Educational Disclaimer:</strong> This digital resource is for informational awareness and personal organization only. It does not replace a consultation with a qualified reproductive-health clinician.
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
