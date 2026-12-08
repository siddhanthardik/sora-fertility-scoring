"use client";

import { useState, useEffect, useCallback } from "react";

export const CART_STORAGE_KEY = "sora_digital_cart_v1";
const CART_EVENT = "sora_digital_cart_updated";

function normalizeCartItem(product) {
  if (!product) return null;
  const slug = String(product.slug || "").trim();
  const id = String(product.id || slug).trim();
  if (!slug && !id) return null;

  const priceAmount = Number(product.priceAmount ?? product.price_amount ?? 0);
  const compareAt =
    product.compareAtAmount !== undefined && product.compareAtAmount !== null
      ? Number(product.compareAtAmount)
      : product.compare_at_amount !== undefined && product.compare_at_amount !== null
      ? Number(product.compare_at_amount)
      : null;

  return {
    id,
    slug: slug || id,
    title: String(product.title || "Digital Product"),
    subtitle: String(product.subtitle || ""),
    priceAmount: Number.isFinite(priceAmount) ? priceAmount : 0,
    compareAtAmount: Number.isFinite(compareAt) ? compareAt : null,
    currency: String(product.currency || "INR").toUpperCase(),
    coverImageUrl: product.coverImageUrl || product.cover_image_url || "",
    productType: product.productType || product.product_type || "digital_guide",
    category: product.category || "",
  };
}

export function readCart() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeCartItem).filter(Boolean);
  } catch {
    return [];
  }
}

export function writeCart(items) {
  if (typeof window === "undefined") return [];
  const clean = (Array.isArray(items) ? items : []).map(normalizeCartItem).filter(Boolean);
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(clean));
    window.dispatchEvent(new CustomEvent(CART_EVENT, { detail: clean }));
  } catch {
    // Ignore storage quota / private mode errors
  }
  return clean;
}

export function addItemToCart(product) {
  const item = normalizeCartItem(product);
  if (!item) return readCart();
  const current = readCart();
  const exists = current.some(
    (entry) => entry.slug === item.slug || (item.id && entry.id === item.id)
  );
  const next = exists
    ? current.map((entry) =>
        entry.slug === item.slug || (item.id && entry.id === item.id) ? item : entry
      )
    : [...current, item];
  return writeCart(next);
}

export function removeItemFromCart(identifier) {
  const target = String(identifier || "").trim();
  const current = readCart();
  const next = current.filter((entry) => entry.slug !== target && entry.id !== target);
  return writeCart(next);
}

export function clearCartStorage() {
  return writeCart([]);
}

export function computeCartTotals(items) {
  const list = Array.isArray(items) ? items : [];
  let subtotalMinor = 0;
  let compareAtMinor = 0;
  for (const item of list) {
    const price = Number(item.priceAmount || 0);
    const compare =
      item.compareAtAmount && Number(item.compareAtAmount) > price
        ? Number(item.compareAtAmount)
        : price;
    subtotalMinor += price;
    compareAtMinor += compare;
  }
  const savingsMinor = Math.max(0, compareAtMinor - subtotalMinor);
  return {
    count: list.length,
    subtotalMinor,
    compareAtMinor,
    savingsMinor,
    currency: list[0]?.currency || "INR",
  };
}

export function useDigitalCart() {
  const [items, setItems] = useState([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setItems(readCart());
      setHydrated(true);
    });

    const onUpdate = (ev) => {
      if (ev?.detail && Array.isArray(ev.detail)) {
        setItems(ev.detail);
      } else {
        setItems(readCart());
      }
    };
    const onStorage = (ev) => {
      if (ev.key === CART_STORAGE_KEY) {
        setItems(readCart());
      }
    };

    window.addEventListener(CART_EVENT, onUpdate);
    window.addEventListener("storage", onStorage);
    return () => {
      active = false;
      window.removeEventListener(CART_EVENT, onUpdate);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const addItem = useCallback((product) => {
    const next = addItemToCart(product);
    setItems(next);
    return next;
  }, []);

  const removeItem = useCallback((identifier) => {
    const next = removeItemFromCart(identifier);
    setItems(next);
    return next;
  }, []);

  const clearCart = useCallback(() => {
    const next = clearCartStorage();
    setItems(next);
    return next;
  }, []);

  const hasItem = useCallback(
    (identifier) => {
      const target = String(identifier || "").trim();
      return items.some((entry) => entry.slug === target || entry.id === target);
    },
    [items]
  );

  const totals = computeCartTotals(items);

  return {
    items,
    hydrated,
    totals,
    addItem,
    removeItem,
    clearCart,
    hasItem,
  };
}
