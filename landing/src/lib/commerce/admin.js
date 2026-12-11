import crypto from "crypto";
import { PRODUCT_CATEGORIES, PRODUCT_TYPE_LABELS } from "./format.js";

export const PRODUCT_STATUSES = ["draft", "published", "unpublished", "archived"];
export const MAX_PRODUCT_FILE_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_COVER_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function normalizeSlug(input) {
  return String(input || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function sanitizeRichText(input) {
  if (typeof input !== "string") return "";
  return input
    .replace(/<\s*(script|iframe|object|embed|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<\s*(script|iframe|object|embed)[^>]*\/?\s*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(?:javascript|vbscript|data)\s*:/gi, "")
    .trim();
}

function normalizeStringList(val, maxItems = 30, maxItemLen = 300) {
  if (Array.isArray(val)) {
    return val
      .map((item) => sanitizeRichText(String(item || "")).slice(0, maxItemLen))
      .filter(Boolean)
      .slice(0, maxItems);
  }
  if (typeof val === "string") {
    return val
      .split(/\r?\n/)
      .map((item) => sanitizeRichText(item).slice(0, maxItemLen))
      .filter(Boolean)
      .slice(0, maxItems);
  }
  return [];
}

export function mapUiStatusToDb(uiStatus, existingMetadata = {}) {
  const cleanMeta =
    existingMetadata && typeof existingMetadata === "object" && !Array.isArray(existingMetadata)
      ? { ...existingMetadata }
      : {};

  if (uiStatus === "unpublished") {
    cleanMeta.publication_state = "unpublished";
    return { dbStatus: "draft", metadata: cleanMeta };
  }

  delete cleanMeta.publication_state;
  return { dbStatus: uiStatus, metadata: cleanMeta };
}

export function resolveUiStatus(product) {
  if (!product) return "draft";
  if (product.status === "published") return "published";
  if (product.status === "archived") return "archived";
  if (product.metadata?.publication_state === "unpublished") return "unpublished";
  return "draft";
}

export function mapDbProductToAdminDTO(product, stats = null) {
  if (!product) return null;
  const meta =
    product.metadata && typeof product.metadata === "object" ? product.metadata : {};
  return {
    id: product.id,
    slug: product.slug,
    title: product.title,
    subtitle: meta.subtitle || "",
    short_description: product.short_description,
    description: product.description,
    category: product.category,
    product_type: product.product_type,
    price_paise: product.price_paise,
    compare_at_paise: Number.isInteger(meta.compare_at_paise) ? meta.compare_at_paise : null,
    currency: product.currency || "INR",
    status: resolveUiStatus(product),
    db_status: product.status,
    cover_image_url: product.cover_image_url || null,
    what_you_receive: Array.isArray(product.what_you_receive) ? product.what_you_receive : [],
    benefits: Array.isArray(meta.benefits) ? meta.benefits : [],
    preview_content: meta.preview_content || "",
    intended_audience: product.intended_audience || "",
    seo_title: meta.seo_title || "",
    seo_description: meta.seo_description || "",
    tags: Array.isArray(meta.tags) ? meta.tags : [],
    display_order: Number.isInteger(product.display_order)
      ? product.display_order
      : Number.isInteger(meta.display_order)
      ? meta.display_order
      : 0,
    is_available:
      typeof product.is_available === "boolean"
        ? product.is_available
        : meta.is_available !== false,
    faqs: Array.isArray(meta.faqs) ? meta.faqs : [],
    has_file: Boolean(product.storage_object_path),
    file_info: meta.file_info || null,
    file_versions: Array.isArray(meta.file_versions) ? meta.file_versions : [],
    created_at: product.created_at,
    updated_at: product.updated_at,
    sales_count: stats?.salesCount ?? 0,
    revenue_paise: stats?.revenuePaise ?? 0,
  };
}

export function validateProductPayload(payload, { isUpdate = false, existingMetadata = {} } = {}) {
  const errors = [];
  const data = {};

  if (!isUpdate || payload.title !== undefined) {
    const title = sanitizeRichText(String(payload.title || "")).slice(0, 160);
    if (title.length < 3) errors.push("Product name must be at least 3 characters.");
    data.title = title;
  }

  if (!isUpdate || payload.slug !== undefined) {
    const slug = normalizeSlug(payload.slug || (!isUpdate ? payload.title : ""));
    if (!slug || slug.length < 3 || slug.length > 120 || !SLUG_REGEX.test(slug)) {
      errors.push("Slug must be 3-120 lowercase alphanumeric characters or hyphens.");
    }
    data.slug = slug;
  }

  if (!isUpdate || payload.short_description !== undefined) {
    const shortDesc = sanitizeRichText(String(payload.short_description || "")).slice(0, 320);
    if (shortDesc.length < 10) errors.push("Short description must be at least 10 characters.");
    data.short_description = shortDesc;
  }

  if (!isUpdate || payload.description !== undefined) {
    const desc = sanitizeRichText(String(payload.description || "")).slice(0, 12000);
    if (desc.length < 20) errors.push("Full description must be at least 20 characters.");
    data.description = desc;
  }

  if (!isUpdate || payload.category !== undefined) {
    const category = String(payload.category || "").trim();
    if (!PRODUCT_CATEGORIES.includes(category)) {
      errors.push(`Category must be one of: ${PRODUCT_CATEGORIES.join(", ")}.`);
    }
    data.category = category;
  }

  if (!isUpdate || payload.product_type !== undefined) {
    const productType = String(payload.product_type || "digital_guide").trim();
    if (!Object.keys(PRODUCT_TYPE_LABELS).includes(productType)) {
      errors.push("Invalid product type.");
    }
    data.product_type = productType;
  }

  if (!isUpdate || payload.price_paise !== undefined || payload.price_inr !== undefined) {
    let pricePaise = null;
    if (payload.price_paise !== undefined && payload.price_paise !== null && payload.price_paise !== "") {
      pricePaise = Number(payload.price_paise);
    } else if (payload.price_inr !== undefined && payload.price_inr !== null && payload.price_inr !== "") {
      pricePaise = Math.round(Number(payload.price_inr) * 100);
    }
    if (!Number.isInteger(pricePaise) || pricePaise < 0 || pricePaise > 50_000_000) {
      errors.push("Price in INR must be a valid non-negative amount.");
    }
    data.price_paise = pricePaise;
    data.currency = "INR";
  }

  if (!isUpdate || payload.status !== undefined) {
    const status = String(payload.status || "draft").trim().toLowerCase();
    if (!PRODUCT_STATUSES.includes(status)) {
      errors.push(`Status must be one of: ${PRODUCT_STATUSES.join(", ")}.`);
    }
    data.ui_status = status;
  }

  if (payload.what_you_receive !== undefined) {
    data.what_you_receive = normalizeStringList(payload.what_you_receive, 25, 240);
  } else if (!isUpdate) {
    data.what_you_receive = [];
  }

  if (payload.intended_audience !== undefined) {
    data.intended_audience = sanitizeRichText(String(payload.intended_audience || "")).slice(0, 600) || null;
  }

  if (payload.cover_image_url !== undefined) {
    const cover = String(payload.cover_image_url || "").trim();
    if (cover && !cover.startsWith("/") && !/^https:\/\/.+/i.test(cover)) {
      errors.push("Cover image URL must be a relative path or HTTPS URL.");
    }
    data.cover_image_url = cover || null;
  }

  const nextMeta =
    existingMetadata && typeof existingMetadata === "object" && !Array.isArray(existingMetadata)
      ? { ...existingMetadata }
      : {};

  if (payload.subtitle !== undefined) {
    nextMeta.subtitle = sanitizeRichText(String(payload.subtitle || "")).slice(0, 200);
  }
  if (payload.benefits !== undefined) {
    nextMeta.benefits = normalizeStringList(payload.benefits, 20, 240);
  }
  if (payload.preview_content !== undefined) {
    nextMeta.preview_content = sanitizeRichText(String(payload.preview_content || "")).slice(0, 6000);
  }
  if (payload.seo_title !== undefined) {
    nextMeta.seo_title = sanitizeRichText(String(payload.seo_title || "")).slice(0, 120);
  }
  if (payload.seo_description !== undefined) {
    nextMeta.seo_description = sanitizeRichText(String(payload.seo_description || "")).slice(0, 320);
  }
  if (payload.tags !== undefined) {
    const rawTags = Array.isArray(payload.tags)
      ? payload.tags
      : String(payload.tags || "").split(",");
    nextMeta.tags = rawTags
      .map((t) => sanitizeRichText(String(t || "")).slice(0, 40))
      .filter(Boolean)
      .slice(0, 15);
  }
  if (payload.display_order !== undefined && payload.display_order !== "") {
    const orderNum = Number(payload.display_order);
    if (!Number.isInteger(orderNum) || orderNum < 0 || orderNum > 9999) {
      errors.push("Display order must be a whole number between 0 and 9999.");
    } else {
      nextMeta.display_order = orderNum;
    }
  }
  if (payload.is_available !== undefined) {
    nextMeta.is_available = payload.is_available !== false && payload.is_available !== "false";
  }
  if (payload.faqs !== undefined) {
    let parsedFaqs = [];
    if (Array.isArray(payload.faqs)) {
      parsedFaqs = payload.faqs
        .map((f) => ({
          question: sanitizeRichText(String(f?.question || "")).slice(0, 240),
          answer: sanitizeRichText(String(f?.answer || "")).slice(0, 1000),
        }))
        .filter((f) => f.question && f.answer);
    } else if (typeof payload.faqs === "string") {
      parsedFaqs = payload.faqs
        .split(/\r?\n/)
        .map((line) => {
          const parts = line.split("|");
          if (parts.length < 2) return null;
          const question = sanitizeRichText(parts[0]).slice(0, 240);
          const answer = sanitizeRichText(parts.slice(1).join("|")).slice(0, 1000);
          return question && answer ? { question, answer } : null;
        })
        .filter(Boolean);
    }
    nextMeta.faqs = parsedFaqs.slice(0, 15);
  }
  if (payload.compare_at_paise !== undefined || payload.compare_at_inr !== undefined) {
    const rawComp =
      payload.compare_at_paise !== undefined && payload.compare_at_paise !== ""
        ? Number(payload.compare_at_paise)
        : payload.compare_at_inr !== undefined && payload.compare_at_inr !== ""
        ? Math.round(Number(payload.compare_at_inr) * 100)
        : null;
    if (rawComp !== null) {
      if (!Number.isInteger(rawComp) || rawComp < 0 || rawComp > 50_000_000) {
        errors.push("Compare-at price must be a valid non-negative amount.");
      } else {
        nextMeta.compare_at_paise = rawComp;
      }
    } else {
      delete nextMeta.compare_at_paise;
    }
  }

  if (data.ui_status) {
    const mapped = mapUiStatusToDb(data.ui_status, nextMeta);
    data.status = mapped.dbStatus;
    data.metadata = mapped.metadata;
    delete data.ui_status;
  } else {
    data.metadata = nextMeta;
  }

  return {
    ok: errors.length === 0,
    errors,
    data,
  };
}

function getFileExtension(fileName) {
  const clean = String(fileName || "").trim().toLowerCase();
  const idx = clean.lastIndexOf(".");
  return idx >= 0 ? clean.slice(idx) : "";
}

export function sanitizeFilename(fileName) {
  const base = String(fileName || "file")
    .replace(/[/\\]/g, "_")
    .replace(/\.\.+/g, ".")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return (base || "file").slice(0, 120);
}

export function validateProductFileUpload({ fileName, mimeType, sizeBytes, buffer }) {
  if (!fileName || !buffer || !(buffer instanceof Uint8Array)) {
    return { ok: false, status: 400, message: "A valid file is required." };
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, status: 400, message: "Uploaded file is empty." };
  }
  if (sizeBytes > MAX_PRODUCT_FILE_BYTES) {
    return {
      ok: false,
      status: 413,
      message: "File exceeds the maximum allowed size of 50 MB.",
    };
  }

  const ext = getFileExtension(fileName);
  const cleanMime = String(mimeType || "").toLowerCase();

  // Inspect magic bytes
  const isPdfMagic =
    buffer.length >= 4 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46; // %PDF
  const isZipMagic =
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    (buffer[2] === 0x03 || buffer[2] === 0x05) &&
    (buffer[3] === 0x04 || buffer[3] === 0x06); // PK..

  if (ext === ".pdf") {
    const allowedPdfMimes = ["application/pdf", "application/x-pdf", ""];
    if (!isPdfMagic || !allowedPdfMimes.includes(cleanMime)) {
      return {
        ok: false,
        status: 415,
        message: "Invalid PDF file: content signature or MIME type does not match PDF.",
      };
    }
    return { ok: true, extension: "pdf", contentType: "application/pdf" };
  }

  if (ext === ".zip") {
    const allowedZipMimes = [
      "application/zip",
      "application/x-zip-compressed",
      "multipart/x-zip",
      "application/octet-stream",
      "",
    ];
    if (!isZipMagic || !allowedZipMimes.includes(cleanMime)) {
      return {
        ok: false,
        status: 415,
        message: "Invalid ZIP archive: content signature or MIME type does not match ZIP.",
      };
    }
    return { ok: true, extension: "zip", contentType: "application/zip" };
  }

  return {
    ok: false,
    status: 415,
    message: "Unsupported file format. Only PDF and ZIP files are permitted.",
  };
}

export function validateCoverImageUpload({ fileName, mimeType, sizeBytes, buffer }) {
  if (!fileName || !buffer || !(buffer instanceof Uint8Array)) {
    return { ok: false, status: 400, message: "A valid image file is required." };
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, status: 400, message: "Uploaded image is empty." };
  }
  if (sizeBytes > MAX_COVER_IMAGE_BYTES) {
    return { ok: false, status: 413, message: "Cover image exceeds the 5 MB limit." };
  }

  const ext = getFileExtension(fileName);
  const cleanMime = String(mimeType || "").toLowerCase();

  const isPng =
    buffer.length >= 4 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isJpeg =
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;
  const isWebp =
    buffer.length >= 12 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50;

  if (ext === ".png" && isPng && (!cleanMime || cleanMime === "image/png")) {
    return { ok: true, extension: "png", contentType: "image/png" };
  }
  if ((ext === ".jpg" || ext === ".jpeg") && isJpeg && (!cleanMime || cleanMime === "image/jpeg")) {
    return { ok: true, extension: "jpg", contentType: "image/jpeg" };
  }
  if (ext === ".webp" && isWebp && (!cleanMime || cleanMime === "image/webp")) {
    return { ok: true, extension: "webp", contentType: "image/webp" };
  }

  return {
    ok: false,
    status: 415,
    message: "Unsupported or invalid cover image. Allowed formats: PNG, JPG, WEBP.",
  };
}

export function buildSafeStoragePath({ productId, extension, prefix = "products" }) {
  if (!UUID_REGEX.test(String(productId || ""))) {
    throw new Error("Invalid product ID for storage path.");
  }
  const safeExt = String(extension || "").replace(/[^a-z0-9]/gi, "").toLowerCase();
  if (!safeExt) {
    throw new Error("Invalid file extension.");
  }
  const safePrefix = String(prefix || "products").replace(/[^a-z0-9_-]/gi, "");
  return `${safePrefix}/${productId}/${crypto.randomUUID()}.${safeExt}`;
}

export function computeDigitalSalesMetrics({
  products = [],
  orders = [],
  orderItems = [],
}) {
  const paidOrders = orders.filter((o) => o.status === "paid");
  const refundedOrders = orders.filter((o) => o.status === "refunded");
  const pendingOrders = orders.filter((o) => o.status === "pending");
  const failedOrders = orders.filter((o) => o.status === "failed");

  const paidRevenuePaise = paidOrders.reduce((sum, o) => sum + (Number(o.total_paise) || 0), 0);
  const refundedAmountPaise = refundedOrders.reduce((sum, o) => sum + (Number(o.total_paise) || 0), 0);
  const grossSalesPaise = paidRevenuePaise + refundedAmountPaise;
  const netSalesPaise = paidRevenuePaise;
  const pendingAmountPaise = pendingOrders.reduce((sum, o) => sum + (Number(o.total_paise) || 0), 0);

  const uniqueCustomers = new Set(
    paidOrders.map((o) => String(o.customer_email || "").trim().toLowerCase()).filter(Boolean)
  );

  const averageOrderValuePaise =
    paidOrders.length > 0 ? Math.round(paidRevenuePaise / paidOrders.length) : 0;

  const paidOrderIds = new Set(paidOrders.map((o) => o.id));
  const productStatsMap = new Map();
  for (const item of orderItems) {
    if (!paidOrderIds.has(item.order_id)) continue;
    const prev = productStatsMap.get(item.product_id) || {
      productId: item.product_id,
      title: item.product_title,
      slug: item.product_slug,
      unitsSold: 0,
      revenuePaise: 0,
    };
    const qty = Number(item.quantity) || 1;
    prev.unitsSold += qty;
    prev.revenuePaise += (Number(item.unit_price_paise) || 0) * qty;
    productStatsMap.set(item.product_id, prev);
  }

  const topProducts = Array.from(productStatsMap.values()).sort(
    (a, b) => b.revenuePaise - a.revenuePaise || b.unitsSold - a.unitsSold
  );

  const dailyMap = new Map();
  for (const o of paidOrders) {
    const day = String(o.created_at || "").slice(0, 10);
    if (!day) continue;
    const prev = dailyMap.get(day) || { date: day, orders: 0, revenuePaise: 0 };
    prev.orders += 1;
    prev.revenuePaise += Number(o.total_paise) || 0;
    dailyMap.set(day, prev);
  }
  const salesOverTime = Array.from(dailyMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  return {
    totalOrders: orders.length,
    totalPaidOrders: paidOrders.length,
    totalRefundedOrders: refundedOrders.length,
    totalPendingOrders: pendingOrders.length,
    totalFailedOrders: failedOrders.length,
    grossSalesPaise,
    refundedAmountPaise,
    netSalesPaise,
    pendingAmountPaise,
    publishedProductsCount: products.filter((p) => p.status === "published").length,
    totalProductsCount: products.length,
    uniqueCustomersCount: uniqueCustomers.size,
    averageOrderValuePaise,
    topProducts,
    salesOverTime,
  };
}

export function computeRecoveryAnalytics({ orders = [], recoveries = [] } = {}) {
  const orderMap = new Map(orders.map((o) => [o.id, o]));
  const eligibleUnpaidOrders = orders.filter(
    (o) => o.status === "pending" || o.status === "failed"
  ).length;

  const sentRecoveries = recoveries.filter((r) => Boolean(r.email_sent_at));
  const deliveredCount = sentRecoveries.filter(
    (r) =>
      r.recovery_status === "delivered" ||
      r.resend_delivery_status === "delivered" ||
      r.recovery_status === "recovered"
  ).length;
  const bouncedOrFailedCount = recoveries.filter(
    (r) =>
      r.recovery_status === "bounced" ||
      r.recovery_status === "failed" ||
      r.resend_delivery_status === "bounced" ||
      r.resend_delivery_status === "failed"
  ).length;

  const recoveredList = recoveries.filter((r) => {
    if (r.recovery_status === "recovered" && r.email_sent_at) return true;
    const ord = orderMap.get(r.order_id);
    return Boolean(r.email_sent_at && ord && ord.status === "paid");
  });

  const recoveredRevenuePaise = recoveredList.reduce((sum, r) => {
    const ord = orderMap.get(r.order_id);
    return sum + (Number(ord?.total_paise) || 0);
  }, 0);

  const recoveryConversionRate =
    sentRecoveries.length > 0
      ? Number(((recoveredList.length / sentRecoveries.length) * 100).toFixed(1))
      : 0;

  return {
    eligibleUnpaidOrders,
    recoveryEmailsSent: sentRecoveries.length,
    emailsDelivered: deliveredCount,
    emailsBouncedOrFailed: bouncedOrFailedCount,
    recoveredOrdersCount: recoveredList.length,
    recoveryConversionRate,
    recoveredRevenuePaise,
  };
}

function escapeCsvCell(value) {
  let str = String(value ?? "").replace(/\r?\n/g, " ");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatOrdersCsv(orders = []) {
  const headers = [
    "Order Ref",
    "Order ID",
    "Customer Name",
    "Customer Email",
    "Products",
    "Amount (INR)",
    "Currency",
    "Order Status",
    "Payment Status",
    "Gateway",
    "Razorpay Order ID",
    "Razorpay Payment ID",
    "Access Status",
    "Created At",
  ];
  const rows = [headers.map(escapeCsvCell).join(",")];
  for (const o of orders) {
    const productsList = Array.isArray(o.products)
      ? o.products.map((p) => `${p.title} x${p.quantity || 1}`).join("; ")
      : "";
    const amountInr = ((Number(o.amountPaise) || 0) / 100).toFixed(2);
    rows.push(
      [
        o.orderRef || "",
        o.id || "",
        o.customerName || "",
        o.customerEmail || "",
        productsList,
        amountInr,
        o.currency || "INR",
        o.orderStatus || "",
        o.paymentStatus || "",
        o.provider || "razorpay",
        o.razorpayOrderId || "",
        o.razorpayPaymentId || "",
        o.entitlementStatus || "none",
        o.createdAt || "",
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }
  return rows.join("\r\n");
}
