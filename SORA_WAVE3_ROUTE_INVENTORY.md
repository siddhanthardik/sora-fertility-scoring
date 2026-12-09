# SORA Fertility — Wave 3 Route Inventory

This inventory covers all **remaining existing routes** in `landing/src/app/` not yet designed in Wave 1 or Wave 2. Every route was verified directly against `landing/src/app/`.

---

## Batch A — Clinic B2B Public Pages (3 Routes · 6 Screens)

| Route | File | Purpose & User / Access | Components & Dependencies | States to Cover |
|---|---|---|---|---|
| `/ivf-clinics` | `src/app/ivf-clinics/page.js`, `ClientIvfClinics.js` | Primary B2B IVF clinics landing page: capabilities, embeddable assessment workflow, clinic dashboard preview, demo request CTA. Public. | `ClinicNavbar`, `DemoModal`, `Footer`, `POST /api/demo-request` | Idle, Demo Modal Open, Demo Submit Loading/Success/Error |
| `/crm` | `src/app/crm/page.js` | Sora CRM product landing page: lead funnel, clinical operations, billing/compliance pillars, patient portal preview. Public. | `ClinicNavbar`, `DemoModal`, `Footer`, `POST /api/demo-request` | Idle, Demo Modal Open, Demo Submit Loading/Success/Error |
| `/widget` | `src/app/widget/page.js` | Embeddable clinic fertility assessment iframe (`?clinicId=...`) with clinic white-label / `forceReportType` / custom logo support. Public (iframe). | `QuizWizard`, `getClinic(clinicId)` (`clinicRegistry.js`), `POST /api/leads`, `POST /api/assess` | Active Quiz Step, White-Label Header, Basic/Premium Report Output, Invalid/Fallback Clinic |

---

## Batch B — Clinic Portal & Clinic Auth (8 Routes · 16 Screens)

| Route | File | Purpose & User / Access | Components & Dependencies | States to Cover |
|---|---|---|---|---|
| `/clinic/login` | `src/app/clinic/login/page.js` | Clinic staff/owner sign-in. Public (bypasses `clinic/layout.js` sidebar). | `POST /api/clinics/login` | Idle, Loading, Invalid Credentials Error |
| `/clinic/register` | `src/app/clinic/register/page.js` | Clinic onboarding & trial registration. Public. | `POST /api/clinics/register` | Idle, Validation Error, Trial Created |
| `/clinic/forgot-password` | `src/app/clinic/forgot-password/page.js` | Clinic password reset request. Public. | `POST /api/clinics/forgot-password` | Idle, Email Sent Confirmation, Error |
| `/clinic/reset-password` | `src/app/clinic/reset-password/page.js` | Clinic password reset completion. Public (token). | `POST /api/clinics/reset-password` | Idle, Password Updated, Invalid Token |
| `/clinic` | `src/app/clinic/page.js`, `layout.js` | Clinic Leads Dashboard: search, pagination, status updates (`new`, `contacted`, etc.), CSV/lead details inspection. Authenticated Clinic. | `clinic/layout.js` (256px sidebar), `LeadDetailsModal`, `GET/PATCH /api/clinic/leads`, `GET /api/clinic/settings` | Loading, Populated Table, Empty Leads, Search Empty, Modal Open |
| `/clinic/widget` | `src/app/clinic/widget/page.js` | Widget embed HTML snippet generator & allowed domains configuration. Authenticated Clinic. | `clinic/layout.js`, `GET/POST /api/clinic/widget` | Loading, Snippet Copy Success, Domain Validation Error |
| `/clinic/billing` | `src/app/clinic/billing/page.js` | Clinic subscription packages & Razorpay order initiation (no fake live payment). Authenticated Clinic. | `clinic/layout.js`, `GET /api/clinic/settings`, `GET /api/packages`, `POST /api/billing/razorpay/create-order` | Loading, Current Plan Banner, Package Comparison, Deferred/Error |
| `/clinic/settings` | `src/app/clinic/settings/page.js` | Clinic profile, notification email, and white-label report settings. Authenticated Clinic. | `clinic/layout.js`, `GET/POST /api/clinic/settings` | Loading, Saved Confirmation, Error |

---

## Batch C — Supporting Public Pages (6 Routes · 12 Screens + Auth Callback Note)

| Route | File | Purpose & User / Access | Components & Dependencies | States to Cover |
|---|---|---|---|---|
| `/about` | `src/app/about/page.js` | SORA mission, core principles, medical boundaries, CTA to free tools & contact. Public. | `Navbar`, `Footer` | Static editorial |
| `/contact` | `src/app/contact/page.js` | Consumer & general support contact form. Public. | `Navbar`, `Footer`, `POST /api/contact` | Idle, Loading, Sent Confirmation, Error |
| `/book-appointment` | `src/app/book-appointment/page.js` | Consultation / appointment inquiry booking form. Public. | `Navbar`, `Footer`, `POST /api/book-appointment` | Idle, Loading, Confirmation, Error |
| `/privacy-policy` | `src/app/privacy-policy/page.js` | Legal privacy policy. Public. | `Navbar`, `Footer` | Long-form legal reading |
| `/terms-of-service` | `src/app/terms-of-service/page.js` | Legal terms of service. Public. | `Navbar`, `Footer` | Long-form legal reading |
| `/cookie-policy` | `src/app/cookie-policy/page.js` | Legal cookie policy. Public. | `Navbar`, `Footer` | Long-form legal reading |
| *Note: `/my-account/confirm`* | `src/app/my-account/confirm/page.js` | Consumer email confirmation callback handler (redirects to `/my-account/login?confirmed=1`). | `my-account/layout.js`, `POST /api/my-account/confirm` | Verifying, Confirmed, Invalid/Expired Token |

---

## Batch D — Admin Dashboard & Management (2 Routes · Multi-View Operational Design)

| Route | File | Purpose & User / Access | Components & Dependencies | States to Cover |
|---|---|---|---|---|
| `/superadmin` | `src/app/superadmin/page.js` | Platform superadmin console: password gate + Clinic Registry, Plan Limits, Packages, SEO, Blog CMS (`RichTextEditor`), Analytics, Subscribers, Leads (`SuperadminLeads`), Settings. Authenticated Superadmin. | `RichTextEditor`, `SuperadminLeads`, `/api/superadmin/*` (session, clinics, clinics/update, plan-limits, packages, seo, blogs, analytics, subscribers, settings, upload) | Unauthenticated Login Gate, Active Management Tabs, Edit Modals, Empty/Error |
| `/superadmin/memberships` | `src/app/superadmin/memberships/page.js` | Consumer SORA+ membership plan configuration & manual server-side access grants by email. Authenticated Superadmin. | `/api/superadmin/session`, `/api/superadmin/memberships/plans`, `/api/superadmin/memberships/grants` | Unauthenticated Gate, Plans Table, Email Grant Lookup, Grant/Revoke States |
