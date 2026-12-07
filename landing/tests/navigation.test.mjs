import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import {
  isNavGroupActive,
  isNavItemActive,
  MY_JOURNEY_CTA,
  NAV_GROUPS,
} from "../src/lib/navigation.js";

describe("Navigation Architecture & Link Integrity", () => {
  it("matches the approved top-level structure without Fertility Planning or Membership", () => {
    assert.deepEqual(
      NAV_GROUPS.map((g) => g.label),
      ["Fertility Journey", "PCOS", "Free Tools", "Learn"]
    );
    assert.equal(MY_JOURNEY_CTA.label, "My Journey");
    assert.equal(MY_JOURNEY_CTA.href, "/my-journey");
  });

  it("contains zero duplicate dropdown destinations and marks Digital Guides as Coming Soon", () => {
    const allItems = NAV_GROUPS.flatMap((g) => g.items);
    const hrefs = allItems.map((i) => i.href);
    assert.equal(new Set(hrefs).size, hrefs.length, "Dropdown items must not duplicate destinations");

    const learnGroup = NAV_GROUPS.find((g) => g.id === "learn");
    const guides = learnGroup?.items.find((i) => i.href === "/products");
    assert.equal(guides?.badge, "Coming Soon");
  });

  it("maps every navigation destination to a real Next.js App Router page", () => {
    const appDir = fs.existsSync(path.join(process.cwd(), "landing", "src", "app"))
      ? path.join(process.cwd(), "landing", "src", "app")
      : path.join(process.cwd(), "src", "app");

    const allHrefs = [
      ...NAV_GROUPS.flatMap((g) => g.items.map((i) => i.href)),
      MY_JOURNEY_CTA.href,
    ];

    for (const rawHref of allHrefs) {
      const clean = rawHref.split("?")[0].replace(/^\//, "");
      const pagePath = clean ? path.join(appDir, clean, "page.js") : path.join(appDir, "page.js");
      assert.equal(fs.existsSync(pagePath), true, `Missing page.js for route ${rawHref}`);
    }
  });

  it("computes active-page indicators accurately for groups and items", () => {
    const toolsGroup = NAV_GROUPS.find((g) => g.id === "free-tools");
    const pcosGroup = NAV_GROUPS.find((g) => g.id === "pcos");
    const learnGroup = NAV_GROUPS.find((g) => g.id === "learn");

    assert.equal(isNavGroupActive(toolsGroup, "/tools/ovulation-calculator"), true);
    assert.equal(isNavItemActive("/tools/ovulation-calculator", "/tools/ovulation-calculator"), true);
    assert.equal(isNavGroupActive(pcosGroup, "/pcos-assessment/sample"), true);
    assert.equal(isNavGroupActive(learnGroup, "/products"), true);
    assert.equal(isNavGroupActive(pcosGroup, "/tools"), false);
  });
});
