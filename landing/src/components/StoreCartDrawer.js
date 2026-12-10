"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowRight, ShoppingBag, Trash2, X } from "lucide-react";
import { formatPriceMinorUnits, PRODUCT_TYPE_LABELS } from "@/lib/commerce/format";
import { resolveUnitPricePaise } from "@/lib/commerce/cart";
import { DEFAULT_PRODUCT_COVER, resolveProductCover } from "@/lib/commerce/cover";

export default function StoreCartDrawer({ open, onClose, cart }) {
  const { items = [], totals = {}, removeItem, clearCart, syncWithCatalog } = cart || {};

  // Heal any stale legacy ₹0 cart items in localStorage against authoritative published catalog
  useEffect(() => {
    if (!open || items.length === 0 || !totals.hasInvalidPrice || !syncWithCatalog) return;
    let active = true;
    fetch("/api/commerce/products", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.products) && data.products.length > 0) {
          syncWithCatalog(data.products);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, items.length, totals.hasInvalidPrice, syncWithCatalog]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Your Digital Cart"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 80,
        display: "flex",
        justifyContent: "flex-end",
        background: "rgba(36, 33, 36, 0.42)",
        backdropFilter: "blur(2px)",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        style={{
          width: "min(440px, 100vw)",
          height: "100%",
          background: "#FAF7F2",
          borderLeft: "1px solid #E9E2D9",
          display: "flex",
          flexDirection: "column",
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            padding: "20px 24px",
            background: "#FFFFFF",
            borderBottom: "1px solid #E9E2D9",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "10px",
                background: "#F8ECEE",
                color: "#B85D6F",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ShoppingBag size={18} aria-hidden="true" />
            </span>
            <div>
              <h2
                style={{
                  margin: 0,
                  fontFamily: "var(--font-display)",
                  fontSize: "1.18rem",
                  color: "#242124",
                }}
              >
                Your Selection ({items.length})
              </h2>
              <p style={{ margin: 0, fontSize: "0.78rem", color: "#5C5658" }}>
                Instant digital delivery after Razorpay checkout
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            style={{
              width: "34px",
              height: "34px",
              borderRadius: "8px",
              border: "1px solid #E9E2D9",
              background: "#FFFFFF",
              color: "#242124",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px" }}>
          {items.length === 0 ? (
            <div
              style={{
                background: "#FFFFFF",
                border: "1px solid #E9E2D9",
                borderRadius: "14px",
                padding: "36px 22px",
                textAlign: "center",
              }}
            >
              <ShoppingBag size={28} style={{ color: "#B85D6F", marginBottom: "10px" }} aria-hidden="true" />
              <p
                style={{
                  margin: "0 0 6px",
                  fontFamily: "var(--font-display)",
                  fontSize: "1.1rem",
                  fontWeight: 700,
                  color: "#242124",
                }}
              >
                Your cart is empty
              </p>
              <p style={{ margin: 0, fontSize: "0.88rem", color: "#5C5658", lineHeight: 1.55 }}>
                Add guides, workbooks, or planning programmes to purchase together in one checkout.
              </p>
            </div>
          ) : (
            <div style={{ display: "grid", gap: "12px" }}>
              {items.map((item, idx) => (
                <div
                  key={item.slug || item.id}
                  style={{
                    background: "#FFFFFF",
                    border: "1px solid #E9E2D9",
                    borderRadius: "12px",
                    padding: "12px",
                    display: "flex",
                    gap: "12px",
                    alignItems: "center",
                  }}
                >
                  <img
                    src={resolveProductCover(item)}
                    alt={item.title}
                    style={{
                      width: "56px",
                      height: "70px",
                      borderRadius: "8px",
                      objectFit: "contain",
                      background: "#FAF7F2",
                      padding: "3px",
                      boxSizing: "border-box",
                      border: "1px solid #F4EFE8",
                      flexShrink: 0,
                    }}
                    onError={(e) => {
                      if (e.currentTarget.dataset.fallbackApplied) return;
                      e.currentTarget.dataset.fallbackApplied = "1";
                      e.currentTarget.src = DEFAULT_PRODUCT_COVER;
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: "0.72rem",
                        fontWeight: 600,
                        color: "#5E7C6B",
                        marginBottom: "2px",
                      }}
                    >
                      {PRODUCT_TYPE_LABELS[item.productType] || "Digital Guide"}
                    </div>
                    <Link
                      href={`/products/${item.slug}`}
                      onClick={onClose}
                      style={{
                        display: "block",
                        fontFamily: "var(--font-display)",
                        fontSize: "0.96rem",
                        fontWeight: 700,
                        color: "#242124",
                        textDecoration: "none",
                        marginBottom: "4px",
                      }}
                    >
                      {item.title}
                    </Link>
                    <div style={{ fontSize: "0.78rem", color: "#5C5658", marginBottom: "4px" }}>
                      Quantity {Math.max(1, Number(item.quantity) || 1)}
                    </div>
                    {resolveUnitPricePaise(item) !== null ? (
                      <div style={{ fontSize: "0.92rem", fontWeight: 700, color: "#B85D6F" }}>
                        {formatPriceMinorUnits(resolveUnitPricePaise(item), item.currency)}
                      </div>
                    ) : (
                      <div style={{ fontSize: "0.82rem", fontWeight: 600, color: "#9E2A2B" }}>
                        Price unavailable — please refresh
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem?.(item.slug || item.id)}
                    aria-label={`Remove ${item.title}`}
                    style={{
                      border: "1px solid #E9E2D9",
                      background: "#FAF7F2",
                      color: "#5C5658",
                      borderRadius: "8px",
                      width: "32px",
                      height: "32px",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                      flexShrink: 0,
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div
            style={{
              padding: "20px 24px",
              background: "#FFFFFF",
              borderTop: "1px solid #E9E2D9",
              display: "grid",
              gap: "12px",
            }}
          >
            {totals.hasInvalidPrice && (
              <div style={{ padding: "8px 10px", borderRadius: "8px", background: "#FCE8E6", color: "#9E2A2B", fontSize: "0.82rem" }}>
                One or more items have an invalid price. Remove the item or refresh the page before checkout.
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: "0.9rem", color: "#5C5658" }}>
              <span>Subtotal</span>
              <span style={{ fontWeight: 600, color: "#242124" }}>
                {totals.hasInvalidPrice
                  ? "—"
                  : formatPriceMinorUnits(totals.subtotalMinor, totals.currency)}
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <span style={{ fontSize: "0.95rem", fontWeight: 600, color: "#242124" }}>Total (INR)</span>
              <span
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: "1.45rem",
                  fontWeight: 700,
                  color: "#242124",
                }}
              >
                {totals.hasInvalidPrice
                  ? "—"
                  : formatPriceMinorUnits(totals.subtotalMinor, totals.currency)}
              </span>
            </div>

            {totals.hasInvalidPrice ? (
              <button
                type="button"
                disabled
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  padding: "14px 20px",
                  borderRadius: "10px",
                  background: "#D6CCC0",
                  color: "#FFFFFF",
                  border: "none",
                  fontWeight: 600,
                  fontSize: "0.96rem",
                  cursor: "not-allowed",
                }}
              >
                Proceed to Checkout <ArrowRight size={16} aria-hidden="true" />
              </button>
            ) : (
              <Link
                href="/checkout?cart=1"
                onClick={onClose}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  padding: "14px 20px",
                  borderRadius: "10px",
                  background: "#B85D6F",
                  color: "#FFFFFF",
                  textDecoration: "none",
                  fontWeight: 600,
                  fontSize: "0.96rem",
                }}
              >
                Proceed to Checkout <ArrowRight size={16} aria-hidden="true" />
              </Link>
            )}

            <button
              type="button"
              onClick={() => clearCart?.()}
              style={{
                border: "none",
                background: "transparent",
                color: "#5C5658",
                fontSize: "0.82rem",
                cursor: "pointer",
                textDecoration: "underline",
              }}
            >
              Clear selection
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
