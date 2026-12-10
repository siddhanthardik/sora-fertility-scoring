"use client";

import { useState } from "react";
import Image from "next/image";
import { DEFAULT_PRODUCT_COVER } from "@/lib/commerce/cover";
import styles from "../products.module.css";

function normalizeCoverSrc(src, fallbackSrc) {
  const raw = String(src || "").trim();
  if (!raw) return fallbackSrc;
  // Guard against accidentally nested /_next/image URLs or unsafe schemes
  if (raw.startsWith("/_next/image")) return fallbackSrc;
  if (raw.startsWith("/")) return raw;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:") return raw;
  } catch {
    return fallbackSrc;
  }
  return fallbackSrc;
}

export default function ProductCoverImage({
  src,
  fallbackSrc = DEFAULT_PRODUCT_COVER,
  alt,
  priority = true,
}) {
  const safeInitial = normalizeCoverSrc(src, fallbackSrc);
  const [currentSrc, setCurrentSrc] = useState(safeInitial);
  const [failed, setFailed] = useState(false);

  const handleError = () => {
    if (!failed && currentSrc !== fallbackSrc) {
      setFailed(true);
      setCurrentSrc(fallbackSrc);
    }
  };

  return (
    <div className={styles.coverFrame}>
      <Image
        src={currentSrc}
        alt={alt}
        width={720}
        height={900}
        sizes="(max-width: 959px) 100vw, 44vw"
        className={styles.detailImage}
        priority={priority}
        onError={handleError}
      />
    </div>
  );
}
