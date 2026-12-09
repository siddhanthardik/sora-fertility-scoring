# SORA Fertility — Route Inventory

**Application Root:** `landing/` (`package.json` name: `landing`, Next.js `16.2.6` App Router, React `19.2.4`, Tailwind CSS `^4`).  
**Middleware / Proxy:** `landing/src/proxy.js` protects `/my-journey/:path*` by checking `sora_consumer_at` / `sora_consumer_rt` cookies and redirecting unauthenticated users to `/my-account/login?next=...`.

---

## 1. Public Website Pages

| Route | File | Purpose & Functionality | Key Components | Data Dependencies | Redesign Priority |
|---|---|---|---|---|---|
| `/` | `src/app/page.js`, `src/app/ClientHome.js` | Consumer homepage: hero, 4 core offerings, free tools showcase, private journey preview, featured blog posts, clinic link | `Navbar`, `Footer` | Supabase `blog_posts` (top 3 published), `buildMetadata`, `getStructuredData` (`src/lib/seo.js`) | **P0 (Critical)** |
| `/about` | `src/app/about/page.js` | Mission, core principles, medical boundaries, CTA to tools & contact | `Navbar`, `Footer` | Static | **P2 (Medium)** |
| `/contact` | `src/app/contact/page.js` | Consumer & general support contact form | `Navbar`, `Footer` | `POST /api/contact` | **P2 (Medium)** |
| `/blog` | `src/app/blog/page.js` | Reproductive-health article index with category filtering (e.g. `?category=PCOS`) | `Navbar`, `Footer`, `SubscribeForm`, `AdsterraAd` | Supabase `blog_posts` | **P1 (High)** |
| `/blog/[slug]` | `src/app/blog/[slug]/page.js` | Dynamic article reader with dynamic OG metadata, related tool CTA, social share | `Navbar`, `Footer`, `SubscribeForm`, `SocialShare`, `AdsterraAd` | Supabase `blog_posts` by `slug` | **P1 (High)** |
| `/book-appointment` | `src/app/book-appointment/page.js` | Appointment request booking form | `Navbar`, `Footer` | `POST /api/book-appointment` | **P2 (Medium)** |
| `/privacy-policy` | `src/app/privacy-policy/page.js` | Legal privacy policy | `Navbar`, `Footer` | Static | **P3 (Low)** |
| `/terms-of-service` | `src/app/terms-of-service/page.js` | Legal terms of service | `Navbar`, `Footer` | Static | **P3 (Low)** |
| `/cookie-policy` | `src/app/cookie-policy/page.js` | Legal cookie policy | `Navbar`, `Footer` | Static | **P3 (Low)** |

---

## 2. Fertility & PCOS Assessment Pages + Result / Report Pages

| Route | File | Purpose & Functionality | Key Components | Data Dependencies | Redesign Priority |
|---|---|---|---|---|---|
| `/fertility-assessment` | `src/app/fertility-assessment/page.js`, `ClientAssessment.js` | Multi-step fertility risk awareness check & inline result report (Basic + Premium PDF) | `Navbar`, `Footer`, `QuizWizard`, `PremiumReportTemplate` | `POST /api/leads`, `POST /api/assess`, `src/app/lib/fertilityAssessment.js`, `src/app/lib/pdfGenerator.js`, `src/lib/analytics.js` | **P0 (Critical)** |
| `/sample-report` | `src/app/sample-report/page.js` | Interactive preview & PDF export of a sample Premium Fertility Report | `PremiumReportTemplate` (no `Navbar`/`Footer` currently) | `html2canvas`, `jspdf`, mock clinical fixture | **P1 (High)** |
| `/pcos-assessment` | `src/app/pcos-assessment/page.js`, `ClientPcosAssessment.js` | Multi-step PCOS symptom awareness assessment & inline result report | `Navbar`, `Footer`, `PcosWizard`, `PcosReportTemplate` | `POST /api/pcos-assessment`, `src/lib/analytics.js` | **P0 (Critical)** |
| `/pcos-assessment/sample` | `src/app/pcos-assessment/sample/page.js` | Sample PCOS assessment report preview | `PcosReportTemplate` | Mock PCOS fixture | **P1 (High)** |
| `/widget` | `src/app/widget/page.js` | Embeddable clinic assessment widget (`?clinicId=...`) with clinic white-label/report settings | `QuizWizard` | `getClinic(clinicId)` (`src/app/lib/clinicRegistry.js`) | **P1 (High)** |

---

## 3. Free Fertility Planning Tools

| Route | File | Purpose & Functionality | Key Components | Data Dependencies | Redesign Priority |
|---|---|---|---|---|---|
| `/tools` | `src/app/tools/page.js` | Tools hub listing all free calculators and assessments | `Navbar`, `Footer`, `AdsterraAd` | `src/lib/analytics.js` | **P1 (High)** |
| `/tools/period-calculator` | `src/app/tools/period-calculator/page.js`, `layout.js` | Next period & cycle window estimator | `Navbar`, `Footer`, `AdsterraAd` | Client-side calculation, `analytics.js` | **P1 (High)** |
| `/tools/ovulation-calculator` | `src/app/tools/ovulation-calculator/page.js` | Fertile window & ovulation day estimator | `Navbar`, `Footer`, `AdsterraAd` | Client-side calculation, `analytics.js` | **P1 (High)** |
| `/tools/due-date-calculator` | `src/app/tools/due-date-calculator/page.js`, `layout.js` | Pregnancy milestone & due date calculator (Natural, IUI, IVF) | `Navbar`, `Footer`, `AdsterraAd` | `POST /api/tools/due-date`, `analytics.js` | **P1 (High)** |
| `/tools/egg-freezing-planner` | `src/app/tools/egg-freezing-planner/page.js`, `layout.js` | Age-based egg-freezing planner with optional PDF summary | `Navbar`, `Footer`, `AdsterraAd` | `POST /api/tools/egg-freezing`, `eggFreezingPdfGenerator.js`, `analytics.js` | **P1 (High)** |
| `/tools/bmi-calculator` | `src/app/tools/bmi-calculator/page.js`, `layout.js` | Metric/Imperial BMI calculator with fertility context | `Navbar`, `Footer`, `AdsterraAd` | Client-side calculation, `analytics.js` | **P1 (High)** |

---

## 4. Digital Fertility Journal (`/my-journey/*` — Authenticated Consumer Portal)

Protected by `src/proxy.js` (`sora_consumer_at` / `sora_consumer_rt`) and wrapped in `src/app/my-journey/layout.js` + `JourneyShell.js`.

| Route | File | Purpose & Functionality | Key Components | Data Dependencies | Redesign Priority |
|---|---|---|---|---|---|
| `/my-journey` | `src/app/my-journey/page.js` | Private dashboard overview: greeting, recent cycles, journal, meds, docs, appointments, timeline | `JourneyShell` | Supabase SSR (`consumer_profiles`, `cycle_records`, `daily_journal_entries`, `medication_records`, `health_documents`, `consumer_appointments`) | **P0 (Critical)** |
| `/my-journey/cycle` | `src/app/my-journey/cycle/page.js` | Log & delete period/cycle records | `JourneyShell` | `GET/POST/DELETE /api/my-journey/cycle` | **P0 (Critical)** |
| `/my-journey/journal` | `src/app/my-journey/journal/page.js` | Daily fertility & symptom journal entries | `JourneyShell` | `GET/POST/DELETE /api/my-journey/journal` | **P0 (Critical)** |
| `/my-journey/medications` | `src/app/my-journey/medications/page.js` | Medication & supplement tracking | `JourneyShell` | `GET/POST/PATCH/DELETE /api/my-journey/medications` | **P1 (High)** |
| `/my-journey/reports` | `src/app/my-journey/reports/page.js` | Private health document vault (upload, download, delete) | `JourneyShell` | `GET/POST/DELETE /api/my-journey/documents`, `GET /api/my-journey/documents/[id]/download` | **P1 (High)** |
| `/my-journey/appointments` | `src/app/my-journey/appointments/page.js` | Clinical appointment tracker | `JourneyShell` | `GET/POST/PATCH/DELETE /api/my-journey/appointments` | **P1 (High)** |
| `/my-journey/timeline` | `src/app/my-journey/timeline/page.js` | Unified chronological fertility timeline | `JourneyShell` | `buildJourneyTimeline` (`src/lib/journey/validation.js`) | **P1 (High)** |
| `/my-journey/membership` | `src/app/my-journey/membership/page.js` | Consumer membership status, free vs. SORA+ content, premium insights | `JourneyShell` | `/api/membership/overview`, `/api/membership/content`, `/api/my-journey/premium-insights` | **P1 (High)** |
| `/my-journey/settings` | `src/app/my-journey/settings/page.js` | Profile settings, account controls, full data export | `JourneyShell` | `GET/PATCH /api/my-journey/profile`, `/api/my-journey/account`, `GET /api/my-journey/export` | **P2 (Medium)** |

---

## 5. Consumer Authentication & Account Pages (`/my-account/*`)

Wrapped in `src/app/my-account/layout.js` (`Navbar` + `Footer`, `noindex, nofollow`).

| Route | File | Purpose & Functionality | Data Dependencies | Redesign Priority |
|---|---|---|---|---|
| `/my-account/login` | `src/app/my-account/login/page.js` | Consumer sign-in with `?next=` redirect support | `POST /api/my-account/login` | **P0 (Critical)** |
| `/my-account/register` | `src/app/my-account/register/page.js` | Consumer account registration | `POST /api/my-account/register` | **P0 (Critical)** |
| `/my-account/confirm` | `src/app/my-account/confirm/page.js` | Email confirmation callback handler | `POST /api/my-account/confirm` | **P1 (High)** |
| `/my-account/forgot-password` | `src/app/my-account/forgot-password/page.js` | Password reset request | `POST /api/my-account/forgot-password` | **P2 (Medium)** |
| `/my-account/reset-password` | `src/app/my-account/reset-password/page.js` | Set new password from reset token | `POST /api/my-account/reset-password` | **P2 (Medium)** |

---

## 6. Pricing, Membership, Products & Checkout Pages

| Route | File | Purpose & Functionality | Key Components | Data Dependencies | Redesign Priority |
|---|---|---|---|---|---|
| `/membership` | `src/app/membership/page.js` | SORA Free vs. SORA+ Membership overview & status banner | `Navbar`, `Footer` | `getActiveMembershipPlans`, `getConsumerMembershipState` | **P1 (High)** |
| `/membership/plans` | `src/app/membership/plans/page.js` | Plan comparison & access rules | `Navbar`, `Footer` | `getActiveMembershipPlans` | **P1 (High)** |
| `/products` | `src/app/products/page.js`, `ClientProducts.js` | Digital Guides storefront catalog | `Navbar`, `Footer` | `src/lib/commerce/catalog.js` | **P1 (High)** |
| `/products/[slug]` | `src/app/products/[slug]/page.js` | Digital product detail page with deliverables list & checkout link | `Navbar`, `Footer` | `getPublishedProductBySlug(slug)` | **P1 (High)** |
| `/checkout` | `src/app/checkout/page.js`, `ClientCheckout.js` | Razorpay digital product checkout | `Navbar`, `Footer` | `POST /api/commerce/checkout`, `POST /api/commerce/verify`, Razorpay Checkout script | **P1 (High)** |
| `/order/success` | `src/app/order/success/page.js` | Order confirmation & digital fulfillment download | `Navbar`, `Footer` | `GET /api/commerce/orders/[orderRef]`, `GET /api/commerce/fulfillment/[orderRef]` | **P1 (High)** |
| `/order/failed` | `src/app/order/failed/page.js` | Payment failure / retry guidance | `Navbar`, `Footer` | Static / query params | **P2 (Medium)** |

---

## 7. Clinic Landing Pages, Portal & Dashboard (`/crm`, `/ivf-clinics`, `/clinic/*`)

| Route | File | Purpose & Functionality | Key Components | Data Dependencies | Redesign Priority |
|---|---|---|---|---|---|
| `/crm` | `src/app/crm/page.js` | B2B Sora CRM product landing page | `ClinicNavbar`, `Footer`, `DemoModal` | `POST /api/demo-request` | **P2 (Medium)** |
| `/ivf-clinics` | `src/app/ivf-clinics/page.js`, `ClientIvfClinics.js` | B2B IVF clinics overview & capabilities page | `ClinicNavbar`, `DemoModal` | `POST /api/demo-request` | **P2 (Medium)** |
| `/clinic/login` | `src/app/clinic/login/page.js` | Clinic portal sign-in | Auth-only (bypasses `clinic/layout.js` sidebar) | `POST /api/clinics/login` | **P2 (Medium)** |
| `/clinic/register` | `src/app/clinic/register/page.js` | Clinic onboarding & registration | Auth-only | `POST /api/clinics/register` | **P2 (Medium)** |
| `/clinic/forgot-password` | `src/app/clinic/forgot-password/page.js` | Clinic password reset request | Auth-only | `POST /api/clinics/forgot-password` | **P3 (Low)** |
| `/clinic/reset-password` | `src/app/clinic/reset-password/page.js` | Clinic password reset completion | Auth-only | `POST /api/clinics/reset-password` | **P3 (Low)** |
| `/clinic` | `src/app/clinic/page.js`, `layout.js` | Clinic Leads Dashboard (search, paginate, status update, lead modal) | `clinic/layout.js`, `LeadDetailsModal` | `GET/PATCH /api/clinic/leads`, `GET /api/clinic/settings` | **P2 (Medium)** |
| `/clinic/widget` | `src/app/clinic/widget/page.js` | Embeddable widget snippet & domain configuration | `clinic/layout.js` | `GET/POST /api/clinic/widget` | **P2 (Medium)** |
| `/clinic/billing` | `src/app/clinic/billing/page.js` | Clinic subscription packages & Razorpay billing | `clinic/layout.js` | `GET /api/clinic/settings`, `GET /api/packages`, `POST /api/billing/razorpay/create-order` | **P2 (Medium)** |
| `/clinic/settings` | `src/app/clinic/settings/page.js` | Clinic profile & notification settings | `clinic/layout.js` | `GET/POST /api/clinic/settings` | **P3 (Low)** |

---

## 8. Admin & Superadmin Pages (`/superadmin/*`)

| Route | File | Purpose & Functionality | Key Components | Data Dependencies | Redesign Priority |
|---|---|---|---|---|---|
| `/superadmin` | `src/app/superadmin/page.js` | Monolithic (1,620-line) admin console: clinic registry, plan limits, packages, SEO, blog CMS (`RichTextEditor`), analytics, subscribers, leads | `RichTextEditor`, `SuperadminLeads` | `/api/superadmin/*` (session, clinics, plan-limits, packages, seo, blogs, analytics, subscribers, settings, upload) | **P3 (Low — visual polish & modularization)** |
| `/superadmin/memberships` | `src/app/superadmin/memberships/page.js` | Membership plans & consumer grant management | Standalone admin view | `/api/superadmin/session`, `/api/superadmin/memberships/plans`, `/api/superadmin/memberships/grants` | **P3 (Low)** |
