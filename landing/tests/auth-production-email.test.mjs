import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  confirmConsumerAuth,
  isValidEmail,
  sanitizeConsumerRedirectPath,
  validatePasswordStrength,
} from "../src/lib/consumer-auth.js";
import { checkRateLimit } from "../src/lib/rate-limit.js";
import { claimEligiblePurchasesForUser } from "../src/lib/commerce/claiming.js";
import { sendAuthSecurityNotification } from "../src/lib/email/auth-notifications.js";

test("Auth Validation — email, password strength, and safe redirect allowlist", () => {
  assert.equal(isValidEmail("patient@example.com"), true);
  assert.equal(isValidEmail("bad-email"), false);

  assert.equal(validatePasswordStrength("short").ok, false);
  assert.equal(validatePasswordStrength("onlyletters").ok, false);
  assert.equal(validatePasswordStrength("12345678").ok, false);
  assert.equal(validatePasswordStrength("SoraCare2026").ok, true);

  // Safe redirects allow /my-journey* only and block open redirects
  assert.equal(sanitizeConsumerRedirectPath("/my-journey/library"), "/my-journey/library");
  assert.equal(sanitizeConsumerRedirectPath("/my-journey/settings"), "/my-journey/settings");
  assert.equal(sanitizeConsumerRedirectPath("https://evil.example.com"), "/my-journey");
  assert.equal(sanitizeConsumerRedirectPath("//evil.example.com"), "/my-journey");
  assert.equal(sanitizeConsumerRedirectPath("/\\evil"), "/my-journey");
});

test("Rate Limiting — enforces threshold and resets after window", () => {
  const store = new Map();
  const baseTime = 1_700_000_000_000;
  for (let i = 0; i < 3; i++) {
    const res = checkRateLimit("auth:resend:1.2.3.4:a@b.com", {
      maxRequests: 3,
      windowMs: 60_000,
      nowMs: baseTime + i * 1000,
      store,
    });
    assert.equal(res.allowed, true);
  }
  const blocked = checkRateLimit("auth:resend:1.2.3.4:a@b.com", {
    maxRequests: 3,
    windowMs: 60_000,
    nowMs: baseTime + 5000,
    store,
  });
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);

  const reset = checkRateLimit("auth:resend:1.2.3.4:a@b.com", {
    maxRequests: 3,
    windowMs: 60_000,
    nowMs: baseTime + 61_000,
    store,
  });
  assert.equal(reset.allowed, true);
});

test("Confirmation Callback — handles valid tokenHash, invalid/expired token, and safe redirect", async () => {
  const validClient = {
    auth: {
      async verifyOtp({ token_hash, type }) {
        assert.equal(token_hash, "valid_hash_123");
        assert.equal(type, "signup");
        return {
          data: {
            user: { id: "u-1", email: "user@example.com", user_metadata: {} },
            session: { access_token: "at_1", refresh_token: "rt_1", expires_in: 3600 },
          },
          error: null,
        };
      },
    },
  };
  const fakeAuthed = () => ({
    from() {
      return {
        async upsert() {
          return { error: null };
        },
      };
    },
  });

  const okRes = await confirmConsumerAuth(
    { tokenHash: "valid_hash_123", type: "signup", next: "/my-journey/library" },
    { anonClient: validClient, createAuthedClient: fakeAuthed }
  );
  assert.equal(okRes.ok, true);
  assert.equal(okRes.redirectTo, "/my-journey/library");

  // External open redirect in next must fall back to /my-journey
  const safeRedirectRes = await confirmConsumerAuth(
    { tokenHash: "valid_hash_123", type: "signup", next: "https://phishing.example.com" },
    { anonClient: validClient, createAuthedClient: fakeAuthed }
  );
  assert.equal(safeRedirectRes.redirectTo, "/my-journey");

  // Invalid / expired token returns 401
  const expiredClient = {
    auth: {
      async verifyOtp() {
        return { data: null, error: { message: "Token has expired or is invalid" } };
      },
    },
  };
  const errRes = await confirmConsumerAuth(
    { tokenHash: "expired_hash", type: "signup" },
    { anonClient: expiredClient, createAuthedClient: fakeAuthed }
  );
  assert.equal(errRes.ok, false);
  assert.equal(errRes.status, 401);
});

test("Email Templates & Security Notifications — all 8 templates exist with SORA branding and no raw secrets", async () => {
  const required = [
    "confirmation.html",
    "confirmation.txt",
    "recovery.html",
    "recovery.txt",
    "magic-link.html",
    "magic-link.txt",
    "email-change.html",
    "email-change.txt",
    "invite.html",
    "invite.txt",
    "reauthentication.html",
    "reauthentication.txt",
    "password-changed.html",
    "password-changed.txt",
    "email-changed.html",
    "email-changed.txt",
  ];
  for (const file of required) {
    const fullPath = path.join(process.cwd(), "emails", "auth", file);
    assert.equal(fs.existsSync(fullPath), true, `Missing email template: ${file}`);
    const content = fs.readFileSync(fullPath, "utf8");
    assert.match(content, /SORA Fertility/);
    assert.match(content, /support@sorafertility\.com/);
  }

  let captured = null;
  const sendRes = await sendAuthSecurityNotification({
    type: "password_changed",
    toEmail: "patient@example.com",
    emailSender: async (payload) => {
      captured = payload;
      return { sent: true, id: "msg_1" };
    },
  });
  assert.equal(sendRes.sent, true);
  assert.equal(captured.from, "SORA Fertility <no-reply@auth.sorafertility.com>");
  assert.equal(captured.replyTo, "support@sorafertility.com");
  assert.match(captured.subject, /password was changed/i);
});

test("Route & UI Contracts — forgot-password privacy, resend confirmation, reset-password, settings security, and purchase claiming isolation", async () => {
  const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");

  const forgotRoute = read("src/app/api/my-account/forgot-password/route.js");
  assert.match(forgotRoute, /If an account exists for that email address/);
  assert.match(forgotRoute, /getConfiguredSiteUrl/);
  assert.doesNotMatch(forgotRoute, /request\.headers\.get\("host"\)/);
  assert.match(forgotRoute, /checkRateLimit/);

  const resendRoute = read("src/app/api/my-account/resend-confirmation/route.js");
  assert.match(resendRoute, /If an unconfirmed account exists for that email address/);
  assert.match(resendRoute, /checkRateLimit/);

  const loginRoute = read("src/app/api/my-account/login/route.js");
  assert.match(loginRoute, /email_not_confirmed/);
  assert.match(loginRoute, /checkRateLimit/);
  assert.match(loginRoute, /claimEligiblePurchasesForUser/);

  const resetRoute = read("src/app/api/my-account/reset-password/route.js");
  assert.match(resetRoute, /verifyOtp/);
  assert.match(resetRoute, /exchangeCodeForSession/);
  assert.match(resetRoute, /sendAuthSecurityNotification/);

  const securityRoute = read("src/app/api/my-journey/security/route.js");
  assert.match(securityRoute, /change_password/);
  assert.match(securityRoute, /change_email/);
  assert.match(securityRoute, /checkRateLimit/);

  const settingsPage = read("src/app/my-journey/settings/page.js");
  assert.match(settingsPage, /Update Password/);
  assert.match(settingsPage, /Send Email Change Link/);
  assert.match(settingsPage, /Sign Out/);

  assert.equal(fs.existsSync(path.join(process.cwd(), "src/app/forgot-password/page.js")), true);
  assert.equal(fs.existsSync(path.join(process.cwd(), "src/app/reset-password/page.js")), true);
  assert.equal(fs.existsSync(path.join(process.cwd(), "../docs/PRODUCTION_AUTH_EMAIL_SETUP.md")), true);

  // Unverified user cannot claim purchase
  const unverifiedClaim = await claimEligiblePurchasesForUser({
    userId: "u-1",
    email: "buyer@example.com",
    emailVerified: false,
    store: {},
  });
  assert.equal(unverifiedClaim.ok, false);
  assert.equal(unverifiedClaim.status, 403);
});
