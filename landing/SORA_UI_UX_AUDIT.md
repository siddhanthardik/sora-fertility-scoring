# SORA Fertility — UI/UX Audit & Complete Route Inventory

**Branch:** `restructure/sora-consumer-platform`  
**Application:** `landing/` (Next.js 16, React 19, Tailwind CSS 4)  
**Date:** 2026-12-04  

---

## 1. Complete Discovered Route Inventory (53 Pages)

### A. Public Website
- `/` (`src/app/page.js`) — Consumer homepage
- `/about` (`src/app/about/page.js`) — About SORA Fertility
- `/blog` (`src/app/blog/page.js`) — Fertility & PCOS learning index
- `/blog/[slug]` (`src/app/blog/[slug]/page.js`) — Individual article reader
- `/book-appointment` (`src/app/book-appointment/page.js`) — Appointment inquiry page
- `/contact` (`src/app/contact/page.js`) — Contact page
- `/cookie-policy` (`src/app/cookie-policy/page.js`) — Cookie policy
- `/privacy-policy` (`src/app/privacy-policy/page.js`) — Privacy policy
- `/terms-of-service` (`src/app/terms-of-service/page.js`) — Terms of service
- `/ivf-clinics` (`src/app/ivf-clinics/page.js`) — B2B clinic platform page (separate B2B context)
- `/crm` (`src/app/crm/page.js`) — Legacy/B2B CRM landing page
- `/widget` (`src/app/widget/page.js`) — Embeddable clinic assessment widget

### B. Fertility Tools, Assessments & Reports
- `/tools` (`src/app/tools/page.js`) — Free fertility tools hub
- `/tools/ovulation-calculator` (`src/app/tools/ovulation-calculator/page.js`) — Ovulation & fertile window calculator
- `/tools/period-calculator` (`src/app/tools/period-calculator/page.js`) — Period & cycle predictor
- `/tools/due-date-calculator` (`src/app/tools/due-date-calculator/page.js`) — Pregnancy due date calculator
- `/tools/egg-freezing-planner` (`src/app/tools/egg-freezing-planner/page.js`) — Egg freezing planner
- `/tools/bmi-calculator` (`src/app/tools/bmi-calculator/page.js`) — Fertility BMI calculator
- `/fertility-assessment` (`src/app/fertility-assessment/page.js`) — Interactive fertility awareness assessment (`QuizWizard`)
- `/sample-report` (`src/app/sample-report/page.js`) — Sample fertility awareness report (`PremiumReportTemplate`)
- `/pcos-assessment` (`src/app/pcos-assessment/page.js`) — Interactive PCOS awareness assessment (`PcosQuizWizard`)
- `/pcos-assessment/sample` (`src/app/pcos-assessment/sample/page.js`) — Sample PCOS report (`PcosReportTemplate`)

### C. Consumer Authentication
- `/my-account/login` (`src/app/my-account/login/page.js`)
- `/my-account/register` (`src/app/my-account/register/page.js`)
- `/my-account/forgot-password` (`src/app/my-account/forgot-password/page.js`)
- `/my-account/reset-password` (`src/app/my-account/reset-password/page.js`)
- `/my-account/confirm` (`src/app/my-account/confirm/page.js`)

### D. Authenticated My Journey Workspace
- `/my-journey` (`src/app/my-journey/page.js`) — Overview dashboard
- `/my-journey/cycle` (`src/app/my-journey/cycle/page.js`) — Cycle records & calendar
- `/my-journey/journal` (`src/app/my-journey/journal/page.js`) — Daily journal check-ins
- `/my-journey/medications` (`src/app/my-journey/medications/page.js`) — Personal medication log
- `/my-journey/reports` (`src/app/my-journey/reports/page.js`) — Private document vault
- `/my-journey/appointments` (`src/app/my-journey/appointments/page.js`) — Appointments log
- `/my-journey/timeline` (`src/app/my-journey/timeline/page.js`) — Chronological timeline
- `/my-journey/membership` (`src/app/my-journey/membership/page.js`) — Member status, insights & guides
- `/my-journey/settings` (`src/app/my-journey/settings/page.js`) — Profile, export & account deletion

### E. Membership & Consumer Commerce
- `/membership` (`src/app/membership/page.js`) — Membership overview
- `/membership/plans` (`src/app/membership/plans/page.js`) — Plans & access rules comparison
- `/products` (`src/app/products/page.js`) — Digital guides & programmes catalog
- `/products/[slug]` (`src/app/products/[slug]/page.js`) — Digital product detail page
- `/checkout` (`src/app/checkout/page.js`) — Checkout page
- `/order/success` (`src/app/order/success/page.js`) — Order confirmation & download access
- `/order/failed` (`src/app/order/failed/page.js`) — Order failure page

### F. Administration & B2B Clinic Portal (Preserved Functionality)
- `/superadmin` (`src/app/superadmin/page.js`) — Platform superadmin console
- `/superadmin/memberships` (`src/app/superadmin/memberships/page.js`) — Membership & entitlement admin console
- `/clinic`, `/clinic/login`, `/clinic/register`, `/clinic/forgot-password`, `/clinic/reset-password`, `/clinic/settings`, `/clinic/billing`, `/clinic/widget` — B2B clinic portal

---

## 2. Key UI/UX Defects Identified

1. **Overuse of Capsule/Pill Shapes (`9999px` / `999px` / `50px`):**
   - Primary buttons, secondary buttons, nav CTAs (`Navbar.module.css`), hero CTAs (`page.module.css`), membership buttons (`membership.module.css`), product buttons (`products.module.css`), and quiz controls (`QuizWizard.module.css`) overuse `9999px` / `999px` capsule geometry, flattening visual hierarchy between actions and status tags.
2. **Repetitive Card Grids & Boxed Prose:**
   - Homepage sections, tools hub, and My Journey pages rely heavily on uniform white rounded boxes with shadows instead of editorial spacing, hairline dividers, and varied section rhythms.
3. **Inconsistent Button Heights, Focus States & Form Controls:**
   - Buttons vary across CSS modules (`padding`, `border-radius`, `font-size`) without a unified `:focus-visible` ring token or consistent `40px`/`44px` control height.
4. **My Journey Workspace Polish:**
   - `/my-journey/membership` and `/my-journey` overview can present clearer health-workspace hierarchy (structured editorial overview, clean tables/lists, calm empty states, and restrained privacy indicators).
5. **Superadmin Memberships Visual Consistency:**
   - `/superadmin/memberships` currently uses inline styles instead of structured CSS module styling matching SORA's design system.
