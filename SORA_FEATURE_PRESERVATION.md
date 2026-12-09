# SORA Fertility — Feature Preservation Report

All existing clinical logic, API contracts, database schemas, authentication flows, payment integrations, and clinic software **must be preserved without breaking changes** during the UI/UX redesign.

---

## 1. Tech Stack & Runtime Dependencies (`landing/package.json`)

- **Framework:** Next.js `16.2.6` (App Router, `serverExternalPackages: ['pdfkit']`, `eslint.ignoreDuringBuilds: true`)
- **UI Runtime:** React `19.2.4`, React DOM `19.2.4`
- **Styling:** Tailwind CSS `^4` (`@tailwindcss/postcss: ^4`) + CSS Modules (`*.module.css`) + `globals.css`
- **Icons & UI Utilities:** `lucide-react` (`^1.17.0`), `react-hot-toast` (`^2.6.0`), `react-hook-form` (`^7.78.0`)
- **Rich Text & Content:** `@tiptap/react` (`^3.26.1`), `@tiptap/starter-kit`, `@tiptap/extension-image`, `@tiptap/extension-link`, `@tiptap/extension-text-align`, `react-markdown` (`^10.1.0`), `remark-gfm` (`^4.0.1`)
- **Charts & PDF Export:** `recharts` (`^3.8.1`), `jspdf` (`^4.2.1`), `html2canvas` (`^1.4.1`), `pdfkit` (`^0.19.0`)
- **Backend / Integrations:** `@supabase/supabase-js` (`^2.106.2`), `razorpay` (`^2.9.6`), `bcryptjs` (`^3.0.3`), `joi` (`^18.2.1`), `nodemailer` (`^8.0.8`), `resend` (`^6.12.4`)

---

## 2. Clinical & Assessment Logic (DO NOT ALTER)

| Module / Component | Location | Preserved Behavior |
|---|---|---|
| Fertility Risk Scoring | `src/app/lib/fertilityAssessment.js`, `POST /api/assess` | 28+ risk factor classifications (`green` / `amber` / `red`), ovarian reserve logic (`AMH_PMOL_PER_NG = 7.14`), urgency categorization, clinical triggers. |
| Fertility Quiz Wizard | `src/app/components/QuizWizard.js` | Multi-step questionnaire state, conditional branching, lead capture (`POST /api/leads`), Basic vs. Premium report gating, clinic white-label support. |
| PCOS Assessment & Scoring | `src/app/pcos-assessment/PcosWizard.js`, `POST /api/pcos-assessment` | Rotterdam-aligned symptom & metabolic assessment steps, scoring payload, and `PcosReportTemplate` rendering. |
| PDF Generation | `src/app/lib/pdfGenerator.js`, `src/app/lib/eggFreezingPdfGenerator.js`, `PremiumReportTemplate.js` | Multi-page A4 (`794x1123`) `html2canvas` + `jspdf` export, print media overrides (`@media print` in `globals.css`), and server-side `pdfkit` usage. |
| Free Calculators | `src/app/tools/*/page.js`, `/api/tools/due-date`, `/api/tools/egg-freezing` | Ovulation luteal-phase math, period projections, natural/IUI/IVF due-date API, egg-freezing API & PDF summary, metric/imperial BMI math. |

---

## 3. Authentication, Authorization & Middleware

| Domain | Mechanism | Preserved Behavior |
|---|---|---|
| Consumer Auth (`/my-account/*`, `/my-journey/*`) | `src/proxy.js`, `src/lib/consumer-auth.js`, `/api/my-account/*` | Cookie-based session (`sora_consumer_at`, `sora_consumer_rt`), `?next=` redirect preservation, email confirmation (`/my-account/confirm`), password reset flow. |
| Clinic Auth (`/clinic/*`) | `/api/clinics/login` (POST/DELETE), `/api/clinics/register`, `forgot-password`, `reset-password` | Clinic session cookies, domain allowlists, trial/plan status enforcement. |
| Superadmin Auth (`/superadmin/*`) | `src/app/lib/superadminAuth.js`, `/api/superadmin/session` | Password-authenticated admin session and `src/lib/membership/admin-auth.js` for membership grants. |

---

## 4. Database Schemas & API Contracts

- **Supabase Migrations (`landing/supabase/` & `landing/supabase_migrations.sql`):**
  - Core: `seo_settings`, `blog_posts`, `leads`, `sora_events`
  - Clinic Registry: `clinic_registry.sql`
  - Consumer Commerce: `phase2_consumer_commerce.sql`, `phase2_schema.sql`
  - Consumer Journey: `phase3_consumer_journey.sql`, `phase3_schema.sql` (`consumer_profiles`, `cycle_records`, `daily_journal_entries`, `medication_records`, `health_documents`, `consumer_appointments`)
  - Memberships: `phase4_memberships.sql`
- **All 56 API route handlers under `src/app/api/**`** must retain exact request/response shapes, validation (`src/lib/journey/validation.js`, `src/lib/membership/validation.js`, `joi`), and HTTP status codes.

---

## 5. Payments, Commerce & Analytics

- **Razorpay:**
  - Clinic billing: `/api/billing/razorpay/create-order`, `/api/billing/razorpay/webhook`
  - Consumer membership/orders: `/api/billing/razorpay/consumer-order`
  - Digital guides commerce: `/api/commerce/checkout`, `/api/commerce/verify`, `/api/commerce/orders/[orderRef]`, `/api/commerce/fulfillment/[orderRef]`
- **Analytics & Monetization:**
  - `src/lib/analytics.js` (`trackEvent`), `src/lib/meta-pixel.js`, `src/lib/tracking-routes.js`, `src/app/components/MarketingScripts.js`
  - `AdsterraAd.js` & `src/lib/ad-config.js` on `/blog` and `/tools/*` (desktop/mobile responsive ad slots).
- **SEO & Metadata:**
  - `src/lib/seo.js` (`buildMetadata`, `getStructuredData`), `src/app/sitemap.js`, `src/app/robots.js`.

---

## 6. Clinic Embeddable Widget

- `/widget?clinicId=...` (`src/app/widget/page.js`) and `/clinic/widget` must continue supporting iframe embedding, domain verification, `whiteLabel`, `customLogoUrl`, and `forceReportType` settings from `clinicRegistry.js`.
