# Phase 0 — Baseline & Regression Protection

**Branch:** `restructure/sora-consumer-platform`  
**Framework:** Next.js `16.2.6` (Turbopack), React `19.2.4`  
**Application Root:** `landing/`  
**Date:** 2026-12-03  

---

## 1. Existing Build Result

Command: `npm --prefix landing run build` (`next build`)

- **Status:** **PASSED** (exit code `0`)
- **Compiler:** Next.js 16.2.6 (Turbopack)
- **Environment:** `.env.local` loaded
- **Compile Time:** `29.2s` (TypeScript check `286ms`, static page generation `2.5s` for 64 pages)
- **Known Config Warning:**
  - `eslint` configuration in `landing/next.config.mjs` is no longer supported in Next.js 16 (`Unrecognized key(s) in object: 'eslint'`).

---

## 2. Existing Lint Result

Command: `npm --prefix landing run lint` (`eslint`)

- **Status:** **FAILED** (exit code `1`)
- **Total Problems:** `163` (`154` errors, `9` warnings)
- **Primary Existing Error Categories:**
  - `react/no-unescaped-entities` across existing pages (`ClientHome.js`, `about/page.js`, `contact/page.js`, `cookie-policy/page.js`, `crm/page.js`, `fertility-assessment/ClientAssessment.js`, `privacy-policy/page.js`, `superadmin/page.js`, `terms-of-service/page.js`, `tools/bmi-calculator/page.js`, `tools/due-date-calculator/page.js`)
  - `react-hooks/error-boundaries` (constructing JSX inside `try/catch` in `blog/[slug]/page.js`)
  - `react-hooks/set-state-in-effect` (e.g. `SuperadminLeads.js`, `tools/page.js`)
  - `@next/next/no-img-element` warnings (e.g. `ClientAssessment.js`, `PcosReportTemplate.js`)

*Note: Existing lint errors in untouched files are recorded as baseline; new or modified files in Phase 1 must introduce zero new lint errors.*

---

## 3. Existing Route Inventory

### Consumer & Public Routes
| Route | Rendering | Purpose |
|---|---|---|
| `/` | Dynamic (`ƒ`) | Homepage (`ClientHome.js`) |
| `/about` | Static (`○`) | About SORA |
| `/blog` | Dynamic (`ƒ`) | Blog index (Supabase `blog_posts`) |
| `/blog/[slug]` | Dynamic (`ƒ`) | Blog article detail |
| `/book-appointment` | Static (`○`) | Appointment booking form |
| `/contact` | Static (`○`) | Contact form |
| `/cookie-policy` | Static (`○`) | Cookie policy |
| `/fertility-assessment` | Dynamic (`ƒ`) | Fertility risk awareness assessment |
| `/pcos-assessment` | Dynamic (`ƒ`) | PCOS symptom & risk awareness assessment |
| `/pcos-assessment/sample` | Static (`○`) | Sample PCOS report |
| `/privacy-policy` | Static (`○`) | Privacy policy |
| `/sample-report` | Static (`○`) | Sample fertility report |
| `/terms-of-service` | Static (`○`) | Terms of service |
| `/tools` | Static (`○`) | Fertility tools hub |
| `/tools/bmi-calculator` | Static (`○`) | BMI fertility calculator |
| `/tools/due-date-calculator` | Static (`○`) | Due date calculator (Natural, IUI, IVF) |
| `/tools/egg-freezing-planner` | Static (`○`) | Egg freezing planner & PDF export |
| `/tools/ovulation-calculator` | Static (`○`) | Ovulation & fertile window calculator |
| `/tools/period-calculator` | Static (`○`) | Period & cycle calculator |

### Clinic & B2B Routes
| Route | Rendering | Purpose |
|---|---|---|
| `/crm` | Static (`○`) | Legacy IVF CRM sales page (preserved until `/ivf-clinics` is reviewed) |
| `/clinic` | Static (`○`) | Clinic leads dashboard |
| `/clinic/login` | Static (`○`) | Clinic authentication |
| `/clinic/register` | Static (`○`) | Clinic registration |
| `/clinic/forgot-password` | Static (`○`) | Password recovery request |
| `/clinic/reset-password` | Static (`○`) | Password reset |
| `/clinic/settings` | Static (`○`) | Clinic profile & notification settings |
| `/clinic/billing` | Static (`○`) | Clinic subscription billing |
| `/clinic/widget` | Static (`○`) | Embeddable widget configuration |
| `/widget` | Static (`○`) | Embeddable assessment widget view |
| `/superadmin` | Static (`○`) | Internal platform administration |

### Metadata & SEO Routes
- `/robots.txt` (`src/app/robots.js`)
- `/sitemap.xml` (`src/app/sitemap.js`)

### API Routes (`/api/*`)
- **Assessments:** `POST /api/assess`, `POST /api/pcos-assessment`
- **Tools:** `/api/tools/due-date`, `/api/tools/egg-freezing`
- **Clinic Auth & Operations:** `/api/clinics/login`, `/api/clinics/register`, `/api/clinics/forgot-password`, `/api/clinics/reset-password`, `/api/clinic/leads`, `/api/clinic/settings`, `/api/clinic/widget`
- **Billing & Cron:** `/api/billing/razorpay/create-order`, `/api/billing/razorpay/consumer-order`, `/api/billing/razorpay/webhook`, `/api/cron/reset-usage`, `/api/packages`
- **Leads & Forms:** `/api/leads`, `/api/book-appointment`, `/api/contact`, `/api/demo-request`, `/api/subscribe`, `/api/analytics/track`
- **Superadmin:** `/api/superadmin/*` (analytics, blogs, clinics, leads, packages, plan-limits, seo, session, settings, subscribers, upload)

---

## 4. Existing Known Issues & Observations

1. **Fabricated Metrics on Consumer Pages:** `landing/src/app/tools/page.js` displays unverified user counts (`18,500+`, `24,000+`, etc.) and 5-star ratings on every tool card.
2. **Mixed Consumer/B2B Positioning:** `Navbar.js`, `Footer.js`, `ClientHome.js`, `page.js` metadata, and `about/page.js` promote IVF CRM, Clinic Portal, and Clinic Login directly to consumers.
3. **Unverified CRM Claims:** `crm/page.js` and `ClientHome.js` include unverified claims (`35% Increased Conversion`, `20h Saved Weekly`, `98% Patient Retention`, `HIPAA Compliant`).
4. **Design System Mismatch:** `landing/DESIGN.md` defines a cool navy/blue corporate palette while `globals.css` has partial sage/blush tokens and `ClientHome.js` / `Navbar.js` use bright pink/rose gradients (`#ec4899`, `#f43f5e`).

---

## 5. Critical Regression Checklist

All items below must remain functional and unmodified in scoring/business logic during Phase 1:

### Consumer Routes & Calculators
- [ ] `/fertility-assessment` loads, accepts inputs, calls `POST /api/assess`, and renders report
- [ ] `/pcos-assessment` loads, accepts inputs, calls `POST /api/pcos-assessment`, and renders report
- [ ] `/pcos-assessment/sample` and `/sample-report` render illustrative reports
- [ ] `/tools` renders all 7 tools with working links
- [ ] `/tools/period-calculator` calculates next period, ovulation, and fertile window
- [ ] `/tools/ovulation-calculator` calculates fertile window
- [ ] `/tools/due-date-calculator` supports Natural, IUI, and IVF inputs
- [ ] `/tools/egg-freezing-planner` calculates timeline and generates PDF
- [ ] `/tools/bmi-calculator` calculates BMI and renders guidance
- [ ] `/blog` and `/blog/[slug]` render published posts
- [ ] `/about` and `/contact` render and submit contact form

### Clinic & Widget Routes
- [ ] `/crm` remains accessible without redirect
- [ ] `/clinic/login` and `/clinic/register` render and call `/api/clinics/login` & `/api/clinics/register`
- [ ] `/clinic` dashboard, `/clinic/settings`, `/clinic/billing`, `/clinic/widget` remain intact inside `clinic/layout.js`
- [ ] `/widget` and `public/fertility-widget.js` remain untouched

---

## 6. Environmental Dependencies

- **Supabase (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`):** Required at runtime for `/blog`, `/blog/[slug]`, `/api/clinic/*`, `/api/clinics/*`, `/api/assess`, `/api/leads`, `/api/superadmin/*`, and dynamic SEO metadata (`src/lib/seo.js`).
- **Razorpay (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`):** Required for `/clinic/billing` and `/api/billing/razorpay/*`.
- **Email / Analytics (`RESEND_API_KEY`, `NEXT_PUBLIC_GTM_ID`, `NEXT_PUBLIC_META_PIXEL_ID`):** Required for transactional emails and tracking scripts.
- **Sandbox Note (Windows):** `next build` requires running outside the sandbox (`EPERM` on `.next` directory creation inside sandbox).
