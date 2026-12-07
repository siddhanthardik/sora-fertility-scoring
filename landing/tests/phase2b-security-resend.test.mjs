import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_RESEND_FROM,
  isValidEmailAddress,
  sendTransactionalEmail,
  validateResendConfig,
} from "../src/lib/email/resend.js";
import { buildSecurityHeaders } from "../next.config.mjs";
import { verifyCronAuthorization } from "../src/lib/cron-auth.js";

describe("Phase 2B — Resend Email Service, Clinic Auth, Cron & Security Headers", () => {
  it("validates Resend configuration and rejects missing or placeholder API keys", () => {
    assert.equal(validateResendConfig({}).configured, false);
    assert.equal(validateResendConfig({ RESEND_API_KEY: "re_placeholder_123" }).configured, false);
    assert.equal(
      validateResendConfig({ RESEND_API_KEY: "re_test_valid_123", RESEND_FROM_EMAIL: "not-an-email" }).configured,
      false
    );

    const valid = validateResendConfig({ RESEND_API_KEY: "re_live_example_abc123" });
    assert.equal(valid.configured, true);
    assert.equal(valid.fromEmail, DEFAULT_RESEND_FROM);
  });

  it("validates recipient email formats safely", () => {
    assert.equal(isValidEmailAddress("patient@example.com"), true);
    assert.equal(isValidEmailAddress("SORA Fertility <hello@sorafertility.com>"), true);
    assert.equal(isValidEmailAddress("bad-email"), false);
    assert.equal(isValidEmailAddress(""), false);
  });

  it("never reports success when RESEND_API_KEY is missing, recipient is invalid, or Resend fails", async () => {
    const missing = await sendTransactionalEmail({
      to: "user@example.com",
      subject: "Test",
      html: "<p>Test</p>",
      env: {},
    });
    assert.equal(missing.sent, false);
    assert.equal(missing.reason, "resend_not_configured");

    const invalidRecipient = await sendTransactionalEmail({
      to: "not-an-email",
      subject: "Test",
      html: "<p>Test</p>",
      env: { RESEND_API_KEY: "re_example_123" },
      resendClient: { emails: { send: async () => ({ data: { id: "msg_1" }, error: null }) } },
    });
    assert.equal(invalidRecipient.sent, false);
    assert.equal(invalidRecipient.reason, "invalid_recipient");

    const apiError = await sendTransactionalEmail({
      to: "user@example.com",
      subject: "Test",
      html: "<p>Test</p>",
      env: { RESEND_API_KEY: "re_example_123" },
      resendClient: {
        emails: {
          send: async () => ({ data: null, error: { name: "validation_error", message: "Domain not verified" } }),
        },
      },
    });
    assert.equal(apiError.sent, false);
    assert.equal(apiError.reason, "resend_api_error");

    const exception = await sendTransactionalEmail({
      to: "user@example.com",
      subject: "Test",
      html: "<p>Test</p>",
      env: { RESEND_API_KEY: "re_example_123" },
      resendClient: {
        emails: {
          send: async () => {
            throw new Error("Network timeout");
          },
        },
      },
    });
    assert.equal(exception.sent, false);
    assert.equal(exception.reason, "resend_exception");
  });

  it("returns messageId and forwards idempotencyKey on successful Resend delivery", async () => {
    let capturedOptions = null;
    const ok = await sendTransactionalEmail({
      to: "user@example.com",
      subject: "Order Confirmed",
      html: "<p>Ready</p>",
      idempotencyKey: "commerce-order-ORD123",
      env: { RESEND_API_KEY: "re_example_123" },
      resendClient: {
        emails: {
          send: async (_payload, opts) => {
            capturedOptions = opts;
            return { data: { id: "email_abc123" }, error: null };
          },
        },
      },
    });

    assert.equal(ok.sent, true);
    assert.equal(ok.messageId, "email_abc123");
    assert.deepEqual(capturedOptions, { idempotencyKey: "commerce-order-ORD123" });
  });

  it("enforces clinic authentication, tenant isolation, and proxy protection", () => {
    const proxySrc = fs.readFileSync(path.join(process.cwd(), "src/proxy.js"), "utf8");
    assert.match(proxySrc, /verifyClinicSessionToken/);
    assert.match(proxySrc, /\/clinic\/:path\*/);
    assert.match(proxySrc, /\/my-journey\/:path\*/);

    for (const apiFile of [
      "src/app/api/clinic/leads/route.js",
      "src/app/api/clinic/settings/route.js",
      "src/app/api/clinic/widget/route.js",
    ]) {
      const src = fs.readFileSync(path.join(process.cwd(), apiFile), "utf8");
      assert.match(src, /getVerifiedClinicId\(cookieStore\)/);
      assert.match(src, /status:\s*401/);
      assert.match(src, /clinic_id/);
    }
  });

  it("fails closed on cron authorization when CRON_SECRET is missing or invalid", () => {
    assert.equal(verifyCronAuthorization("Bearer anything", "").status, 503);
    assert.equal(verifyCronAuthorization("", "super_secret_cron_value").status, 401);
    assert.equal(verifyCronAuthorization("Bearer wrong", "super_secret_cron_value").status, 401);
    assert.equal(verifyCronAuthorization("Bearer super_secret_cron_value", "super_secret_cron_value").ok, true);
  });

  it("configures security headers cleanly with report-only CSP and widget framing rules", () => {
    const standardHeaders = buildSecurityHeaders({ includeHsts: false, allowWidgetFraming: false });
    const headerMap = Object.fromEntries(standardHeaders.map((h) => [h.key, h.value]));

    assert.equal(headerMap["X-Content-Type-Options"], "nosniff");
    assert.equal(headerMap["Referrer-Policy"], "strict-origin-when-cross-origin");
    assert.equal(headerMap["X-Frame-Options"], "SAMEORIGIN");
    assert.match(headerMap["Content-Security-Policy-Report-Only"], /frame-ancestors 'self'/);
    assert.equal(headerMap["Strict-Transport-Security"], undefined);

    const widgetHeaders = buildSecurityHeaders({ includeHsts: true, allowWidgetFraming: true });
    const widgetMap = Object.fromEntries(widgetHeaders.map((h) => [h.key, h.value]));
    assert.equal(widgetMap["X-Frame-Options"], undefined);
    assert.equal(widgetMap["Strict-Transport-Security"], "max-age=31536000; includeSubDomains");
  });

  it("sets noindex, nofollow metadata on private application layouts", () => {
    for (const rel of [
      "src/app/clinic/layout.js",
      "src/app/superadmin/layout.js",
      "src/app/order/layout.js",
      "src/app/my-account/layout.js",
      "src/app/my-journey/layout.js",
      "src/app/checkout/page.js",
    ]) {
      const src = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
      assert.match(src, /index:\s*false/);
      assert.match(src, /follow:\s*false/);
    }
  });
});
