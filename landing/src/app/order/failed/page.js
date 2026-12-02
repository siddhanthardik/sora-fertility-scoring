"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle } from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import styles from "../../checkout/checkout.module.css";

function OrderFailedContent() {
  const searchParams = useSearchParams();
  const orderRef = searchParams.get("order");

  return (
    <main className={styles.main}>
      <div className={styles.card}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px", color: "#913443" }}>
          <AlertCircle size={26} aria-hidden="true" />
          <h1 className={styles.title} style={{ margin: 0 }}>
            Payment Not Completed
          </h1>
        </div>
        <p className={styles.subtitle}>
          Your payment was not verified or was cancelled. No digital product entitlement was activated.
        </p>
        {orderRef && (
          <p style={{ fontSize: "0.9rem", color: "#5c5658", marginBottom: "20px" }}>
            Reference: <strong>{orderRef}</strong>
          </p>
        )}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
          <Link href="/products" className={styles.submitBtn} style={{ textDecoration: "none", width: "auto" }}>
            Return to Digital Guides
          </Link>
          <Link href="/contact" className={styles.backLink} style={{ padding: "12px 18px" }}>
            Contact Support
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function OrderFailedPage() {
  return (
    <div className={styles.container}>
      <Navbar />
      <Suspense fallback={<main className={styles.main}><div className={styles.card}>Loading...</div></main>}>
        <OrderFailedContent />
      </Suspense>
      <Footer />
    </div>
  );
}
