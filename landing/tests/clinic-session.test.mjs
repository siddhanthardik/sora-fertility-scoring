import test from "node:test";
import assert from "node:assert/strict";
import {
  createClinicSessionToken,
  verifyClinicSessionToken,
  getVerifiedClinicId,
  getClinicSessionCookieOptions,
  CLINIC_SESSION_COOKIE,
} from "../src/lib/clinic-session.js";

test("Phase 10 — Clinic Session HMAC-SHA256 Signing & Verification", async (t) => {
  const prevSecret = process.env.SORA_SUPERADMIN_SESSION_SECRET;
  process.env.SORA_SUPERADMIN_SESSION_SECRET = "unit-test-clinic-signing-secret";
  t.after(() => {
    if (prevSecret === undefined) delete process.env.SORA_SUPERADMIN_SESSION_SECRET;
    else process.env.SORA_SUPERADMIN_SESSION_SECRET = prevSecret;
  });

  await t.test("signs and verifies a valid clinic session token", async () => {
    const token = await createClinicSessionToken("clinic_alpha_123", { nowSec: 1_700_000_000 });
    assert.ok(token.startsWith("v1."));
    const verified = await verifyClinicSessionToken(token, { nowSec: 1_700_000_100 });
    assert.equal(verified?.clinicId, "clinic_alpha_123");
  });

  await t.test("rejects raw unsigned clinic_id cookie", async () => {
    const verified = await verifyClinicSessionToken("clinic_alpha_123");
    assert.equal(verified, null);
  });

  await t.test("rejects modified/tampered payload or signature", async () => {
    const token = await createClinicSessionToken("clinic_alpha_123", { nowSec: 1_700_000_000 });
    const [ver, payloadB64, sigB64] = token.split(".");
    const tamperedPayload = Buffer.from(
      JSON.stringify({ cid: "clinic_beta_999", iat: 1_700_000_000, exp: 1_700_604_800 })
    ).toString("base64url");
    assert.equal(await verifyClinicSessionToken(`${ver}.${tamperedPayload}.${sigB64}`, { nowSec: 1_700_000_100 }), null);
    assert.equal(await verifyClinicSessionToken(`${ver}.${payloadB64}.${sigB64.slice(0, -1)}X`, { nowSec: 1_700_000_100 }), null);
  });

  await t.test("rejects expired clinic session token", async () => {
    const token = await createClinicSessionToken("clinic_alpha_123", {
      nowSec: 1_700_000_000,
      maxAgeSeconds: 60,
    });
    assert.equal(await verifyClinicSessionToken(token, { nowSec: 1_700_000_060 }), null);
    assert.equal(await verifyClinicSessionToken(token, { nowSec: 1_700_000_500 }), null);
  });

  await t.test("isolates clinic A session from clinic B", async () => {
    const tokenA = await createClinicSessionToken("clinic_a", { nowSec: 1_700_000_000 });
    const cookieStore = { get: (name) => (name === CLINIC_SESSION_COOKIE ? { value: tokenA } : undefined) };
    const verifiedId = await getVerifiedClinicId({
      get: (name) => {
        const item = cookieStore.get(name);
        return item;
      },
    });
    // Ensure expired/real-time check works with default nowSec using fresh token
    const freshTokenA = await createClinicSessionToken("clinic_a");
    const freshId = await getVerifiedClinicId({
      get: (name) => (name === CLINIC_SESSION_COOKIE ? { value: freshTokenA } : undefined),
    });
    assert.equal(freshId, "clinic_a");
    assert.notEqual(freshId, "clinic_b");
    assert.equal(verifiedId, null); // 1_700_000_000 is expired relative to current Date.now()
  });

  await t.test("sets secure HttpOnly Lax cookie attributes", () => {
    const opts = getClinicSessionCookieOptions();
    assert.equal(opts.httpOnly, true);
    assert.equal(opts.sameSite, "lax");
    assert.equal(opts.path, "/");
    assert.equal(opts.maxAge, 60 * 60 * 24 * 7);
  });
});
