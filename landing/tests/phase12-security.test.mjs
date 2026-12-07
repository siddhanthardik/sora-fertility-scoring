import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { verifyCronAuthorization } from "../src/lib/cron-auth.js";

test("Phase 12 — Cron Authorization Hardening", async (t) => {
  await t.test("fails closed (503) when CRON_SECRET is not configured, even with legacy fallback", () => {
    const res = verifyCronAuthorization("Bearer sora_cron_secret", "");
    assert.equal(res.ok, false);
    assert.equal(res.status, 503);
  });

  await t.test("rejects missing or malformed Authorization header (401)", () => {
    assert.equal(verifyCronAuthorization(null, "real-cron-secret").status, 401);
    assert.equal(verifyCronAuthorization("", "real-cron-secret").status, 401);
    assert.equal(verifyCronAuthorization("Basic abc", "real-cron-secret").status, 401);
    assert.equal(verifyCronAuthorization("Bearer ", "real-cron-secret").status, 401);
  });

  await t.test("rejects invalid secret and legacy hardcoded sora_cron_secret (401)", () => {
    assert.equal(verifyCronAuthorization("Bearer sora_cron_secret", "real-cron-secret").status, 401);
    assert.equal(verifyCronAuthorization("Bearer wrong-secret", "real-cron-secret").status, 401);
  });

  await t.test("accepts matching configured CRON_SECRET", () => {
    const res = verifyCronAuthorization("Bearer real-cron-secret", "real-cron-secret");
    assert.equal(res.ok, true);
  });
});

test("Phase 12 — Superadmin Endpoint Auth Contracts", async (t) => {
  const routes = [
    ["src/app/api/superadmin/leads/route.js", ["GET"]],
    ["src/app/api/superadmin/analytics/route.js", ["GET"]],
    ["src/app/api/superadmin/seo/route.js", ["GET", "POST"]],
    ["src/app/api/superadmin/subscribers/route.js", ["GET"]],
  ];

  for (const [relPath, methods] of routes) {
    await t.test(`${relPath} enforces authorizeSuperadminRequest and removes legacy bypasses`, () => {
      const fullPath = path.join(process.cwd(), relPath);
      const src = fs.readFileSync(fullPath, "utf8");
      assert.match(src, /authorizeSuperadminRequest/);
      assert.doesNotMatch(src, /sora_superadmin=authenticated/);
      assert.doesNotMatch(src, /process\.env\.SUPERADMIN_PASSWORD/);
      for (const m of methods) {
        const re = new RegExp(`export\\s+async\\s+function\\s+${m}\\s*\\(`);
        assert.match(src, re);
      }
    });
  }
});
