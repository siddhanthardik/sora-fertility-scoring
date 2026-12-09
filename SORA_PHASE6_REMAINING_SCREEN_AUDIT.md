# SORA Fertility — Phase 6: Remaining Screen Implementation Audit

**Date:** 2026-12-06  
**Branch:** `restructure/sora-consumer-platform`  
**Stitch Project:** `4852751252885096001` (`SORA Warm Botanical Editorial`)

---

## Batch A — Consumer Authentication & My Journey

| Route | Stitch Reference ID (D / M) | Existing Page Component | Layout Rebuilt? | Desktop Status | Mobile Status | Functionality Preserved | Remaining Differences |
|---|---|---|---|---|---|---|---|
| `/my-account/login` | `wave-2/batch-a/01, 02` | `src/app/my-account/login/page.js`, `account.module.css` | **Yes** (eyebrow, eye toggle, 8px inputs, lock privacy note) | Complete | Complete | `POST /api/my-account/login`, `nextPath`, `confirmed=1` banner | None |
| `/my-account/register` | `wave-2/batch-a/03, 04` | `src/app/my-account/register/page.js`, `account.module.css` | **Yes** (eyebrow, eye toggle, 8px inputs) | Complete | Complete | `POST /api/my-account/register`, consent checkbox, validation | None |
| `/my-account/forgot-password` | `wave-2/batch-a/05, 06` | `src/app/my-account/forgot-password/page.js`, `account.module.css` | **Partial** (inherits updated `account.module.css` eyebrow & 8px inputs) | Complete | Complete | `POST /api/my-account/forgot-password` | Mutually exclusive success banner vs preview |
| `/my-account/reset-password` | `wave-2/batch-a/07, 08` | `src/app/my-account/reset-password/page.js`, `account.module.css` | **Partial** (inherits updated `account.module.css`) | Complete | Complete | `POST /api/my-account/reset-password` | Password eye toggle not added to reset-password |
| `/my-account/confirm` | Wave 3 Callback Note | `src/app/my-account/confirm/page.js`, `account.module.css` | **Already aligned** (inherits `account.module.css`) | Complete | Complete | `POST /api/my-account/confirm`, PKCE/hash scrubbing, redirect | None |
| `/my-journey` | `wave-1/11, 12` | `src/app/my-journey/page.js`, `JourneyShell.js` | **Already aligned** (260px sidebar, overview cards, timeline) | Complete | Complete | Server-side Supabase queries across 6 tables | Overview uses compact summary cards vs Stitch BBT empty prompt |
| `/my-journey/cycle` | `wave-2/batch-b/01, 02` | `src/app/my-journey/cycle/page.js`, `journey.module.css` | **Yes** (rebuilt top 2-col Calendar left + Log Cycle right split) | Complete | Complete | `GET/POST/DELETE /api/my-journey/cycle`, calendar highlights | History rendered as clean list items rather than multi-col table |
| `/my-journey/journal` | `wave-2/batch-b/03, 04` | `src/app/my-journey/journal/page.js`, `journey.module.css` | **Already aligned** | Complete | Complete | `GET/POST/DELETE /api/my-journey/journal` | Form stacked above entries rather than split |
| `/my-journey/medications` | `wave-2/batch-b/05, 06` | `src/app/my-journey/medications/page.js`, `journey.module.css` | **Already aligned** | Complete | Complete | `GET/POST/PATCH/DELETE /api/my-journey/medications` | Active/past grouped in single list |
| `/my-journey/reports` | `wave-2/batch-b/07, 08` | `src/app/my-journey/reports/page.js`, `journey.module.css` | **Already aligned** | Complete | Complete | Private bucket upload, signed download, delete | Single-column vault layout |
| `/my-journey/appointments` | `wave-2/batch-b/09, 10` | `src/app/my-journey/appointments/page.js`, `journey.module.css` | **Already aligned** | Complete | Complete | `GET/POST/PATCH/DELETE /api/my-journey/appointments` | Single-column form + list |
| `/my-journey/membership` | `wave-2/batch-b/13, 14` | `src/app/my-journey/membership/page.js`, `journey.module.css` | **Already aligned** | Complete | Complete | Server-enforced membership entitlements & insights | Preserves real entitlement states |
| `/my-journey/settings` | `wave-2/batch-b/15, 16` | `src/app/my-journey/settings/page.js`, `journey.module.css` | **Already aligned** | Complete | Complete | Profile update, JSON export, account deletion | Preserves real account actions |

---

## Batch B — Assessments & Remaining Tools

| Route | Stitch Reference ID (D / M) | Existing Page Component | Layout Rebuilt? | Desktop Status | Mobile Status | Functionality Preserved | Remaining Differences |
|---|---|---|---|---|---|---|---|
| `/fertility-assessment` | `wave-1/03, 04` | `src/app/fertility-assessment/ClientAssessment.js`, `QuizWizard.js` | **Already aligned** | Complete | Complete | Full FertiSTAT scoring, PDF export, lead capture | Multi-step wizard preserves existing question flow |
| `/pcos-assessment` | `wave-1/05, 06` | `src/app/pcos-assessment/PcosWizard.js` | **Already aligned** | Complete | Complete | Rotterdam symptom scoring, PDF export | Preserves multi-step flow |
| `/pcos-assessment/sample` | `wave-2/batch-c/15, 16` | `src/app/pcos-assessment/sample/page.js` | **Already aligned** (A4 printable template) | Complete | Complete | `PcosReportTemplate` sample output | Printable A4 sheet layout |
| `/sample-report` | `wave-2/batch-c/13, 14` | `src/app/sample-report/page.js` | **Already aligned** (A4 printable template) | Complete | Complete | `PremiumReportTemplate` + `jsPDF` download | Printable A4 sheet layout |
| `/tools` | `wave-1/07, 08` | `src/app/tools/page.js`, `toolsDirectory.module.css` | **Yes** (hero row, category tabs, 2-col grid + My Journey sidebar + 2x2 FAQ) | Complete | Complete | All 7 tool links, search, category filter, `AdsterraAd` | None |
| `/tools/due-date-calculator` | `wave-2/batch-c/05, 06` | `src/app/tools/due-date-calculator/page.js` | **Partial** (Warm Ivory `#faf7f2`, `12px`/`8px` cards, `#e6ddd3` borders) | Complete | Complete | Natural/IUI/IVF/Ultrasound dating & milestones | Preserves existing multi-method form structure |
| `/tools/egg-freezing-planner` | `wave-2/batch-c/01, 02` | `src/app/tools/egg-freezing-planner/page.js` | **Partial** (Warm Ivory `#faf7f2`, `12px`/`8px` cards, `#e6ddd3` borders) | Complete | Complete | Age/AMH/timeline scoring & PDF email/download | Preserves intro step + form step |

---

## Batch C — Education & Commerce

| Route | Stitch Reference ID (D / M) | Existing Page Component | Layout Rebuilt? | Desktop Status | Mobile Status | Functionality Preserved | Remaining Differences |
|---|---|---|---|---|---|---|---|
| `/blog` | `wave-2/batch-c/09, 10` | `src/app/blog/page.js`, `blog/page.module.css` | **Yes** (replaced dark navy hero with Warm Ivory editorial header & underline tabs) | Complete | Complete | Category filtering, Supabase articles, subscribe form | Preserves existing 2-col layout |
| `/blog/[slug]` | `wave-2/batch-c/11, 12` | `src/app/blog/[slug]/page.js` | **Partial** (updated category accent to `#b85d6f` + inherits `--font-display`) | Complete | Complete | Dynamic slug fetch, JSON-LD SEO, markdown rendering | Preserves article layout |
| `/membership` | `wave-2/batch-d/01, 02` | `src/app/membership/page.js` | **Already aligned** | Complete | Complete | Real plans & entitlement status | None |
| `/membership/plans` | `wave-2/batch-d/03, 04` | `src/app/membership/plans/page.js` | **Already aligned** | Complete | Complete | Plan comparison & conditional Razorpay flow | None |
| `/products` | `wave-2/batch-d/05, 06` | `src/app/products/page.js`, `products.module.css` | **Already aligned** | Complete | Complete | Published catalogue query & category filter | None |
| `/products/[slug]` | `wave-2/batch-d/07, 08` | `src/app/products/[slug]/page.js` | **Already aligned** | Complete | Complete | Product detail, checkout link | None |
| `/checkout` | `wave-2/batch-d/09, 10` | `src/app/checkout/page.js`, `ClientCheckout.js` | **Already aligned** | Complete | Complete | `POST /api/commerce/checkout`, conditional Razorpay | None |
| `/order/success` | `wave-2/batch-d/11, 12` | `src/app/order/success/page.js` | **Already aligned** | Complete | Complete | Order verification & fulfillment download | None |
| `/order/failed` | `wave-2/batch-d/13, 14` | `src/app/order/failed/page.js` | **Already aligned** | Complete | Complete | Retry link & support contact | None |

---

## Batch D — Remaining Clinic Screens

| Route | Stitch Reference ID (D / M) | Existing Page Component | Layout Rebuilt? | Desktop Status | Mobile Status | Functionality Preserved | Remaining Differences |
|---|---|---|---|---|---|---|---|
| `/widget` | `wave-3/batch-a/05, 06` | `src/app/widget/page.js` | **Yes** (fixed `--color-bg` to `#faf7f2`, added white-label header card) | Complete | Complete | `QuizWizard` with `clinicId` & `reportSettings` | None |
| `/clinic/reset-password` | `wave-3/batch-b/07, 08` | `src/app/clinic/reset-password/page.js`, `login.module.css` | **Already aligned** (shares redesigned `login.module.css`) | Complete | Complete | Token validation, `POST /api/clinics/reset-password` | None |
| `/clinic/widget` | `wave-3/batch-b/11, 12` | `src/app/clinic/widget/page.js`, `widget.module.css` | **Already aligned** (shares redesigned `clinic/layout.js` + `widget.module.css`) | Complete | Complete | Embed snippet copy, WordPress guide, color/text/CORS save | None |
