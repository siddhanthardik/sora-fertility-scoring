"use client";

import { useState, useEffect, useCallback } from "react";

export const CART_STORAGE_KEY = "sora_digital_cart_v1";
const CART_EVENT = "sora_digital_cart_updated";

export function resolveUnitPricePaise(product) {
  if (!product || typeof product !== "object") return null;
  const raw =
    product.price_paise ??
    product.priceAmount ??
    product.price_amount ??
    null;
  if (raw === null || raw === undefined || raw === "") return null;
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

export function normalizeCartItem(product) {
  if (!product) return null;
  const slug = String(product.slug || "").trim();
  const id = String(product.id || slug).trim();
  if (!slug && !id) return null;

  const pricePaise = resolveUnitPricePaise(product);
  const rawCompare =
    product.compare_at_paise ??
    product.compareAtAmount ??
    product.compare_at_amount ??
    null;
  const parsedCompare =
    rawCompare !== null && rawCompare !== undefined && rawCompare !== ""
      ? Number(rawCompare)
      : null;
  const compareAt =
    Number.isInteger(parsedCompare) && pricePaise !== null && parsedCompare > pricePaise
      ? parsedCompare
      : null;

  return {
    id,
    slug: slug || id,
    title: String(product.title || "Digital Product"),
    subtitle: String(product.subtitle || ""),
    quantity: 1,
    price_paise: pricePaise,
    priceAmount: pricePaise,
    compare_at_paise: compareAt,
    compareAtAmount: compareAt,
    currency: String(product.currency || "INR").toUpperCase(),
    cover_image_url: product.cover_image_url || product.coverImageUrl || "",
    coverImageUrl: product.coverImageUrl || product.cover_image_url || "",
    product_type: product.product_type || product.productType || "digital_guide",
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

export function reconcileCartItemsWithCatalog(items, catalogProducts = []) {
  const list = Array.isArray(items) ? items : [];
  if (!Array.isArray(catalogProducts) || catalogProducts.length === 0) {
    return {
      items: list.map(normalizeCartItem).filter(Boolean),
      unavailableItems: [],
      changed: false,
    };
  }
  const bySlug = new Map();
  const byId = new Map();
  for (const prod of catalogProducts) {
    if (!prod) continue;
    if (prod.slug) bySlug.set(prod.slug, prod);
    if (prod.id) byId.set(prod.id, prod);
  }

  const reconciled = [];
  const unavailableItems = [];
  let changed = false;

  for (const raw of list) {
    const existing = normalizeCartItem(raw);
    if (!existing) continue;
    const match = bySlug.get(existing.slug) || byId.get(existing.id) || null;
    if (!match) {
      unavailableItems.push(existing);
      continue;
    }
    const fresh = normalizeCartItem(match);
    if (
      fresh &&
      (fresh.priceAmount !== existing.priceAmount ||
        fresh.title !== existing.title ||
        fresh.coverImageUrl !== existing.coverImageUrl)
    ) {
      changed = true;
    }
    if (fresh) reconciled.push(fresh);
  }

  return { items: reconciled, unavailableItems, changed };
}

export function computeCartTotals(items) {
  const list = Array.isArray(items) ? items : [];
  let subtotalMinor = 0;
  let compareAtMinor = 0;
  let hasInvalidPrice = false;
  for (const item of list) {
    const price = resolveUnitPricePaise(item);
    if (price === null) {
      hasInvalidPrice = true;
      continue;
    }
    const qty = Math.max(1, Number(item.quantity) || 1);
    const lineTotal = price * qty;
    const compare =
      item.compareAtAmount && Number(item.compareAtAmount) > price
        ? Number(item.compareAtAmount) * qty
        : lineTotal;
    subtotalMinor += lineTotal;
    compareAtMinor += compare;
  }
  const savingsMinor = Math.max(0, compareAtMinor - subtotalMinor);
  return {
    count: list.length,
    subtotalMinor,
    compareAtMinor,
    savingsMinor,
    hasInvalidPrice,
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

  const syncWithCatalog = useCallback((catalogProducts) => {
    const current = readCart();
    const { items: nextItems, changed } = reconcileCartItemsWithCatalog(current, catalogProducts);
    if (changed && nextItems.length > 0) {
      writeCart(nextItems);
      setItems(nextItems);
    }
    return nextItems;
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
    syncWithCatalog,
    hasItem,
  };
}
