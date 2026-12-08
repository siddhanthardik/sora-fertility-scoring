import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import {
  isNavGroupActive,
  isNavItemActive,
  MY_JOURNEY_CTA,
  NAV_GROUPS,
  SHOP_NAV,
} from "../src/lib/navigation.js";

describe("Navigation Architecture & Link Integrity", () => {
  it("matches the simplified top-level structure with Shop and My Journey", () => {
    assert.deepEqual(
      NAV_GROUPS.map((g) => g.label),
      ["Fertility Journey", "PCOS", "Free Tools", "Learn"]
    );
    assert.equal(SHOP_NAV.label, "Shop");
    assert.equal(SHOP_NAV.href, "/products");
    assert.equal(MY_JOURNEY_CTA.label, "My Journey");
    assert.equal(MY_JOURNEY_CTA.href, "/my-journey");
  });

  it("keeps simplified dropdowns compact without descriptions, Coming Soon badges, or duplicate /products links", () => {
    const allItems = NAV_GROUPS.flatMap((g) => g.items);
    const hrefs = [...allItems.map((i) => i.href), SHOP_NAV.href];
    assert.equal(new Set(hrefs).size, hrefs.length, "Navigation items must not duplicate destinations");

    for (const item of allItems) {
      assert.equal(item.description, undefined, `Dropdown item "${item.label}" must not have helper description`);
      assert.equal(item.badge, undefined, `Dropdown item "${item.label}" must not have Coming Soon badge`);
    }

    const fertilityGroup = NAV_GROUPS.find((g) => g.id === "fertility-journey");
    assert.deepEqual(
      fertilityGroup?.items.map((i) => i.label),
      ["Fertility Assessment", "My Fertility Journey", "Cycle Tracking"]
    );

    const pcosGroup = NAV_GROUPS.find((g) => g.id === "pcos");
    assert.deepEqual(
      pcosGroup?.items.map((i) => i.label),
      ["PCOS Assessment"]
    );

    const learnGroup = NAV_GROUPS.find((g) => g.id === "learn");
    assert.deepEqual(
      learnGroup?.items.map((i) => i.label),
      ["Articles & Education"]
    );
  });

  it("maps every navigation destination to a real Next.js App Router page", () => {
    const appDir = fs.existsSync(path.join(process.cwd(), "landing", "src", "app"))
      ? path.join(process.cwd(), "landing", "src", "app")
      : path.join(process.cwd(), "src", "app");

    const allHrefs = [
      ...NAV_GROUPS.flatMap((g) => g.items.map((i) => i.href)),
      SHOP_NAV.href,
      MY_JOURNEY_CTA.href,
    ];

    for (const rawHref of allHrefs) {
      const clean = rawHref.split("?")[0].replace(/^\//, "");
      const pagePath = clean ? path.join(appDir, clean, "page.js") : path.join(appDir, "page.js");
      assert.equal(fs.existsSync(pagePath), true, `Missing page.js for route ${rawHref}`);
    }
  });

  it("computes active-page indicators accurately including Shop on /products and product detail pages", () => {
    const toolsGroup = NAV_GROUPS.find((g) => g.id === "free-tools");
    const pcosGroup = NAV_GROUPS.find((g) => g.id === "pcos");
    const learnGroup = NAV_GROUPS.find((g) => g.id === "learn");

    assert.equal(isNavGroupActive(toolsGroup, "/tools/ovulation-calculator"), true);
    assert.equal(isNavItemActive("/tools/ovulation-calculator", "/tools/ovulation-calculator"), true);
    assert.equal(isNavGroupActive(pcosGroup, "/pcos-assessment"), true);
    assert.equal(isNavGroupActive(learnGroup, "/blog"), true);
    assert.equal(isNavItemActive(SHOP_NAV.href, "/products"), true);
    assert.equal(isNavItemActive(SHOP_NAV.href, "/products/sample-pcos-hormonal-handbook"), true);
    assert.equal(isNavGroupActive(pcosGroup, "/tools"), false);
  });
});
