"use client";

import { useEffect } from "react";
import {
  captureAndPersistAttribution,
  trackClientFunnelEvent,
} from "@/lib/commerce/analytics";

export default function ProductViewTracker({ productSlug, amountPaise = null, currency = "INR" }) {
  useEffect(() => {
    const attribution = captureAndPersistAttribution();
    trackClientFunnelEvent({
      eventName: "product_page_viewed",
      productSlug,
      amountPaise,
      currency,
      attribution,
    });
  }, [productSlug, amountPaise, currency]);

  return null;
}
