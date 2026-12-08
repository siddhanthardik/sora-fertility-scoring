import { describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { verifySuperadminCookieToken } from "../src/lib/superadmin-session-token.js";
import {
  buildSuperadminBreadcrumbs,
  isSuperadminNavActive,
  SUPERADMIN_NAV_GROUPS,
} from "../src/lib/superadmin-nav.js";

function readRepoFile(relPath) {
  const candidates = [
    path.join(process.cwd(), relPath),
    path.join(process.cwd(), "landing", relPath),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return fs.readFileSync(p, "utf8");
  }
  throw new Error(`File not found: ${relPath}`);
}

describe("Superadmin Architecture Consolidation", () => {
  it("verifies Edge-compatible HMAC superadmin session tokens and rejects expired/tampered ones", async () => {
    const secret = "test-superadmin-secret-123";
    const nowSec = 1700000000;
    const payload = `superadmin.${nowSec + 3600}`;
    const sig = crypto.createHmac("sha256", secret).update(payload).digest("hex");
    const validToken = `${payload}.${sig}`;

    assert.equal(await verifySuperadminCookieToken(validToken, { secret, nowSec }), true);
    assert.equal(await verifySuperadminCookieToken(validToken, { secret, nowSec: nowSec + 4000 }), false);
    assert.equal(await verifySuperadminCookieToken(`${payload}.0000`, { secret, nowSec }), false);
    assert.equal(await verifySuperadminCookieToken(validToken, { secret: "wrong-secret", nowSec }), false);
  });

  it("enforces server-side proxy protection for /superadmin/* while allowing /superadmin/login", () => {
    const proxySrc = readRepoFile("src/proxy.js");
    assert.match(proxySrc, /\/superadmin\/:path\*/);
    assert.match(proxySrc, /verifySuperadminCookieToken/);
    assert.match(proxySrc, /\/superadmin\/login/);
  });

  it("implements the complete unified 7-group navigation hierarchy with real pages and no duplicates", () => {
    assert.deepEqual(
      SUPERADMIN_NAV_GROUPS.map((g) => g.label),
      [
        "OVERVIEW",
        "CLINIC NETWORK",
        "DIGITAL COMMERCE",
        "CONSUMERS",
        "CONTENT & SEO",
        "ANALYTICS",
        "SYSTEM",
      ]
    );

    const items = SUPERADMIN_NAV_GROUPS.flatMap((g) => g.items);
    const hrefs = items.map((i) => i.href);
    assert.equal(new Set(hrefs).size, hrefs.length, "Duplicate navigation href detected");

    // Distinct business domains remain separate
    assert.ok(hrefs.includes("/superadmin/clinic-plans"));
    assert.ok(hrefs.includes("/superadmin/memberships"));
    assert.ok(hrefs.includes("/superadmin/subscribers"));
    assert.ok(hrefs.includes("/superadmin/customers"));
    assert.ok(hrefs.includes("/superadmin/leads"));

    const appDir = fs.existsSync(path.join(process.cwd(), "landing", "src", "app"))
      ? path.join(process.cwd(), "landing", "src", "app")
      : path.join(process.cwd(), "src", "app");

    for (const href of hrefs) {
      const rel = href.replace(/^\//, "");
      const pagePath = path.join(appDir, rel, "page.js");
      assert.equal(fs.existsSync(pagePath), true, `Missing page.js for ${href}`);
    }

    assert.equal(isSuperadminNavActive("/superadmin", "/superadmin"), true);
    assert.equal(isSuperadminNavActive("/superadmin", "/superadmin/products"), false);
    assert.equal(isSuperadminNavActive("/superadmin/products", "/superadmin/products/new"), true);

    const crumbs = buildSuperadminBreadcrumbs("/superadmin/products/new", "Create Digital Product");
    assert.equal(crumbs.length, 3);
    assert.equal(crumbs[1].label, "Digital Products");
  });

  it("hardens legacy superadmin APIs with authorizeSuperadminRequest and checkOrigin", () => {
    for (const rel of [
      "src/app/api/superadmin/blogs/route.js",
      "src/app/api/superadmin/upload/route.js",
      "src/app/api/superadmin/plan-limits/route.js",
    ]) {
      const src = readRepoFile(rel);
      assert.match(src, /authorizeSuperadminRequest\(request,\s*\{\s*checkOrigin:\s*true\s*\}\)/);
      assert.equal(src.includes("NEXT_PUBLIC_SUPABASE_ANON_KEY"), false);
    }
  });

  it("gates SuperadminShell children behind authenticated state without duplicate inline login forms", () => {
    const shellSrc = readRepoFile("src/components/SuperadminShell.js");
    assert.match(shellSrc, /if \(!authenticated\)/);
    assert.match(shellSrc, /UnauthorizedState/);
    assert.equal(shellSrc.includes('type="password"'), false);

    const membershipsSrc = readRepoFile("src/app/superadmin/memberships/page.js");
    assert.match(membershipsSrc, /SuperadminShell/);
    assert.equal(membershipsSrc.includes('type="password"'), false);

    const seoSrc = readRepoFile("src/app/superadmin/seo/page.js");
    assert.match(seoSrc, /SuperadminShell/);
    assert.equal(seoSrc.includes("Back to Superadmin"), false);
  });
});
