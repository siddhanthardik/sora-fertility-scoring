# SORA Fertility — Wave 3, Batch C: Supporting Public Pages Visual Review

**Date:** 2026-12-06  
**Project:** SORA Fertility Redesign (Stitch Project ID: `4852751252885096001`)  
**Design System:** SORA Warm Botanical Editorial (`assets/12366701825955301591`)  
**Scope:** Wave 3, Batch C — 6 Supporting Public Routes (12 Screens: 6 Desktop + 6 Mobile) + `/my-account/confirm` Callback Note  
**Status:** Design-only; `landing/src/` untouched. **10/12 PNGs exported and visually inspected; 2 Cookie Policy PNGs pending export due to Stitch MCP timeout.**

---

## 1. Routes & Screen Inventory

All 6 routes match `SORA_WAVE3_ROUTE_INVENTORY.md` and the actual source files under `landing/src/app/`:

| # | Route | Source File | Desktop PNG | Desktop Stitch ID | Mobile PNG | Mobile Stitch ID |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `/about` | `src/app/about/page.js` | `01-about-desktop.png` | `1b6b88096cf742a1a31f04447aebd035` | `02-about-mobile.png` | `30e7c40183f14de08628b86c9fad6015` |
| 2 | `/contact` | `src/app/contact/page.js` | `03-contact-desktop.png` | `1b109886675e478b96ed48e61e17dd86` | `04-contact-mobile.png` | `edb4f3a6015c4fa7a113f267716840b7` |
| 3 | `/book-appointment` | `src/app/book-appointment/page.js` | `05-book-appointment-desktop.png` | `dd3f6c4d4f7546f8b9a1d02ae2cf7b48` | `06-book-appointment-mobile.png` | `1ae02b39e4524745b448f33f47f4d8c9` |
| 4 | `/privacy-policy` | `src/app/privacy-policy/page.js` | `07-privacy-policy-desktop.png` | `fca68d4e1c4245bf84f9d1175d19f91a` | `08-privacy-policy-mobile.png` | `c41fe20f3f854422b3a6f1033cb36059` |
| 5 | `/terms-of-service` | `src/app/terms-of-service/page.js` | `09-terms-of-service-desktop.png` | `ccd91f88f1944d92b77c78c3a37b53c8` | `10-terms-of-service-mobile.png` | `7427b3d9e0c34ec5b3d84d69bd565ddb` |
| 6 | `/cookie-policy` | `src/app/cookie-policy/page.js` | *Pending export* (`cc80ade1...`) | `6e2336c189d045e48db5d18963fcec69` | *Pending export* (`a72f78b0...`) | `65285686b2aa477cb1c6d9d0f8f213d1` |

*Note on `/my-account/confirm` (`src/app/my-account/confirm/page.js`):* This is an automated Supabase email-confirmation callback handler (`verifying`, `success`, `fallback`, `error` states) that redirects to `/my-journey` or `/my-account/login`, already covered under consumer auth/account flows.

---

## 2. Visual & Functional Review by Route

### 1. `/about` (`01-about-desktop.png`, `02-about-mobile.png`)
- **Composition:** Editorial narrative layout using Warm Ivory (`#faf7f2`), generous vertical breathing room, `01 / PURPOSE` (`Our Mission` two-paragraph prose), and `02 / FOUNDATION` (`Core Principles` as three structured rows separated by `#e6ddd3` hairline dividers rather than repetitive 3-card grids), followed by the `Explore SORA's free tools` CTA (`Explore Free Tools` -> `/tools`, `Contact Support` -> `/contact`).
- **Content Fidelity:** Preserves the exact mission, non-diagnostic medical boundary statement, and three core principles (`Empathy-First Clarity`, `Evidence-Aligned Context`, `Privacy & Clear Boundaries`) without inventing team members, credentials, or statistics.
- **Mobile & Accessibility:** Clean single-column reading flow, high contrast, comfortable touch targets on stacked CTA buttons.

### 2. `/contact` (`03-contact-desktop.png`, `04-contact-mobile.png`)
- **Composition:** Asymmetric two-column split on desktop (stacked on mobile): left column displays `GET IN TOUCH`, `"Let's talk about the future of your clinic."`, and exact contact blocks (`support@sorafertility.com`, `+917838033664`, `D-89, Chhatarpur Enclave, Phase II, Chhatarpur, New Delhi - 110068`); right column houses the Pure White (`#ffffff`) editorial form card.
- **Functionality Preserved:** All 7 fields (`First Name *`, `Last Name *`, `Work Email *`, `Phone Number`, `Clinic / Company Name *`, `What can we help you with? *` select, `Message *` textarea) and `Send Message` submit CTA (`POST /api/contact`). Loading, error, and `"Message Sent!"` success states are preserved in code.
- **Content Note:** `contact/page.js` copy currently has a B2B/clinic tilt (`"Let's talk about the future of your clinic."`, `Clinic / Company Name *`) despite being linked from consumer pages like `/about`; this is an existing content gap to be aware of (not altered here).

### 3. `/book-appointment` (`05-book-appointment-desktop.png`, `06-book-appointment-mobile.png`)
- **Composition:** Centered editorial consultation request (`Priority Consultation`, `"Discuss your clinical report with a matching fertility expert."`) framed within the shared public `Navbar` and 3-column `Footer`.
- **Functionality Preserved:** All form fields from `book-appointment/page.js` (`Full Name`, `Email Address`, `Country`, `Phone Number`, `Preferred Date`, `Preferred Time`, `Anything specific you'd like to discuss?`, Terms & Conditions consent checkbox, `"Confirm Consultation Request"` button, and confidentiality note) calling `POST /api/book-appointment`. Loading, error, and `"Consultation Requested!"` states are preserved.

### 4. `/privacy-policy` (`07-privacy-policy-desktop.png`, `08-privacy-policy-mobile.png`)
- **Composition:** Long-form editorial legal reading layout with sticky left `"ON THIS PAGE"` jump-links on desktop and clean single-column flow on mobile.
- **Legal Wording & Implementation Note:** Preserves `Last Updated: June 8, 2026` and all 5 sections (`1. Information We Collect`, `2. How We Use Your Information`, `3. Data Security and Healthcare Compliance`, `4. Third-Party Advertising and Google AdSense` with Google Ads Settings / AboutAds opt-out links, `5. Contact Us` with `privacy@sorafertility.com` and `SORA Fertility Data Protection Officer, 123 Innovation Drive, London, UK E1 6AN`). In Phase 4 implementation, render the **exact verbatim legal text** from `src/app/privacy-policy/page.js` (Stitch slightly paraphrased a few bullets in the preview).

### 5. `/terms-of-service` (`09-terms-of-service-desktop.png`, `10-terms-of-service-mobile.png`)
- **Composition:** Long-form editorial legal layout with `"ON THIS PAGE"` jump-links and an editorial callout for Section `2. Medical Disclaimer` (`"We are not a healthcare provider"`).
- **Legal Wording & Implementation Note:** Preserves `Last Updated: June 8, 2026` and all 6 sections (`1. Acceptance of Terms` through `6. Contact Us` with `legal@sorafertility.com`). **Important:** Stitch hallucinated a placeholder San Francisco address (`548 Market Street, Suite 41290`) in Section 6 on `09` and `10`; Phase 4 implementation **must omit** that unverified address and render only `legal@sorafertility.com` as in `src/app/terms-of-service/page.js`.

### 6. `/cookie-policy` (Stitch IDs `6e2336c189d045e48db5d18963fcec69`, `65285686b2aa477cb1c6d9d0f8f213d1`)
- **Status:** Generated in Stitch with all 4 sections (`What are cookies?`, `Why do we use cookies?`, `Types of cookies we use`, `How can I control cookies?`), `Last Updated: June 8, 2026`, Google Ads Settings opt-out link, and `privacy@sorafertility.com`.
- **Pending Export:** `download_file` calls for both Cookie Policy screenshots timed out (`context deadline exceeded` from `stitch_stitch` MCP server), so `11-cookie-policy-desktop.png` and `12-cookie-policy-mobile.png` could not be saved or visually inspected yet.

---

## 3. Shared Public Chrome & Accessibility Observations

- **Navigation & Footer:** All 10 inspected screens use the approved public top bar (`Fertility Journey | PCOS | Free Tools | Learn | My Journey`) and 3-column footer with medical disclaimer. Note: ensure `Cookie Policy` is included in the Legal footer column during Phase 4 implementation (Stitch omitted the third link in some footer previews).
- **Contrast & Typography:** Playfair Display headings and Inter body text on `#faf7f2` / `#ffffff` meet WCAG AA contrast; legal pages use comfortable reading widths (`max-w-3xl`) and clear heading hierarchy.

---

## 4. Unresolved Issues & Content Gaps

1. **Pending PNG Export (`11`, `12`):** `stitch_stitch` MCP server timed out (`context deadline exceeded`) while downloading `11-cookie-policy-desktop.png` and `12-cookie-policy-mobile.png`. Both screens exist in Stitch (`6e2336c189d045e48db5d18963fcec69`, `65285686b2aa477cb1c6d9d0f8f213d1`) and should be downloaded/inspected once Stitch MCP connectivity stabilizes.
2. **Existing Content Gap on `/contact`:** The existing page copy is B2B/clinic-oriented (`Clinic / Company Name *`) even though consumer pages link to `/contact` for general support; flagged for product copy decision before Phase 4.
3. **Existing Legal Address Discrepancy:** `/privacy-policy` lists a London UK DPO address while `/contact` lists a New Delhi HQ address; preserved as-is without inventing or altering legal text.

**Next Step:** Awaiting user approval of Wave 3 Batch C (and confirmation on whether to retry exporting the 2 Cookie Policy PNGs or proceed) before starting Wave 3 Batch D.
