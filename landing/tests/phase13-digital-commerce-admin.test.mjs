import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  MAX_PRODUCT_FILE_BYTES,
  buildSafeStoragePath,
  computeDigitalSalesMetrics,
  mapDbProductToAdminDTO,
  resolveUiStatus,
  sanitizeRichText,
  validateCoverImageUpload,
  validateProductFileUpload,
  validateProductPayload,
} from "../src/lib/commerce/admin.js";
import { toPublicProductDTO } from "../src/lib/commerce/catalog.js";
import { createMemoryCommerceStore } from "../src/lib/commerce/store.js";
import {
  getProtectedFulfillment,
  processConsumerWebhookEvent,
  verifyConsumerPayment,
} from "../src/lib/commerce/service.js";

const ROOT = process.cwd();

function readFile(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

test("Phase 13B — Product validation, rich-text sanitization, and status mapping", () => {
  const validDraft = validateProductPayload({
    title: "IVF Cycle Companion",
    slug: "ivf-cycle-companion",
    short_description: "A structured guide to preparing for your IVF cycle.",
    description: "Detailed step-by-step walkthrough of stimulation, retrieval, and transfer.",
    category: "IVF Preparation",
    product_type: "digital_guide",
    price_inr: 499,
    compare_at_inr: 799,
    status: "draft",
    preview_content: "<script>alert(1)</script>Chapter 1 overview",
  });

  assert.equal(validDraft.ok, true);
  assert.equal(validDraft.data.price_paise, 49900);
  assert.equal(validDraft.data.status, "draft");
  assert.equal(validDraft.data.metadata.compare_at_paise, 79900);
  assert.equal(validDraft.data.metadata.preview_content, "Chapter 1 overview");

  const unpublished = validateProductPayload(
    { status: "unpublished" },
    { isUpdate: true, existingMetadata: validDraft.data.metadata }
  );
  assert.equal(unpublished.ok, true);
  assert.equal(unpublished.data.status, "draft");
  assert.equal(unpublished.data.metadata.publication_state, "unpublished");
  assert.equal(
    resolveUiStatus({ status: "draft", metadata: unpublished.data.metadata }),
    "unpublished"
  );

  const negativePrice = validateProductPayload({
    title: "Bad Price Product",
    slug: "bad-price",
    short_description: "Short description here.",
    description: "Longer description for validation test.",
    category: "PCOS Education",
    price_inr: -100,
    status: "draft",
  });
  assert.equal(negativePrice.ok, false);
  assert.match(negativePrice.errors.join(" "), /non-negative/i);

  const badHtml = sanitizeRichText('<p onclick="evil()">Safe</p><iframe src="x"></iframe>');
  assert.doesNotMatch(badHtml, /onclick/i);
  assert.doesNotMatch(badHtml, /iframe/i);

  const pubDto = toPublicProductDTO({
    id: "p1",
    slug: "ivf-cycle-companion",
    title: "IVF Cycle Companion",
    short_description: "Short",
    description: "Desc",
    category: "IVF Preparation",
    product_type: "digital_guide",
    price_paise: 49900,
    currency: "INR",
    storage_bucket: "consumer-products",
    storage_object_path: "products/p1/secret.pdf",
    metadata: { subtitle: "Sub", compare_at_paise: 79900 },
  });
  assert.equal("storage_object_path" in pubDto, false);
  assert.equal("storage_bucket" in pubDto, false);
  assert.equal(pubDto.subtitle, "Sub");
  assert.equal(pubDto.compare_at_paise, 79900);

  const adminDto = mapDbProductToAdminDTO({
    id: "p1",
    slug: "ivf-cycle-companion",
    title: "IVF Cycle Companion",
    short_description: "Short",
    description: "Desc",
    category: "IVF Preparation",
    product_type: "digital_guide",
    price_paise: 49900,
    currency: "INR",
    status: "draft",
    storage_object_path: "products/p1/secret.pdf",
    metadata: { publication_state: "unpublished", file_info: { fileName: "guide.pdf" } },
  });
  assert.equal(adminDto.status, "unpublished");
  assert.equal(adminDto.has_file, true);
});

test("Phase 13C — File manager validates magic bytes, MIME, size, and safe storage paths", () => {
  const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]); // %PDF-1.4
  const validPdf = validateProductFileUpload({
    fileName: "guide.pdf",
    mimeType: "application/pdf",
    sizeBytes: pdfBytes.byteLength,
    buffer: pdfBytes,
  });
  assert.equal(validPdf.ok, true);
  assert.equal(validPdf.extension, "pdf");

  const zipBytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
  const validZip = validateProductFileUpload({
    fileName: "toolkit.zip",
    mimeType: "application/zip",
    sizeBytes: zipBytes.byteLength,
    buffer: zipBytes,
  });
  assert.equal(validZip.ok, true);
  assert.equal(validZip.extension, "zip");

  // Spoofed executable disguised as .pdf -> 415 Unsupported Media Type
  const exeBytes = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]); // MZ header
  const spoofed = validateProductFileUpload({
    fileName: "malware.pdf",
    mimeType: "application/pdf",
    sizeBytes: exeBytes.byteLength,
    buffer: exeBytes,
  });
  assert.equal(spoofed.ok, false);
  assert.equal(spoofed.status, 415);

  // Unsupported format (.docx) -> 415
  const unsupportedFile = validateProductFileUpload({
    fileName: "notes.docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    sizeBytes: 128,
    buffer: new Uint8Array([0x50, 0x4b, 0x03, 0x04]),
  });
  assert.equal(unsupportedFile.ok, false);
  assert.equal(unsupportedFile.status, 415);

  // Oversized file (> 50 MB) -> 413
  const oversized = validateProductFileUpload({
    fileName: "huge.pdf",
    mimeType: "application/pdf",
    sizeBytes: MAX_PRODUCT_FILE_BYTES + 1,
    buffer: pdfBytes,
  });
  assert.equal(oversized.ok, false);
  assert.equal(oversized.status, 413);

  // Cover image PNG magic bytes
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(
    validateCoverImageUpload({
      fileName: "cover.png",
      mimeType: "image/png",
      sizeBytes: pngBytes.byteLength,
      buffer: pngBytes,
    }).ok,
    true
  );

  // Unsupported cover image format (.svg) -> 415
  const badCover = validateCoverImageUpload({
    fileName: "cover.svg",
    mimeType: "image/svg+xml",
    sizeBytes: 32,
    buffer: new Uint8Array([0x3c, 0x73, 0x76, 0x67]),
  });
  assert.equal(badCover.ok, false);
  assert.equal(badCover.status, 415);

  // Oversized cover image (> 5 MB) -> 413
  const bigCover = validateCoverImageUpload({
    fileName: "cover.png",
    mimeType: "image/png",
    sizeBytes: 5 * 1024 * 1024 + 1,
    buffer: pngBytes,
  });
  assert.equal(bigCover.ok, false);
  assert.equal(bigCover.status, 413);

  // Path traversal protection
  assert.throws(() =>
    buildSafeStoragePath({ productId: "../evil", extension: "pdf" })
  );
  const safePath = buildSafeStoragePath({
    productId: "11111111-1111-4111-8111-111111111111",
    extension: "pdf",
  });
  assert.match(safePath, /^products\/11111111-1111-4111-8111-111111111111\/[0-9a-f-]+\.pdf$/);
});

test("Phase 13F — Fulfillment preserves active customer access if product is later unpublished, and blocks revoked access", async () => {
  const product = {
    id: "prod-1",
    slug: "ivf-guide",
    title: "IVF Guide",
    status: "draft", // later unpublished after purchase
    storage_object_path: "products/prod-1/file.pdf",
    what_you_receive: ["PDF Guide"],
    description: "Desc",
    intended_audience: "Patients",
  };

  const store = createMemoryCommerceStore();
  const { order } = await store.createPendingOrder({
    order: {
      order_ref: "SORA-20261207-TEST1",
      customer_email: "buyer@example.com",
      status: "pending",
      currency: "INR",
      subtotal_paise: 49900,
      total_paise: 49900,
      provider: "razorpay",
      razorpay_order_id: "order_rzp_1",
    },
    item: {
      product_id: "prod-1",
      product_slug: "ivf-guide",
      product_title: "IVF Guide",
      unit_price_paise: 49900,
      quantity: 1,
      currency: "INR",
    },
  });

  const sig = crypto
    .createHmac("sha256", "test_secret")
    .update("order_rzp_1|pay_rzp_1")
    .digest("hex");

  const verified = await verifyConsumerPayment({
    orderRef: order.order_ref,
    razorpayOrderId: "order_rzp_1",
    razorpayPaymentId: "pay_rzp_1",
    razorpaySignature: sig,
    keySecret: "test_secret",
    store,
    razorpayClient: {
      payments: {
        async fetch() {
          return {
            id: "pay_rzp_1",
            order_id: "order_rzp_1",
            amount: 49900,
            currency: "INR",
            status: "captured",
          };
        },
      },
    },
    emailSender: async () => {},
  });

  assert.equal(verified.ok, true);

  // Even though product.status is now "draft" (unpublished), paid customer can still fulfill
  const fulfilled = await getProtectedFulfillment({
    orderRef: order.order_ref,
    rawToken: verified.accessToken,
    store,
    productsOverride: [product],
  });
  assert.equal(fulfilled.ok, true);
  assert.equal(fulfilled.fulfillment.storageObjectPath, "products/prod-1/file.pdf");

  // Duplicate webhook does not duplicate entitlement
  const w1 = await processConsumerWebhookEvent({
    eventId: "evt_1",
    eventType: "payment.captured",
    paymentEntity: { id: "pay_rzp_1", order_id: "order_rzp_1", amount: 49900, currency: "INR" },
    store,
  });
  const w2 = await processConsumerWebhookEvent({
    eventId: "evt_1",
    eventType: "payment.captured",
    paymentEntity: { id: "pay_rzp_1", order_id: "order_rzp_1", amount: 49900, currency: "INR" },
    store,
  });
  assert.equal(w1.ok, true);
  assert.equal(w2.duplicate, true);
  const ents = await store.getEntitlementsByOrderId(order.id);
  assert.equal(ents.length, 1);

  // Refund webhook revokes entitlement and blocks fulfillment
  await processConsumerWebhookEvent({
    eventId: "evt_refund",
    eventType: "payment.refunded",
    paymentEntity: { id: "pay_rzp_1", order_id: "order_rzp_1" },
    store,
  });
  const afterRefund = await getProtectedFulfillment({
    orderRef: order.order_ref,
    rawToken: verified.accessToken,
    store,
    productsOverride: [product],
  });
  assert.equal(afterRefund.ok, false);
  assert.equal(afterRefund.status, 403);
});

test("Phase 13H — Sales dashboard computes accurate real metrics without fabrication", () => {
  const metrics = computeDigitalSalesMetrics({
    products: [
      { id: "p1", status: "published" },
      { id: "p2", status: "draft" },
    ],
    orders: [
      { id: "o1", status: "paid", total_paise: 50000, customer_email: "a@example.com", created_at: "2026-12-01T10:00:00Z" },
      { id: "o2", status: "paid", total_paise: 100000, customer_email: "b@example.com", created_at: "2026-12-01T11:00:00Z" },
      { id: "o3", status: "refunded", total_paise: 50000, customer_email: "c@example.com", created_at: "2026-12-02T10:00:00Z" },
      { id: "o4", status: "pending", total_paise: 50000, customer_email: "d@example.com", created_at: "2026-12-02T12:00:00Z" },
    ],
    orderItems: [
      { order_id: "o1", product_id: "p1", product_title: "Guide A", product_slug: "guide-a", unit_price_paise: 50000, quantity: 1 },
      { order_id: "o2", product_id: "p1", product_title: "Guide A", product_slug: "guide-a", unit_price_paise: 100000, quantity: 1 },
      { order_id: "o3", product_id: "p1", product_title: "Guide A", product_slug: "guide-a", unit_price_paise: 50000, quantity: 1 },
    ],
  });

  assert.equal(metrics.totalPaidOrders, 2);
  assert.equal(metrics.grossSalesPaise, 200000);
  assert.equal(metrics.refundedAmountPaise, 50000);
  assert.equal(metrics.netSalesPaise, 150000);
  assert.equal(metrics.pendingAmountPaise, 50000);
  assert.equal(metrics.publishedProductsCount, 1);
  assert.equal(metrics.uniqueCustomersCount, 2);
  assert.equal(metrics.averageOrderValuePaise, 75000);
  assert.equal(metrics.topProducts[0].unitsSold, 2);
  assert.equal(metrics.topProducts[0].revenuePaise, 150000);
});

test("Phase 13 — Superadmin & Consumer Library API routes enforce authentication and private storage", () => {
  const adminRoutes = [
    "src/app/api/superadmin/commerce/products/route.js",
    "src/app/api/superadmin/commerce/products/[id]/route.js",
    "src/app/api/superadmin/commerce/products/[id]/cover/route.js",
    "src/app/api/superadmin/commerce/products/[id]/file/route.js",
    "src/app/api/superadmin/commerce/orders/route.js",
    "src/app/api/superadmin/commerce/orders/[id]/route.js",
    "src/app/api/superadmin/commerce/delivery/route.js",
    "src/app/api/superadmin/commerce/analytics/route.js",
  ];
  for (const rel of adminRoutes) {
    const src = readFile(rel);
    assert.match(src, /authorizeSuperadminRequest/, `${rel} must use authorizeSuperadminRequest`);
  }

  const librarySrc = readFile("src/app/api/my-journey/library/route.js");
  assert.match(librarySrc, /getConsumerSession/);

  const downloadSrc = readFile("src/app/api/my-journey/library/[entitlementId]/download/route.js");
  assert.match(downloadSrc, /getConsumerSession/);
  assert.match(downloadSrc, /createSignedUrl\(/);
  assert.doesNotMatch(downloadSrc, /getPublicUrl\(/);
});

test("Digital Products Admin — auth gating, credentials, no-store, PUT support, and draft validation", () => {
  // Draft product creation without cover or PDF (Practical PCOS Reversal Handbook)
  const pcosDraft = validateProductPayload({
    title: "Practical PCOS Reversal Handbook",
    slug: "practical-pcos-reversal-handbook",
    short_description: "Actionable evidence-aligned PCOS lifestyle and fertility handbook.",
    description:
      "A comprehensive, practical guide covering insulin sensitivity, cycle tracking, nutrition, and sustainable habits for PCOS.",
    category: "Fertility Education",
    product_type: "digital_guide",
    price_inr: 299,
    status: "draft",
  });
  assert.equal(pcosDraft.ok, true);
  assert.equal(pcosDraft.data.slug, "practical-pcos-reversal-handbook");
  assert.equal(pcosDraft.data.price_paise, 29900);
  assert.equal(pcosDraft.data.status, "draft");
  assert.equal(pcosDraft.data.cover_image_url, undefined);

  // Superadmin session route and shell enforce dynamic no-store & credentials
  const sessionRouteSrc = readFile("src/app/api/superadmin/session/route.js");
  assert.match(sessionRouteSrc, /export const dynamic = "force-dynamic"/);
  assert.match(sessionRouteSrc, /Cache-Control/);

  const shellSrc = readFile("src/components/SuperadminShell.js");
  assert.match(shellSrc, /credentials:\s*"include"/);
  assert.match(shellSrc, /cache:\s*"no-store"/);

  // Auth helper normalizes forwarded hosts and supports request-cookie fallback
  const authSrc = readFile("src/app/lib/superadminAuth.js");
  assert.match(authSrc, /split\(","\)\[0\]/);
  assert.match(authSrc, /extractCookieFromHeader/);

  // Products list & edit pages gate fetches inside SuperadminShell children and include credentials
  const listPageSrc = readFile("src/app/superadmin/products/page.js");
  assert.match(listPageSrc, /function ProductsListContent\(/);
  assert.match(listPageSrc, /<ProductsListContent \/>/);
  assert.match(listPageSrc, /credentials:\s*"include"/);

  const editPageSrc = readFile("src/app/superadmin/products/[id]/edit/page.js");
  assert.match(editPageSrc, /function EditProductContent\(/);
  assert.match(editPageSrc, /credentials:\s*"include"/);

  // Product editor includes credentials, XHR withCredentials, PDF replacement confirmation, and status-code handling
  const editorSrc = readFile("src/components/SuperadminProductEditor.js");
  assert.match(editorSrc, /xhr\.withCredentials = true/);
  assert.match(editorSrc, /formatAdminApiError/);
  assert.match(editorSrc, /status === 413/);
  assert.match(editorSrc, /status === 415/);
  assert.match(editorSrc, /window\.confirm\(\s*`Replace the current file/);

  // Product [id] route exports PUT alias alongside PATCH and sets force-dynamic
  const productIdRouteSrc = readFile("src/app/api/superadmin/commerce/products/[id]/route.js");
  assert.match(productIdRouteSrc, /export const dynamic = "force-dynamic"/);
  assert.match(productIdRouteSrc, /export async function PUT\(/);
});
