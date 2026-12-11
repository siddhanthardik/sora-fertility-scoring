import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  resolveCanonicalShareUrl,
  buildSocialShareLinks,
} from "../src/lib/social-share.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const landingRoot = path.resolve(__dirname, "..");

test("resolveCanonicalShareUrl normalizes non-www apex host and strips tracking params", () => {
  assert.equal(
    resolveCanonicalShareUrl("https://sorafertility.com/blog/fertile-window?fbclid=IwAR123&utm_source=fb#top"),
    "https://www.sorafertility.com/blog/fertile-window"
  );
  assert.equal(
    resolveCanonicalShareUrl(
      "https://sorafertility.com/blog/fertile-window?utm_medium=social",
      "https://www.sorafertility.com/blog/fertile-window"
    ),
    "https://www.sorafertility.com/blog/fertile-window"
  );
  assert.equal(resolveCanonicalShareUrl("https://www.sorafertility.com/"), "https://www.sorafertility.com");
  assert.equal(resolveCanonicalShareUrl(""), "");
});

test("buildSocialShareLinks produces modern encoded Facebook, X, LinkedIn share-offsite, and WhatsApp URLs", () => {
  const links = buildSocialShareLinks({
    url: "https://sorafertility.com/blog/fertile-window?fbclid=abc",
    title: "Understanding Your Fertile Window",
  });

  assert.equal(links.shareUrl, "https://www.sorafertility.com/blog/fertile-window");
  assert.equal(
    links.facebook,
    "https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fwww.sorafertility.com%2Fblog%2Ffertile-window"
  );
  assert.equal(
    links.linkedin,
    "https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fwww.sorafertility.com%2Fblog%2Ffertile-window"
  );
  assert.match(links.twitter, /^https:\/\/twitter\.com\/intent\/tweet\?url=/);
  assert.match(links.whatsapp, /^https:\/\/wa\.me\/\?text=/);
});

test("blog/[slug]/page.js exports ISR revalidate, full OpenGraph + Twitter metadata via buildMetadata, and canonical SocialShare prop", () => {
  const src = fs.readFileSync(path.join(landingRoot, "src/app/blog/[slug]/page.js"), "utf8");
  assert.match(src, /export const revalidate = 300;/);
  assert.match(src, /buildMetadata\(/);
  assert.match(src, /twitter:\s*\{[\s\S]*summary_large_image[\s\S]*ogTitle/);
  assert.match(src, /canonicalUrl=\{`https:\/\/www\.sorafertility\.com\/blog\/\$\{blog\.slug\}`\}/);
});

test("root layout defines default OG and Twitter images via global SEO settings, and next.config.mjs redirects apex to www", () => {
  const layoutSrc = fs.readFileSync(path.join(landingRoot, "src/app/layout.js"), "utf8");
  assert.match(layoutSrc, /defaultOgImage\s*=\s*globalSeo\.default_og_image\s*\|\|\s*"\/sora-logo\.png"/);
  assert.match(layoutSrc, /openGraph:\s*\{[\s\S]*images:\s*\[[\s\S]*url:\s*defaultOgImage/);
  assert.match(layoutSrc, /twitter:\s*\{[\s\S]*images:\s*\[defaultOgImage\]/);

  const nextConfigSrc = fs.readFileSync(path.join(landingRoot, "next.config.mjs"), "utf8");
  assert.match(nextConfigSrc, /async redirects\(\)/);
  assert.match(nextConfigSrc, /value:\s*"sorafertility\.com"/);
  assert.match(nextConfigSrc, /destination:\s*"https:\/\/www\.sorafertility\.com\/:path\*"/);
  assert.match(nextConfigSrc, /permanent:\s*true/);
});
