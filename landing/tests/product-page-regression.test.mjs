import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { detectInAppBrowser } from "../src/lib/commerce/browser.js";
import { createMemoryCommerceStore } from "../src/lib/commerce/store.js";
import { createConsumerCheckout } from "../src/lib/commerce/service.js";
import { getPublishedProductBySlug, toPublicProductDTO } from "../src/lib/commerce/catalog.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const landingRoot = path.resolve(__dirname, "..");

test("Product detail page: no undefined publicProduct reference and proper notFound() guard", () => {
  const pageSrc = fs.readFileSync(
    path.join(landingRoot, "src/app/products/[slug]/page.js"),
    "utf8"
  );

  // Must never reference undeclared `publicProduct`
  assert.equal(/\bpublicProduct\b/.test(pageSrc), false);

  // Must pass declared `product` fields to ProductViewTracker
  assert.match(pageSrc, /<ProductViewTracker[\s\S]*productSlug=\{product\.slug\}/);
  assert.match(pageSrc, /<ProductViewTracker[\s\S]*amountPaise=\{product\.price_paise\}/);
  assert.match(pageSrc, /<ProductViewTracker[\s\S]*currency=\{product\.currency\}/);

  // Must guard missing/unpublished products with notFound() before rendering
  assert.match(pageSrc, /const product = await getPublishedProductBySlug\(slug\);\s*if \(!product\) \{\s*notFound\(\);/);
});

test("Product lookup: missing, invalid, and unpublished slugs return null cleanly", async () => {
  const published = {
    id: "prod_1",
    slug: "practical-pcos-reversal-handbook",
    title: "Practical PCOS Reversal Handbook",
    short_description: "Guide",
    description: "Desc",
    category: "PCOS Education",
    product_type: "digital_guide",
    price_paise: 29900,
    currency: "INR",
    status: "published",
  };
  const draft = { ...published, id: "prod_2", slug: "draft-guide", status: "draft" };
  const override = [published, draft];

  assert.equal(await getPublishedProductBySlug("", { productsOverride: override }), null);
  assert.equal(await getPublishedProductBySlug("non-existent-slug", { productsOverride: override }), null);
  assert.equal(await getPublishedProductBySlug("draft-guide", { productsOverride: override }), null);

  const found = await getPublishedProductBySlug("practical-pcos-reversal-handbook", {
    productsOverride: override,
  });
  assert.ok(found);
  const dto = toPublicProductDTO(found);
  assert.equal(dto.slug, "practical-pcos-reversal-handbook");
  assert.equal(dto.priceAmount, 29900);
});

test("Browser compatibility & checkout initiation across Chrome, Instagram Android, and Facebook Android UAs", async () => {
  const chromeMobile = detectInAppBrowser(
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36"
  );
  assert.equal(chromeMobile.isInAppBrowser, false);
  assert.equal(chromeMobile.browserCategory, "chrome");

  const igAndroid = detectInAppBrowser(
    "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36 Instagram 325.0.0.30.91"
  );
  assert.equal(igAndroid.isInAppBrowser, true);
  assert.equal(igAndroid.inAppName, "Instagram");
  assert.equal(igAndroid.platform, "android");

  const fbAndroid = detectInAppBrowser(
    "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36 [FBAN/FB4A;FBAV/452.0.0.35.110;]"
  );
  assert.equal(fbAndroid.isInAppBrowser, true);
  assert.equal(fbAndroid.inAppName, "Facebook");
  assert.equal(fbAndroid.platform, "android");

  // Checkout initiation & Razorpay order creation remains intact
  const store = createMemoryCommerceStore();
  const product = {
    id: "prod_1",
    slug: "practical-pcos-reversal-handbook",
    title: "Practical PCOS Reversal Handbook",
    price_paise: 29900,
    currency: "INR",
    status: "published",
  };
  const rzp = {
    orders: {
      async create(params) {
        return { id: "order_rzp_prod_1", amount: params.amount, currency: params.currency };
      },
    },
  };
  const checkout = await createConsumerCheckout({
    productIdentifier: product.slug,
    customerEmail: "buyer@example.com",
    customerPhone: "9876543210",
    customerPhoneCountryCode: "+91",
    store,
    razorpayClient: rzp,
    productsOverride: [product],
  });
  assert.equal(checkout.ok, true);
  assert.equal(checkout.checkout.razorpayOrderId, "order_rzp_prod_1");
  assert.equal(checkout.checkout.amountPaise, 29900);
});

test("Server Actions audit: no custom 'use server' actions exist in landing/src", () => {
  const srcDir = path.join(landingRoot, "src");
  const files = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|jsx|ts|tsx)$/.test(entry.name)) files.push(full);
    }
  }
  walk(srcDir);
  const serverActionFiles = files.filter((f) =>
    /['"]use server['"]/.test(fs.readFileSync(f, "utf8"))
  );
  assert.deepEqual(serverActionFiles, []);
});
