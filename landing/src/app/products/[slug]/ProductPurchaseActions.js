"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ShoppingBag } from "lucide-react";
import { useDigitalCart } from "@/lib/commerce/cart";
import StoreCartDrawer from "@/components/StoreCartDrawer";
import styles from "../products.module.css";

export default function ProductPurchaseActions({ product }) {
  const cart = useDigitalCart();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const inCart = cart.hydrated && cart.hasItem(product.slug);

  function handleAddToCart() {
    cart.addItem(product);
    setDrawerOpen(true);
  }

  return (
    <>
      <div className={styles.detailActionGroup}>
        <Link
          href={`/checkout?product=${encodeURIComponent(product.slug)}`}
          className={styles.purchaseBtn}
        >
          Buy Now <ArrowRight size={17} aria-hidden="true" />
        </Link>

        <button
          type="button"
          onClick={handleAddToCart}
          className={inCart ? styles.addToCartActiveBtn : styles.addToCartBtn}
        >
          {inCart ? (
            <>
              <Check size={16} aria-hidden="true" /> In Cart ({cart.items.length}) — View Cart
            </>
          ) : (
            <>
              <ShoppingBag size={16} aria-hidden="true" /> Add to Cart
            </>
          )}
        </button>
      </div>

      {cart.hydrated && cart.items.length > 0 && (
        <div className={styles.cartInlineNote}>
          <span>
            {cart.items.length} item{cart.items.length === 1 ? "" : "s"} in your cart.
          </span>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className={styles.inlineLinkBtn}
          >
            Open Cart &amp; Checkout →
          </button>
        </div>
      )}

      <StoreCartDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} cart={cart} />
    </>
  );
}
