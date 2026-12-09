# SORA Fertility — Individual Page-by-Page Implementation Log

**Branch:** `restructure/sora-consumer-platform`  
**Design System:** SORA Warm Botanical Editorial (Stitch Project `4852751252885096001`, Asset `12366701825955301591`)

---

## Group A — Consumer Public Pages

### Page 1 — `/` (Homepage) — COMPLETE
- **Route:** `/` (`src/app/page.js`, `src/app/ClientHome.js`, `src/app/page.module.css`)
- **Stitch Desktop Reference:** `4eec8ff80e73476e8e4d3cc5d19d4f2e` (`landing/design-review/wave-1/01-homepage-desktop.png`)
- **Stitch Mobile Reference:** `2722a5f6a83b4e61a5a918737f9354c0` (`landing/design-review/wave-1/02-homepage-mobile.png`)
- **Files Changed:** `landing/src/app/ClientHome.js`, `landing/src/app/page.module.css`
- **Layout Changes:**
  - Editorial 2-column Hero (`Reproductive Health Companion` eyebrow, `font-weight: 500` serif H1, primary CTA + text link, framed portrait; mobile flush framing).
  - `What SORA Offers` (`01`–`04`): 4 alternating image/text editorial rows on desktop; text-only numbered list on mobile with fixed inline `01`–`04` alignment.
  - `Free Tools Directory`: 2-column hairline-divided list of all 7 tools with compact gray-tinted pills (`4 min`, `Screening`, `Instant`, `Fertile Window`, `Pregnancy`, `Preservation`, `Baseline`).
  - `Private Workspace`: 2×2 interactive module tiles (`Cycle Records` highlighted active), `Create Free Account` CTA, and `Cycle Records` preview card with 3-column stats preserved on mobile.
  - `From the Learning Hub`: 3-column grid with 3-line excerpt clamping flowing directly into `Footer` (removed non-Stitch membership/disclaimer blocks).
- **Desktop Verification (`1280×800`):** HTTP 200, 0 console errors, 0 horizontal overflow, 10/10 images loaded. Matches Stitch desktop architecture.
- **Mobile Verification (`390×844`):** HTTP 200, 0 console errors, 0 horizontal overflow, 6/6 visible images loaded.
- **Functionality Verification:** `npx eslint src/app/ClientHome.js` passed, `tests/navigation.test.mjs` 4/4 passed, `npm run build` 104/104 static pages succeeded; all links and `getFeaturedPosts()` data verified.
- **Outstanding Differences:** Shared `Navbar`/`Footer` chrome differences (mobile header `My Journey` pill, footer link density, `Medical Disclaimer:SORA's` typo); Supabase blog cover images retain text overlays; `Ovulation Calculator` pill wraps to 2 lines at `390px`.

---
### Page 2 — `/about` — COMPLETE
- **Route:** `/about` (`src/app/about/page.js`, `src/app/about/page.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-3/batch-c-supporting-pages/01-about-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-3/batch-c-supporting-pages/02-about-mobile.png`
- **Files Changed:** `landing/src/app/about/page.js`, `landing/src/app/about/page.module.css`
- **Layout Changes:**
  - Replaced centered hero + 3-card grid with editorial left-aligned header (`• About Our Companion` sage pill, `font-weight: 500` serif H1, hairline divider).
  - Implemented `01 / Purpose — Our Mission` 2-column split (`270px 1fr`).
  - Implemented `02 / Foundation — Core Principles` hairline-divided editorial list with Sprout/BookOpen/Lock icons and widened `270px` label column so principle titles stay single-line on desktop.
  - Implemented centered white rounded CTA card (`Explore SORA's free tools`) with side-by-side desktop / stacked mobile buttons.
- **Desktop Verification (`1280×800`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow. Matches Stitch desktop layout.
- **Mobile Verification (`390×844`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow. Clean single-column vertical stacking.
- **Functionality Verification:** Static page renders cleanly; links to `/tools` and `/contact` preserved.
- **Outstanding Differences:** Shared `Navbar`/`Footer` chrome differences; mobile uses unified desktop copy/eyebrows rather than separate mobile Stitch draft copy.

---
### Page 3 — `/contact` — COMPLETE
- **Route:** `/contact` (`src/app/contact/page.js`, `src/app/contact/page.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-3/batch-c-supporting-pages/03-contact-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-3/batch-c-supporting-pages/04-contact-mobile.png`
- **Files Changed:** `landing/src/app/contact/page.js`, `landing/src/app/contact/page.module.css`
- **Layout Changes:**
  - Updated display heading `font-weight: 500`, removed square background fill on `.infoIcon` so outline rose icons sit cleanly in the divider-separated contact list.
  - Styled required asterisks (`*`) in rose, updated form placeholders (`e.g. Ananya`, `e.g. Sharma`, `ananya@clinic.com`, `+91 98765 43210`), changed submit button to `Send Message` + `ArrowRight` (auto-width on desktop, full-width on mobile), and added `!important` `appearance: none` on `.select` to eliminate double dropdown arrow.
- **Desktop Verification (`1280×800`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow. Matches Stitch two-column contact layout.
- **Mobile Verification (`390×844`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow. Clean single-column stack.
- **Functionality Verification:** `POST /api/contact` submission handler, validation, loading, error, and success states preserved.
- **Outstanding Differences:** Shared `Navbar`/`Footer` chrome differences.

---
### Page 4 — `/book-appointment` — COMPLETE
- **Route:** `/book-appointment` (`src/app/book-appointment/page.js`, `src/app/book-appointment/book.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-3/batch-c-supporting-pages/05-book-appointment-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-3/batch-c-supporting-pages/06-book-appointment-mobile.png`
- **Files Changed:** `landing/src/app/book-appointment/page.js`, `landing/src/app/book-appointment/book.module.css`
- **Layout Changes:**
  - Refined `Priority Consultation` display heading to `font-weight: 500`, removed redundant left-side input icons to match Stitch clean inputs, updated placeholders (`Elena Rostova`, `elena@example.com`, `+1 (555) 234-5678`, `Select time window`), linked `Terms & Conditions` to `/terms-of-service`, added `Lock` icon to `.securityNote`, and removed duplicate `<ChevronDown>` overlay on selects.
- **Desktop Verification (`1280×800`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow. Matches Stitch centered card layout.
- **Mobile Verification (`390×844`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow. Clean single-column responsive card.
- **Functionality Verification:** `POST /api/book-appointment`, query param prefill, country dial-code state, validation, and success state preserved.
- **Outstanding Differences:** Shared `Navbar`/`Footer` chrome differences; pre-selected `United States (+1)` default retained for dial-code UX; native `date` input uses OS locale format.

---
### Page 5 — `/privacy-policy` — COMPLETE
- **Route:** `/privacy-policy` (`src/app/privacy-policy/page.js`, `src/app/components/LegalPage.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-3/batch-c-supporting-pages/07-privacy-policy-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-3/batch-c-supporting-pages/08-privacy-policy-mobile.png`
- **Files Changed:** `landing/src/app/privacy-policy/page.js`, `landing/src/app/components/LegalPage.module.css`
- **Layout Changes:** Removed giant outer white card wrapper so prose sits on `#faf7f2` ivory with sticky `ON THIS PAGE` TOC card, `Legal & Privacy` rose pill badge, `font-weight: 500` serif headings, `disc` list bullets, external opt-out pill buttons (`Google Ads Settings`, `Network Advertising Initiative Opt-Out`), and structured Section 5 contact card.
- **Desktop Verification (`1280×800`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow. Matches Stitch desktop layout.
- **Mobile Verification (`390×844`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow. Clean single-column editorial flow.
- **Functionality Verification:** Anchor links, external opt-out links, and `mailto:privacy@sorafertility.com` verified.
- **Outstanding Differences:** Shared `Navbar`/`Footer` chrome differences; mobile keeps unified editorial flow rather than wrapping every section in cards; TOC has no static active highlight on initial load.

---

### Page 6 — `/terms-of-service` — COMPLETE
- **Route:** `/terms-of-service` (`src/app/terms-of-service/page.js`, `src/app/components/LegalPage.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-3/batch-c-supporting-pages/09-terms-of-service-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-3/batch-c-supporting-pages/10-terms-of-service-mobile.png`
- **Files Changed:** `landing/src/app/terms-of-service/page.js`, `landing/src/app/components/LegalPage.module.css`
- **Layout Changes:** Applied editorial legal layout with `Legal & Terms` pill badge, `We are not a healthcare provider` white callout card with rose left accent border and `Stethoscope` icon, `disc` list bullets, and Section 6 contact card with `Email Legal Team` pill button.
- **Desktop Verification (`1280×800`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow.
- **Mobile Verification (`390×844`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow.
- **Functionality Verification:** Anchor links and `mailto:legal@sorafertility.com` verified.
- **Outstanding Differences:** Shared `Navbar`/`Footer` chrome differences; `ON THIS PAGE` uses consistent white card style across all 3 legal pages.

---

### Page 7 — `/cookie-policy` — COMPLETE
- **Route:** `/cookie-policy` (`src/app/cookie-policy/page.js`, `src/app/components/LegalPage.module.css`)
- **Stitch Desktop/Mobile Pattern:** Follows `07-privacy-policy-desktop.png` / `09-terms-of-service-desktop.png` editorial legal pattern
- **Files Changed:** `landing/src/app/cookie-policy/page.js`, `landing/src/app/components/LegalPage.module.css`
- **Layout Changes:** Added `Legal & Cookies` pill badge with `Cookie` icon, sticky `ON THIS PAGE` TOC, numbered headings `1.`–`5.`, `disc` list bullets, `Google Ads Settings` external button, and Section 5 contact card with `Email Privacy Team` action button.
- **Desktop Verification (`1280×800`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow.
- **Mobile Verification (`390×844`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow.
- **Functionality Verification:** Anchor links, external Google Ads link, and `mailto:privacy@sorafertility.com` verified.
- **Outstanding Differences:** Shared `Navbar`/`Footer` chrome differences.

---

## Group B — Consumer Authentication & My Journey

### Page 8 — `/my-account/login` — COMPLETE
- **Route:** `/my-account/login` (`src/app/my-account/login/page.js`, `src/app/my-account/account.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-2/batch-a-auth/01-login-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-2/batch-a-auth/02-login-mobile.png`
- **Files Changed:** `landing/src/app/my-account/login/page.js`, `landing/src/app/my-account/account.module.css`
- **Layout Changes:** Moved `.privacyNote` below `.card` inside `.authWrap`, set `.title` to `font-weight: 500`, and tightened `.footerLinks` top divider border.
- **Desktop Verification (`1280×800`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow. Matches Stitch card, typography, inputs, and privacy note placement.
- **Mobile Verification (`390×844`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow.
- **Functionality Verification:** `POST /api/my-account/login`, `?next=` redirect, `?confirmed=1` banner, password visibility toggle, and links to `/my-account/forgot-password` & `/my-account/register` preserved.
- **Outstanding Differences:** Shared `Navbar`/`Footer` chrome differences; both card footer links use rose accent.

---
### Page 9 — `/my-account/register` — COMPLETE
- **Route:** `/my-account/register` (`src/app/my-account/register/page.js`, `src/app/my-account/account.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-2/batch-a-auth/03-register-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-2/batch-a-auth/04-register-mobile.png`
- **Files Changed:** `landing/src/app/my-account/register/page.js`, `landing/src/app/my-account/account.module.css`
- **Layout Changes:** Styled `(optional)` muted label tag, moved password requirement hint below input (`Minimum 8 characters, including a letter and a number`), and centered `"Already have an account? Sign in"` card footer link.
- **Desktop Verification (`1280×800`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow. Matches Stitch card, inputs, and consent block.
- **Mobile Verification (`390×844`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow.
- **Functionality Verification:** `POST /api/my-account/register`, password visibility toggle, consent checkbox, email-confirmation banner, and `/my-journey` redirect preserved.
- **Outstanding Differences:** Shared `Navbar`/`Footer` chrome differences; desktop `Create Your SORA Account` fits on 1 line with `font-weight: 500`.

---
### Page 10 — `/my-account/forgot-password` — COMPLETE
- **Route:** `/my-account/forgot-password` (`src/app/my-account/forgot-password/page.js`, `src/app/my-account/account.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-2/batch-a-auth/05-forgot-password-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-2/batch-a-auth/06-forgot-password-mobile.png`
- **Files Changed:** `landing/src/app/my-account/forgot-password/page.js`, `landing/src/app/my-account/account.module.css`
- **Layout Changes:** Styled `ACCOUNT RECOVERY` badge in rose, centered `← Back to Sign In` link with `ArrowLeft` icon.
- **Desktop Verification (`1280×800`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow.
- **Mobile Verification (`390×844`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow.
- **Functionality Verification:** `POST /api/my-account/forgot-password`, error/success banners, and `/my-account/login` link preserved.
- **Outstanding Differences:** Shared `Navbar`/`Footer` chrome differences.

---

### Page 11 — `/my-account/reset-password` — COMPLETE
- **Route:** `/my-account/reset-password` (`src/app/my-account/reset-password/page.js`, `src/app/my-account/account.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-2/batch-a-auth/07-reset-password-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-2/batch-a-auth/08-reset-password-mobile.png`
- **Files Changed:** `landing/src/app/my-account/reset-password/page.js`, `landing/src/app/my-account/account.module.css`
- **Layout Changes:** Added `Eye`/`EyeOff` password visibility toggles and placeholders (`Enter new password`, `Re-enter new password`) on both password fields, rose `ACCOUNT RECOVERY` badge, and centered `Go to Sign In` link.
- **Desktop Verification (`1280×800`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow.
- **Mobile Verification (`390×844`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow.
- **Functionality Verification:** `POST /api/my-account/reset-password` with code/hash token handling and mismatch validation preserved.
- **Outstanding Differences:** Shared `Navbar`/`Footer` chrome differences; retains subtle divider above `Go to Sign In`.

---

### Page 12 — `/my-account/confirm` — COMPLETE
- **Route:** `/my-account/confirm` (`src/app/my-account/confirm/page.js`, `src/app/my-account/account.module.css`)
- **Stitch Pattern:** Matches `batch-a-auth` centered confirmation card
- **Files Changed:** `landing/src/app/my-account/account.module.css`
- **Layout Changes:** Added `display: inline-flex; align-items: center; justify-content: center; text-decoration: none;` to `.submitBtn` so `<Link className={styles.submitBtn}>` (`Continue to Sign In`) vertically centers text cleanly.
- **Desktop Verification (`1280×800`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow.
- **Mobile Verification (`390×844`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow.
- **Functionality Verification:** `POST /api/my-account/confirm` token exchange and fallback state preserved.
- **Outstanding Differences:** Shared `Navbar`/`Footer` chrome differences.

---
### Page 13 — `/my-journey` (Overview) — COMPLETE (Auth-Gated)
- **Route:** `/my-journey` (`src/app/my-journey/page.js`, `src/app/my-journey/journey.module.css`, `src/app/my-journey/JourneyShell.js`)
- **Stitch Desktop Reference:** `landing/design-review/wave-1/11-my-journey-overview-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-1/12-my-journey-overview-mobile.png`
- **Files Changed:** `landing/src/app/my-journey/page.js`, `landing/src/app/my-journey/journey.module.css`
- **Layout Changes:**
  - Updated `JourneyShell` sidebar to warm ivory `#faf7f2` with crisp white bordered active pill.
  - Rebuilt Overview into Stitch asymmetric 2-column top grid (`1.25fr 1fr`): `Current Cycle & Recent Logs` (3-column summary strip + journal check-ins + `Open Cycle Records ->`) and `Upcoming & Active Care` (Next Appointment, Active Medications, Document Vault), followed by full-width `Chronological Journey Timeline` and bottom privacy/membership bar, plus `+ Log Cycle or Note` header CTA.
- **Verification:** Auth-gated by `src/proxy.js` (`sora_consumer_at`/`sora_consumer_rt` redirect to `/my-account/login`); all Supabase SSR queries (`consumer_profiles`, `cycle_records`, `daily_journal_entries`, `medication_records`, `health_documents`, `consumer_appointments`) and `buildJourneyTimeline` preserved. Verified in `next build` & `eslint`.

---
### Page 14 — `/my-journey/cycle` — COMPLETE (Auth-Gated)
- **Route:** `/my-journey/cycle` (`src/app/my-journey/cycle/page.js`, `src/app/my-journey/journey.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-2/batch-b-my-journey/01-cycle-records-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-2/batch-b-my-journey/02-cycle-records-mobile.png`
- **Files Changed:** `landing/src/app/my-journey/cycle/page.js`
- **Layout Changes:** Added `MON..SUN` weekday header row, `<`/`>` chevron month controls, `• Logged Period` legend dot, and `X logged cycles` count in `Cycle History` alongside the `1.2fr 1fr` calendar + `Log Cycle` split.
- **Verification:** Auth-gated by `src/proxy.js`; `GET/POST/DELETE /api/my-journey/cycle` preserved.

---

### Page 15 — `/my-journey/journal` — COMPLETE (Auth-Gated)
- **Route:** `/my-journey/journal` (`src/app/my-journey/journal/page.js`, `src/app/my-journey/journey.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-2/batch-b-my-journey/03-daily-journal-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-2/batch-b-my-journey/04-daily-journal-mobile.png`
- **Files Changed:** `landing/src/app/my-journey/journal/page.js`
- **Layout Changes:** Rebuilt into Stitch 2-column split (`Daily Check-In` form on left with `1..5` segmented Energy Level buttons, symptom chips, Mood select, and Personal Notes; `Recent Entries` card on right with entry count pill, symptom pills, trash delete button, and bottom privacy note).
- **Verification:** Auth-gated by `src/proxy.js`; `GET/POST/DELETE /api/my-journey/journal` preserved.

---
### Page 16 — `/my-journey/medications` — COMPLETE (Auth-Gated)
- **Route:** `/my-journey/medications` (`src/app/my-journey/medications/page.js`, `src/app/my-journey/journey.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-2/batch-b-my-journey/05-medications-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-2/batch-b-my-journey/06-medications-mobile.png`
- **Files Changed:** `landing/src/app/my-journey/medications/page.js`
- **Layout Changes:** Rebuilt into Stitch 2-column split (`Active & Past Schedule` on left with count pill, status badges, and clinician disclaimer footer; `Add Medication` form on right with shaded reminder toggle card).
- **Verification:** Auth-gated by `src/proxy.js`; `GET/POST/PATCH/DELETE /api/my-journey/medications` preserved.

---

### Page 17 — `/my-journey/reports` (Document Vault) — COMPLETE (Auth-Gated)
- **Route:** `/my-journey/reports` (`src/app/my-journey/reports/page.js`, `src/app/my-journey/journey.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-2/batch-b-my-journey/07-document-vault-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-2/batch-b-my-journey/08-document-vault-mobile.png`
- **Files Changed:** `landing/src/app/my-journey/reports/page.js`
- **Layout Changes:** Rebuilt into Stitch 2-column split (`Stored Documents` on left with file count pill and private storage footer; `Upload Document` card on right).
- **Verification:** Auth-gated by `src/proxy.js`; `GET/POST/DELETE /api/my-journey/documents` and signed download preserved.

---
### Page 18 — `/my-journey/appointments` — COMPLETE (Auth-Gated)
- **Route:** `/my-journey/appointments` (`src/app/my-journey/appointments/page.js`, `src/app/my-journey/journey.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-2/batch-b-my-journey/09-appointments-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-2/batch-b-my-journey/10-appointments-mobile.png`
- **Files Changed:** `landing/src/app/my-journey/appointments/page.js`
- **Layout Changes:** Rebuilt into Stitch 2-column split (`Upcoming & Past Appointments` on left with `All / Upcoming / Completed` filter pills and status badges; `Add Appointment` form on right).
- **Verification:** Auth-gated by `src/proxy.js`; `GET/POST/PATCH/DELETE /api/my-journey/appointments` preserved.

---

### Page 19 — `/my-journey/timeline` — COMPLETE (Auth-Gated)
- **Route:** `/my-journey/timeline` (`src/app/my-journey/timeline/page.js`, `src/app/my-journey/timeline/TimelineClient.js`, `src/app/my-journey/journey.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-2/batch-b-my-journey/11-timeline-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-2/batch-b-my-journey/12-timeline-mobile.png`
- **Files Changed:** Inherits updated `journey.module.css` (`font-weight: 500` page title, `#faf7f2` sidebar + white active pill).
- **Layout Changes:** Verified existing `TimelineClient` filter pills and vertical chronological feed match Stitch `11-timeline-desktop.png`.
- **Verification:** Auth-gated by `src/proxy.js`; `buildJourneyTimeline` preserved.

---

### Page 20 — `/my-journey/membership` — COMPLETE (Auth-Gated)
- **Route:** `/my-journey/membership` (`src/app/my-journey/membership/page.js`, `src/app/my-journey/journey.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-2/batch-b-my-journey/13-membership-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-2/batch-b-my-journey/14-membership-mobile.png`
- **Files Changed:** Inherits updated `journey.module.css`.
- **Layout Changes:** Verified existing Active Plan banner, Included Free Guides list, and SORA+ Member Insights card align with Stitch `13-membership-desktop.png`.
- **Verification:** Auth-gated by `src/proxy.js`; `/api/membership/overview`, `/api/membership/content`, and `/api/my-journey/premium-insights` preserved.

---

### Page 21 — `/my-journey/settings` — COMPLETE (Auth-Gated)
- **Route:** `/my-journey/settings` (`src/app/my-journey/settings/page.js`, `src/app/my-journey/journey.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-2/batch-b-my-journey/15-settings-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-2/batch-b-my-journey/16-settings-mobile.png`
- **Files Changed:** Inherits updated `journey.module.css`.
- **Layout Changes:** Verified 3 stacked cards (`Profile Preferences`, `Privacy & Data Export`, `Account Deletion` with `DELETE` confirmation) match Stitch `15-settings-desktop.png`.
- **Verification:** Auth-gated by `src/proxy.js`; `/api/my-journey/profile`, `/api/my-journey/export`, and `/api/my-journey/account` preserved.

---

## Group C — Assessments & Calculators

### Page 22 — `/fertility-assessment` — COMPLETE
- **Route:** `/fertility-assessment` (`src/app/fertility-assessment/ClientAssessment.js`, `src/app/components/QuizWizard.js`, `src/app/components/QuizWizard.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-1/03-fertility-assessment-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-1/04-fertility-assessment-mobile.png`
- **Files Changed:** `landing/src/app/fertility-assessment/ClientAssessment.js`, `landing/src/app/components/QuizWizard.js`, `landing/src/app/components/QuizWizard.module.css`
- **Layout Changes:**
  - Replaced marketing landing + modal with direct inline Stitch editorial wizard on `#faf7f2` ivory (`Fertility Journey / Fertility Assessment` breadcrumb, `Question X of Y — Section` header with `%` pill and thin rose progress bar, white rounded card with `#b85d6f` rose CTA, and inline lock reassurance footer).
- **Desktop Verification (`1280×800`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow. Step 1 → Step 2 → Step 3 verified cleanly.
- **Mobile Verification (`390×844`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow; inline lock icon alignment verified.
- **Functionality Verification:** All 27 clinical steps, `POST /api/leads`, `POST /api/assess`, and `PremiumReportTemplate` preserved.
- **Outstanding Differences:** Shared `Navbar`/`Footer` chrome differences; preserves full 27-question clinical sequence.

---
### Page 23 — `/sample-report` — COMPLETE
- **Route:** `/sample-report` (`src/app/sample-report/page.js`)
- **Files Changed:** `landing/src/app/sample-report/page.js`
- **Layout Changes:** Wrapped in `Navbar` + `Footer` on `#faf7f2` ivory with breadcrumb, `font-weight: 500` serif H1, rose `#b85d6f` `Download PDF Sample` CTA, and scrollable white preview container.
- **Desktop & Mobile Verification:** HTTP 200, 0 console errors, 0 broken images, 0 page-level horizontal overflow (`PremiumReportTemplate` A4 sheet scrolls horizontally inside container on narrow screens).

---

### Page 24 — `/pcos-assessment` — COMPLETE
- **Route:** `/pcos-assessment` (`src/app/pcos-assessment/ClientPcosAssessment.js`, `src/app/pcos-assessment/PcosWizard.js`, `src/app/pcos-assessment/PcosWizard.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-1/05-pcos-assessment-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-1/06-pcos-assessment-mobile.png`
- **Files Changed:** `landing/src/app/pcos-assessment/ClientPcosAssessment.js`, `landing/src/app/pcos-assessment/PcosWizard.js`, `landing/src/app/pcos-assessment/PcosWizard.module.css`
- **Layout Changes:** Replaced marketing landing + modal with direct inline Stitch editorial wizard (`PCOS / PCOS Assessment` breadcrumb, `PCOS & Hormonal Health Check` serif H1, `Step X of 14 — Section` + `%` pill + rose progress bar, white rounded card, rose `#b85d6f` primary button, and inline lock disclaimer).
- **Desktop & Mobile Verification:** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow; Step 1 → Step 2 validation and transition verified.
- **Outstanding Differences:** Preserves full 14-question clinical sequence; shared `Navbar`/`Footer` chrome.

---

### Page 25 — `/pcos-assessment/sample` — COMPLETE
- **Route:** `/pcos-assessment/sample` (`src/app/pcos-assessment/sample/page.js`)
- **Files Changed:** `landing/src/app/pcos-assessment/sample/page.js`
- **Layout Changes:** Wrapped in `Navbar` + `Footer` on `#faf7f2` ivory with breadcrumb, `font-weight: 500` serif H1, and scrollable white preview container.
- **Desktop & Mobile Verification:** HTTP 200, 0 console errors, 0 page-level horizontal overflow.

---
### Page 26 — `/tools` (Free Planning Tools Directory) — COMPLETE
- **Route:** `/tools` (`src/app/tools/page.js`, `src/app/tools/toolsDirectory.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-1/07-tools-directory-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-1/08-tools-directory-mobile.png`
- **Files Changed:** `landing/src/app/tools/toolsDirectory.module.css`
- **Layout Changes:** Updated `.title` to `font-weight: 500`; verified editorial hero row, category tabs, search bar, 2-column tool cards, right-hand `My Journey` promo card, and 2×2 FAQ grid.
- **Desktop Verification (`1280×800`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow; tab filtering & search verified.
- **Mobile Verification (`390×844`):** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow.
- **Outstanding Differences:** Shared `Navbar`/`Footer`; keeps functional search bar; `PCOS Assessment` renders as half-width grid card; omits static partner placeholder.

---
### Page 27 — `/tools/ovulation-calculator` — COMPLETE
- **Route:** `/tools/ovulation-calculator` (`src/app/tools/ovulation-calculator/page.js`, `src/app/tools/toolEditorial.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-1/09-ovulation-calculator-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-1/10-ovulation-calculator-mobile.png`
- **Layout Changes:** Verified existing `toolEditorial.module.css` 2-column layout, `-`/`+` stepper, rose `#b85d6f` CTA, `Your Estimated Cycle Window` result card, and `Related Tools` sidebar.
- **Desktop & Mobile Verification:** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow; LMP calculation verified.

---

### Page 29 — `/tools/period-calculator` — COMPLETE
- **Route:** `/tools/period-calculator` (`src/app/tools/period-calculator/page.js`, `src/app/tools/toolEditorial.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-2/batch-c-tools-education/03-period-calculator-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-2/batch-c-tools-education/04-period-calculator-mobile.png`
- **Layout Changes:** Verified Warm Botanical Editorial cards, `-`/`+` stepper, `Upcoming Cycle Projection`, `3-Month Cycle Outlook`, and `Save Cycles in My Journey` card.
- **Desktop & Mobile Verification:** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow; cycle projection calculation verified.

---

### Page 31 — `/tools/bmi-calculator` — COMPLETE
- **Route:** `/tools/bmi-calculator` (`src/app/tools/bmi-calculator/page.js`, `src/app/tools/toolEditorial.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-2/batch-c-tools-education/07-bmi-calculator-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-2/batch-c-tools-education/08-bmi-calculator-mobile.png`
- **Layout Changes:** Verified Metric/Imperial toggle, `Calculated Result` card with color-coded BMI scale marker, and `Related Assessments` sidebar.
- **Desktop & Mobile Verification:** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow; BMI calculation (`22.3 kg/m²`) verified.

---
### Page 28 — `/tools/egg-freezing-planner` — COMPLETE
- **Route:** `/tools/egg-freezing-planner` (`src/app/tools/egg-freezing-planner/page.js`, `src/app/tools/toolEditorial.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-2/batch-c-tools-education/01-egg-freezing-planner-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-2/batch-c-tools-education/02-egg-freezing-planner-mobile.png`
- **Files Changed:** `landing/src/app/tools/egg-freezing-planner/page.js`
- **Layout Changes:** Rebuilt from legacy multi-screen UI into Stitch 2-column Warm Botanical Editorial layout (`01 · Age & Timeline`, `02 · Clinical Context`, rose CTA, `Qualitative Planning Stage` result card, PDF email/download box, `Related SORA Tools` sidebar); eliminated all UTF-8 mojibake and mobile overflow.
- **Desktop & Mobile Verification:** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow before & after calculation, 0 mojibake.

---

### Page 30 — `/tools/due-date-calculator` — COMPLETE
- **Route:** `/tools/due-date-calculator` (`src/app/tools/due-date-calculator/page.js`, `src/app/tools/toolEditorial.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-2/batch-c-tools-education/05-due-date-calculator-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-2/batch-c-tools-education/06-due-date-calculator-mobile.png`
- **Files Changed:** `landing/src/app/tools/due-date-calculator/page.js`
- **Layout Changes:** Rebuilt from legacy UI into Stitch 2-column Warm Botanical Editorial layout (3-button Conception Method selector, Natural/IUI/IVF inputs, rose CTA, milestone summary rows, PDF email box, `Related Tools & Support` sidebar); eliminated all UTF-8 mojibake, overlapping badges, and mobile results overflow.
- **Desktop & Mobile Verification:** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow before & after calculation, 0 mojibake.

---

## Group D — Education & Blog

### Page 32 — `/blog` (Learning Hub) — COMPLETE
- **Route:** `/blog` (`src/app/blog/page.js`, `src/app/blog/page.module.css`)
- **Files Changed:** `landing/src/app/blog/page.js`
- **Layout Changes:** Removed in-grid empty dashed ad placeholder so all 3 articles sit cleanly in Row 1 on desktop, added 3-line excerpt clamping (`-webkit-line-clamp: 3`), and updated H1 `font-weight: 500`.
- **Desktop & Mobile Verification:** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow; category filter `?category=PCOS` verified.

---

### Page 33 — `/blog/[slug]` (Article Reader) — COMPLETE
- **Route:** `/blog/[slug]` (`src/app/blog/[slug]/page.js`, `src/app/blog/page.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-2/batch-c-tools-education/11-blog-article-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-2/batch-c-tools-education/12-blog-article-mobile.png`
- **Files Changed:** `landing/src/app/blog/[slug]/page.js`, `landing/src/app/blog/page.module.css`
- **Layout Changes:** Replaced non-wrapping `flexDirection: 'row'` container with responsive CSS Grid `.articleLayout` + `.articleSidebar` (eliminating mobile horizontal overflow), moved `← Back to Learning Hub`, category, `font-weight: 500` H1, metadata, and `SocialShare` above a contained rounded cover image, and added `text-align: left !important` for `.blogContent` prose/headings.
- **Desktop & Mobile Verification:** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow.

---

## Group E — Membership & Commerce

### Page 34 — `/membership` — COMPLETE
- **Route:** `/membership` (`src/app/membership/page.js`, `src/app/membership/membership.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-2/batch-d-commerce/01-membership-overview-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-2/batch-d-commerce/02-membership-mobile.png`
- **Verification:** HTTP 200, 0 console errors, 0 broken images, 0 horizontal overflow; matches Stitch 2-column plan cards and staging notice.

---

### Page 35 — `/membership/plans` — COMPLETE
- **Route:** `/membership/plans` (`src/app/membership/plans/page.js`, `src/app/membership/membership.module.css`)
- **Stitch Desktop Reference:** `landing/design-review/wave-2/batch-d-commerce/03-membership-plans-desktop.png`
- **Stitch Mobile Reference:** `landing/design-review/wave-2/batch-d-commerce/04-membership-plans-mobile.png`
- **Files Changed:** `landing/src/app/membership/plans/page.js`, `landing/src/app/membership/membership.module.css`
- **Layout Changes:** Rebuilt into centered editorial hero + 3-column Feature / Entitlement Comparison Matrix Table (`SORA Free Account` vs `SORA+ Membership`), replacing raw `snake_case` entitlement strings with human-readable labels and checkmark indicators.
- **Desktop & Mobile Verification:** HTTP 200, 0 console errors, 0 broken images, 0 page-level horizontal overflow.

---

### Pages 36–40 — `/products`, `/products/[slug]`, `/checkout`, `/order/success`, `/order/failed` — COMPLETE
- **Routes:** `/products`, `/products/[slug]`, `/checkout`, `/order/success`, `/order/failed`
- **Stitch References:** `landing/design-review/wave-2/batch-d-commerce/05-products-listing-*` through `14-order-failed-*`
- **Verification:** All routes render Warm Botanical Editorial states (`200 OK`, `0` console errors, `0` broken images, `0` horizontal overflow). `/products` shows the catalog when products are published in Supabase and clean empty state otherwise; `/checkout` and `/order/success` show clean guarded fallback states; `/order/failed` shows clean failure/retry card.

---

## Group F — Clinic B2B & Clinic Portal

### Page 41 — `/ivf-clinics` — COMPLETE
- **Route:** `/ivf-clinics` (`src/app/ivf-clinics/page.js`, `src/app/ivf-clinics/ClientIvfClinics.js`, `src/app/ivf-clinics/page.module.css`)
- **Stitch References:** `01-ivf-clinics-desktop.png`, `02-ivf-clinics-mobile.png`
- **Layout Changes:** Rebuilt in Warm Botanical Editorial (`ClinicNavbar.module.css` updated to `#faf7f2` / `#b85d6f`), replaced static hero/feature PNGs with live HTML `Clinic Leads Dashboard` card, 2-column numbered (`01`–`06`) editorial capabilities list, `01 · Embeddable Intake` widget preview card, `02 · Structured Handoff` pre-consultation summary card, centered ivory CTA, and 4-column botanical footer. Preserved `DemoModal` (`/api/demo-request`) and `/clinic/login`, `/clinic/register` links.

### Page 42 — `/crm` — COMPLETE
- **Route:** `/crm` (`src/app/crm/page.js`, `src/app/crm/page.module.css`)
- **Stitch References:** `03-crm-desktop.png`, `04-crm-mobile.png`
- **Layout Changes:** Rebuilt from legacy pink/gradient UI into Warm Botanical Editorial with `Sora Clinic Workspace — Live Pipeline` KPI + pipeline card, 3-column pillars strip, `01 / Inquiry & Funnel` attribution card, `02 / Clinical Precision` cycle timeline card, `Built for Clinic Governance` 3-column strip, `03 / Patient Experience` portal preview, and inline `Book a Clinic Demo` form wired to `POST /api/demo-request` alongside `DemoModal`.

### Page 43 — `/widget` — COMPLETE
- **Route:** `/widget` (`src/app/widget/page.js`, `src/app/widget/widget.module.css`)
- **Stitch References:** `05-widget-desktop.png`, `06-widget-mobile.png`
- **Layout Changes:** Awaited `searchParams` for Next.js 16 compatibility and wrapped clinic branding header (`+` / custom logo + `Powered by SORA`) and `QuizWizard` (`inline={true}`) inside a single unified Warm Botanical card on `#faf7f2` ivory (flush on mobile).

### Pages 44–47 — `/clinic/login`, `/clinic/register`, `/clinic/forgot-password`, `/clinic/reset-password` — COMPLETE
- **Routes:** `src/app/clinic/login/*`, `src/app/clinic/register/*`, `src/app/clinic/forgot-password/*`, `src/app/clinic/reset-password/*`
- **Stitch References:** `landing/design-review/wave-3/batch-b-clinic-portal/01`–`08`
- **Layout Changes:** Aligned card borders (`#e6ddd3`), crisp `#ffffff` input backgrounds, top-bordered footer divider links, password placeholders (`Enter your password`, `Minimum 8 characters`, `Enter new password`, `Re-enter new password`), and `Must be at least 8 characters long.` helper hints.

### Pages 48–51 — `/clinic`, `/clinic/widget`, `/clinic/billing`, `/clinic/settings` — COMPLETE
- **Routes:** `src/app/clinic/layout.js`, `src/app/clinic/page.js`, `src/app/clinic/widget/page.js`, `src/app/clinic/billing/page.js`, `src/app/clinic/settings/page.js`
- **Stitch References:** `landing/design-review/wave-3/batch-b-clinic-portal/09`–`16`
- **Layout Changes:** Updated active sidebar pill to rounded soft rose `#f8ecee`, serif `font-weight: 500` page headings, light `#fcfaf7` embed snippet & WordPress callout cards on `/clinic/widget`, left-aligned header + inline `Most Popular` badge + serif pricing on `/clinic/billing`, and clean password placeholder on `/clinic/settings`.

---

## Group G — Superadmin

### Pages 52–53 — `/superadmin`, `/superadmin/memberships` — COMPLETE
- **Routes:** `src/app/superadmin/page.js`, `src/app/superadmin/superadmin.module.css`, `src/app/superadmin/memberships/page.js`
- **Stitch References:** `landing/design-review/wave-3/batch-d-admin-superadmin/01`–`08`
---

## Final Acceptance Report (2026-12-06)

- **Branch:** `restructure/sora-consumer-platform` (no database migrations, Supabase changes, payment activation, commits, pushes, or deployments)
- **Approved Google Stitch Screens (`landing/design-review/`):** **106 total** (**53 desktop**, **53 mobile**)
- **Implemented Routes (`src/app/**/page.js`):** **53 / 53**
  - Group A (7): `/`, `/about`, `/contact`, `/book-appointment`, `/privacy-policy`, `/terms-of-service`, `/cookie-policy`
  - Group B (14): `/my-account/login`, `/my-account/register`, `/my-account/forgot-password`, `/my-account/reset-password`, `/my-account/confirm`, `/my-journey`, `/my-journey/cycle`, `/my-journey/journal`, `/my-journey/medications`, `/my-journey/reports`, `/my-journey/appointments`, `/my-journey/timeline`, `/my-journey/membership`, `/my-journey/settings`
  - Group C (10): `/fertility-assessment`, `/sample-report`, `/pcos-assessment`, `/pcos-assessment/sample`, `/tools`, `/tools/ovulation-calculator`, `/tools/egg-freezing-planner`, `/tools/period-calculator`, `/tools/due-date-calculator`, `/tools/bmi-calculator`
  - Group D (2): `/blog`, `/blog/[slug]`
  - Group E (7): `/membership`, `/membership/plans`, `/products`, `/products/[slug]`, `/checkout`, `/order/success`, `/order/failed`
  - Group F (11): `/ivf-clinics`, `/crm`, `/widget`, `/clinic/login`, `/clinic/register`, `/clinic/forgot-password`, `/clinic/reset-password`, `/clinic`, `/clinic/widget`, `/clinic/billing`, `/clinic/settings`
  - Group G (2): `/superadmin`, `/superadmin/memberships`
- **Visually Verified Public / Unauthenticated Routes (`1280×800` & `390×844`):** **44 / 53 routes** (`0` console errors, `0` horizontal overflow, `0` broken visible images; `/clinic/register` single native dropdown arrow + country-code/phone input and `/superadmin/memberships` aligned auth gate re-verified after final build)
- **Authenticated Routes Visually Verified:** **0** (no active consumer, clinic, or superadmin test session was available in the browser; `/my-journey` verified redirecting to `/my-account/login?next=%2Fmy-journey`, and `/clinic*` / `/superadmin*` verified in their unauthenticated shell / `401` auth-gate states without weakening or bypassing access controls)
- **Authenticated Routes Still Awaiting Logged-In Browser Verification:**
  - Consumer My Journey (9): `/my-journey`, `/my-journey/cycle`, `/my-journey/journal`, `/my-journey/medications`, `/my-journey/reports`, `/my-journey/appointments`, `/my-journey/timeline`, `/my-journey/membership`, `/my-journey/settings`
  - Clinic Portal & Superadmin authenticated data states (6): `/clinic`, `/clinic/widget`, `/clinic/billing`, `/clinic/settings`, `/superadmin`, `/superadmin/memberships`
- **Remaining Design Differences:**
  - Shared `Navbar`/`Footer` chrome differences and Supabase blog cover image overlays noted in Groups A–E.
- **Final Regression (`node --test tests/*.mjs`):** **43 / 43 passed** across 11 suites (`0` failed, `0` skipped)
- **Final Production Build (`npm run build`):** **Passed** (`✓ Compiled successfully in 36.7s`, `104/104` static/dynamic pages generated, `0` errors)

---

## Phase 8A + 8B — Switch to Staging & Verify Superadmin (2026-12-06)

1. **Confirmed Active Staging Project Reference:** `ivkxtuoaxbcerrckbwwt` (`https://ivkxtuoaxbcerrckbwwt.supabase.co`, `sora-staging`).
   - Verified `.next` server/bundle files contain `65` references to `ivkxtuoaxbcerrckbwwt` and `0` references to `crxwaihhwcqgxarikyyw`.
   - Verified `0` browser network requests to `crxwaihhwcqgxarikyyw.supabase.co`.
2. **Environment Backup Location:** `d:\SORA\landing\.env.local.bak-20261206-160451` (original `.env.local` preserved; `.env.staging.local` untouched; `.env.local` confirmed Git-ignored via `git check-ignore`).
3. **Environment-Loading Resolution:** Merged `landing/.env.staging.local` into `landing/.env.local` while preserving non-overlapping local keys (`21` keys total), cleaned `.next`, and rebuilt so Next.js loads `ivkxtuoaxbcerrckbwwt.supabase.co` for both server and client bundles.
4. **Build Result (`npm run build`):** Passed (`✓ Compiled successfully in 27.6s`, `104/104` static/dynamic pages generated, `0` errors).
5. **Unit Test Result (`node --test tests/*.mjs`):** **43 / 43 passed** across 11 suites (`0` failed, `0` skipped).
6. **Superadmin Login Result:**
   - Same-origin protection verified: `POST /api/superadmin/session` without `Origin`/`Referer` in production mode returned `403`.
   - Browser login via `/superadmin` using the staging `SORA_SUPERADMIN_PASSWORD` succeeded (`200 OK`) and set `sora_superadmin` (`httpOnly: true`, `sameSite: Lax`).
7. **`/superadmin` Authenticated Browser Verification (`1280×800` & `390×844`):**
   - Rendered `Network Dashboard` with live staging clinic/assessment counts (`0` console errors, `0` broken images, `0` horizontal overflow).
   - Fixed mobile `.header` fixed `80px` height clipping on `390×844` in `src/app/superadmin/superadmin.module.css` (`min-height: 80px; height: auto;`).
8. **`/superadmin/memberships` Authenticated Browser Verification (`1280×800` & `390×844`):**
   - Rendered `Superadmin: Consumer Memberships`, `Grant Membership to Consumer`, and `Membership Plans` (`SORA Free Account`, `SORA+ Membership` from `ivkxtuoaxbcerrckbwwt.supabase.co`) cleanly (`0` console errors, `0` horizontal overflow).
9. **Logout & Session-Expiry Behavior:**
   - Clicking `Sign Out` on `/superadmin` cleared the `sora_superadmin` cookie (`cookieAfter: false`) and returned the UI to `Superadmin Access`; `DELETE /api/superadmin/session` returned `200` with expired `Set-Cookie`.
10. **Remaining Out-of-Scope / Unverified Items (Awaiting Phase 8C/8D Approval):**
    - Authenticated browser verification of the `9` `/my-journey*` routes and `4` `/clinic*` portal routes (`clinic_registry.sql`, `phase2_consumer_commerce.sql`, and consumer/clinic test accounts remain untouched per Phase 8A+8B scope).

---

## Phase 7 — Initial Staging Acceptance Snapshot (Superseded by Phase 8A + 8B)

- **Staging Environment:** Confirmed `landing/.env.local` points to `crxwaihhwcqgxarikyyw.supabase.co` (staging Supabase; production projects untouched).
- **Access Control & Auth-Gate Verification (Live Staging Server on `http://localhost:3000`):**
  - `GET /my-journey` (unauthenticated) -> redirects cleanly to `/my-account/login?next=%2Fmy-journey` (`200 OK`, `0` console errors, `0` horizontal overflow).
  - `GET /api/my-journey/overview` (unauthenticated) -> `401 Unauthorized`.
  - `GET /api/clinic/leads` (unauthenticated) -> `401 Unauthorized`.
  - `GET /api/superadmin/session` (unauthenticated) -> `401 Unauthorized`.
- **Authenticated Routes Still Unverified (with exact blockers):**
  - **Consumer My Journey (9 routes — `/my-journey`, `/my-journey/cycle`, `/my-journey/journal`, `/my-journey/medications`, `/my-journey/reports`, `/my-journey/appointments`, `/my-journey/timeline`, `/my-journey/membership`, `/my-journey/settings`):** `auth.admin.listUsers` on `crxwaihhwcqgxarikyyw.supabase.co` returned `0` users. No existing authorized staging consumer test account is available.
  - **Clinic Portal (4 routes — `/clinic`, `/clinic/widget`, `/clinic/billing`, `/clinic/settings`):** `public.clinics` returned `Could not find the table 'public.clinics' in the schema cache` on `crxwaihhwcqgxarikyyw.supabase.co`. No existing authorized staging clinic test account is available.
  - **Superadmin (2 routes — `/superadmin`, `/superadmin/memberships`):** `POST /api/superadmin/session` returned `403` with the configured `.env.local` `SORA_SUPERADMIN_PASSWORD` value. An authorized staging Superadmin access code matching the staging database/session config is required.
- **Required Access to Complete Phase 7:**
  1. An existing confirmed staging consumer test account in `crxwaihhwcqgxarikyyw.supabase.co` (with test cycle/journal/medication/document/appointment/membership records).
  2. Staging database schema/migrations applied for `public.clinics` (and any missing staging tables) plus an existing staging clinic test account.
  3. Valid staging Superadmin password matching the staging `superadmin` verification check.



