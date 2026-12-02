# SORA Consumer Platform Restructuring Specification

**Status:** Approved direction / implementation blueprint  
**Branch:** `restructure/sora-consumer-platform`  
**Base:** `main` at `1b1fc49b40a0ed87d370a1f4854ae9fcb7362b95`  
**Application:** `landing/` — Next.js 16.2.6, React 19.2.4, Supabase, Razorpay  
**Product decisions:** Warm clinical visual identity; hybrid free + paid model; free basic consumer account with paid advanced features.

This document is a plan, not a claim that the application has already been redesigned. Existing production behavior must be preserved until the replacement has passed regression tests.

---

## 1. Business architecture

SORA becomes a consumer-first reproductive-health companion. The consumer website should explain the following four offerings:

1. **Fertility Journey** — trying-to-conceive education, fertility assessment, personal journal, cycle history and appointment preparation.
2. **PCOS & Hormonal Health** — PCOS assessment, symptom education, cycle observations and learning resources.
3. **Fertility Planning** — period and ovulation estimates, egg-freezing education/planner, BMI calculator and due-date calculator.
4. **SORA Learning & Membership** — one-time digital guides/programmes, expert-led learning and a recurring membership.

The IVF clinic CRM remains a distinct B2B product. It gets its own public sales page at `/ivf-clinics`, separate navigation and sales funnel. It must not appear as a CRM promotion, clinic portal or lead-management section on the consumer homepage.

### Commercial model

- **Free public access:** calculators, educational pages and public assessments where currently supported.
- **Free consumer account:** save basic cycle records and daily journal entries; access the basic personal journey dashboard.
- **One-time purchases:** digital guides and structured learning products, delivered through authenticated entitlements after verified payment.
- **Paid membership:** advanced tracking views, expanded personal document organization, reminders, structured learning and member-only sessions. Exact limits, feature gates and prices are product decisions to be confirmed before implementation; do not invent them in code.
- **Clinic CRM:** separately priced B2B product with its own clinic accounts, billing, leads, settings and workflow.

Do not imply that SORA diagnoses infertility, treats PCOS, guarantees conception or replaces a fertility specialist.

---

## 2. Brand and UX direction

Use a warm clinical identity rather than the current predominantly cool corporate CRM palette.

### Visual system

- Backgrounds: warm ivory / soft cream.
- Primary surfaces: white and very light warm neutral.
- Accent: restrained muted rose.
- Supporting accent: calm sage / soft green.
- Text: deep charcoal / warm slate.
- Typography: retain a highly legible sans-serif pairing; use existing font assets where available before adding dependencies.
- Cards: quiet borders, gentle shadows, rounded corners and generous spacing.
- Photography: authentic, respectful, inclusive women/couples and calm lifestyle imagery; avoid stock-photo medical drama and exaggerated pregnancy promises.
- Mobile-first: tools, journal entry and cycle dates must be comfortable to use on a phone.

The existing `landing/DESIGN.md` is currently titled “Clinical Excellence” and defines a navy/blue corporate palette. Update it to the agreed consumer design system while keeping a separate denser design language for the clinic workspace where needed.

### Consumer navigation

Desktop and mobile navigation should be consistent:

- Fertility Journey
- PCOS
- Fertility Planning
- Free Tools
- Learn
- Shop
- My Journey / Sign in

No consumer navigation item should point to `/crm`, `/clinic`, clinic billing, clinic settings, lead management or workflow automation.

### Clinic navigation

The clinic product page at `/ivf-clinics` uses its own page-level navigation and CTA (Book a demo / Clinic login). The existing clinic application remains accessible through its existing login route. Do not put clinic login in the consumer header/footer.

---

## 3. Route-by-route page plan

### Existing public and consumer routes

| Current route | Action | Target behavior |
|---|---|---|
| `/` | Redesign | Consumer-first SORA homepage; four offering pillars; free tools; featured learning/product; membership explanation; no CRM section or clinic links. |
| `/about` | Update copy/design | Consumer reproductive-health mission, product boundaries, editorial/clinical review process and trust principles. |
| `/blog` | Preserve and redesign | Learning centre with categories: TTC, PCOS, fertility planning, treatment literacy and reproductive health. Keep CMS data source. |
| `/blog/[slug]` | Preserve and improve | Keep existing slug URLs; improve article layout, related content and medical-review metadata. |
| `/book-appointment` | Audit and reposition | Consumer appointment request flow; clearly identify whether request goes to a partner clinic or SORA support. Do not imply universal clinic availability. |
| `/contact` | Update | Consumer support/contact route; keep server-side submission and spam protection. |
| `/cookie-policy` | Review | Align policy with actual analytics, ads, pixels and consent behavior. |
| `/privacy-policy` | Rewrite before launch | Explicit consumer account, health journal, documents, analytics, advertising, retention, deletion and clinic-vs-consumer separation. Legal review required. |
| `/terms-of-service` | Rewrite before launch | Consumer tools, digital products, membership, refunds/cancellations, medical limitations and clinic-product separation. Legal review required. |
| `/sample-report` | Preserve | Keep as a clearly labelled illustrative sample; never present sample patient data as a real customer or outcome. |
| `/fertility-assessment` | Preserve core engine; redesign wrapper/funnel | Keep question/scoring/report behavior after regression tests. Clearly state risk-awareness scope and direct users to qualified clinicians. Do not silently change scoring. |
| `/pcos-assessment` | Preserve core tool; clinically review | Keep flow and report layout pending clinical review. Remove unsupported “clinical-grade”/diagnostic implications; avoid presenting its heuristic score as a validated diagnostic probability. |
| `/pcos-assessment/sample` | Preserve with disclosure | Label all information as illustrative. |
| `/tools` | Redesign | Categorized tool directory; remove invented user counts, usage claims, star ratings and review counts. Show only factual labels such as free, estimated completion time if verified, and available features. |
| `/tools/period-calculator` | Preserve | Keep existing calculation and route; improve warm-clinical UI and explanatory limitations. |
| `/tools/ovulation-calculator` | Preserve | Keep calculation; explain estimates are not confirmation of ovulation or contraception advice. |
| `/tools/due-date-calculator` | Preserve | Keep natural conception, IUI and IVF inputs; review clinical wording and date logic. |
| `/tools/egg-freezing-planner` | Preserve and reposition | Keep existing planner/PDF only as an optional educational output; avoid prescriptive age promises or guaranteed outcomes. |
| `/tools/bmi-calculator` | Preserve | Keep calculation; explain BMI limitations and avoid using it as an individual fertility diagnosis. |
| `/crm` | Separate from consumer site | Build the dedicated clinic sales experience at `/ivf-clinics`; preserve the current route during migration, then make `/crm` a permanent redirect to `/ivf-clinics` after SEO/backlink review. |
| `/ivf-clinics` | New | Dedicated clinic CRM landing page, product features, workflow screenshots, honest proof points, demo form and clinic login CTA. |
| `/clinic/*` | Preserve | Existing authenticated clinic dashboard, billing, login, registration, settings, widget and password recovery remain operational and are not repurposed as consumer pages. |
| `/superadmin` | Preserve | Internal platform operations only; no consumer marketing navigation. |
| `/widget` | Preserve and audit | Embeddable clinic assessment widget; maintain clinic-specific configuration and origin checks. |
| `/api/*` | Preserve by default; secure and separate | See API plan below. Do not rename/delete APIs during visual redesign. |

### New consumer routes

| New route | Purpose |
|---|---|
| `/fertility-journey` | Overview of the TTC journey offering, assessment and personal tools. |
| `/pcos` | PCOS and hormonal health hub; links to assessment and learning resources. |
| `/fertility-planning` | Fertility preservation and planning hub. |
| `/products` | Digital product catalogue with clear one-time vs membership labels. |
| `/products/[slug]` | Product detail, contents, intended audience, preview and purchase CTA. |
| `/membership` | Benefits, eligibility, billing frequency, cancellation and feature comparison. |
| `/my-account/login` | Consumer sign-in. |
| `/my-account/register` | Consumer registration and consent. |
| `/my-account/forgot-password` | Consumer password recovery. |
| `/my-journey` | Authenticated personal dashboard. |
| `/my-journey/cycle` | Cycle records and history. |
| `/my-journey/journal` | Daily check-ins and personal notes. |
| `/my-journey/medications` | User-entered medication records and reminder preferences; no prescribing. |
| `/my-journey/reports` | Private document vault and uploaded reports. |
| `/my-journey/appointments` | Appointment dates, provider details and personal discussion notes. |
| `/my-journey/timeline` | Chronological view of user-entered events. |
| `/my-journey/settings` | Profile, privacy, export and account deletion controls. |
| `/checkout` | Authenticated checkout for catalog products and membership. |
| `/order/success` | Payment status confirmation and access to fulfilled purchase; never trust query parameters alone. |

---

## 4. In-app-only fertility journal

The fertility journal is a private application feature. No hard-copy logbooks, printable daily forms or PDF-based data entry.

### Core free experience

- Create an account and enter a basic profile.
- Add period start/end dates and cycle notes.
- Add daily check-ins: symptoms, mood, energy and optional free-text notes.
- View previous cycle dates and journal entries.
- See a simple chronological timeline.
- Edit and delete entries.
- Export personal data and request account deletion.

### Advanced membership experience (proposed)

- More detailed cycle-history visualizations and comparisons.
- Configurable reminders for user-entered events.
- Expanded secure report/document organization.
- Appointment preparation summaries.
- Guided educational programmes and member-only learning.
- Monthly personal summaries generated from user-entered data.

Do not promise prediction accuracy that the underlying data cannot support. Cycle and ovulation estimates must be labelled estimates. Do not infer a diagnosis, recommend medication changes or independently generate treatment instructions.

### Suggested consumer data model

Use Supabase Auth as the identity source and reference `auth.users.id` for all consumer-owned records.

- `consumer_profiles`: user_id, display_name, timezone, locale, consent timestamps, created_at, updated_at.
- `cycle_records`: id, user_id, period_start, period_end, notes, source, created_at, updated_at.
- `daily_journal_entries`: id, user_id, entry_date, symptoms JSONB, mood, energy, notes, created_at, updated_at.
- `medication_records`: id, user_id, label, user-entered schedule, start/end dates, notes, reminder preferences. Store only what is needed; make clear that this is a personal record, not a prescription.
- `health_documents`: id, user_id, private storage object key, display name, document type, document date, metadata and timestamps.
- `consumer_appointments`: id, user_id, provider/clinic label, date/time, location or meeting link, notes and status.
- `consumer_timeline_events`: only if needed; prefer deriving timeline entries from the source records to avoid duplicated data.

Every consumer table must have RLS enabled. Policies must enforce `auth.uid() = user_id` for SELECT, INSERT, UPDATE and DELETE. Storage must use a private bucket with ownership-aware policies and short-lived signed URLs. Never expose the Supabase service-role key to the browser.

Do not reuse clinic `leads` or `assessments` rows for personal journal data. Do not expose consumer journal data to clinics by default. Any future patient-to-clinic sharing must be a separate, explicit, revocable consent workflow with audit records.

---

## 5. Free vs paid entitlements

| Capability | Free | Paid membership |
|---|---|---|
| Public calculators and education | Yes | Yes |
| Public assessment tools | Yes, subject to existing access rules | Yes |
| Basic consumer profile | Yes | Yes |
| Basic cycle records | Yes | Yes |
| Daily journal | Yes | Yes |
| Basic timeline | Yes | Yes |
| Advanced history and insights | Basic view | Expanded |
| Configurable reminders | Basic or limited; final limits TBD | Expanded |
| Private document organization | Basic; final storage limit TBD | Expanded |
| Guided programmes and member content | Preview/free lessons | Included |
| Expert sessions/webinars | Public previews | Member access where scheduled |

Do not implement arbitrary quotas or prices until the product owner approves the exact plan matrix. Feature gates must be enforced server-side through entitlements, not only hidden in the UI.

---

## 6. Secure digital-product and membership payments

The current `/api/billing/razorpay/consumer-order` accepts a client-supplied amount and clinicId, with a default amount of INR 1. This must not be used as the final digital-product checkout implementation.

### Target flow

1. Client submits a product/plan identifier, never a trusted price.
2. Server loads the active product/plan from the catalog and determines price, currency and tax treatment.
3. Server creates an internal pending order and Razorpay order with a unique receipt and metadata reference.
4. Client completes Razorpay checkout.
5. Server verifies payment through Razorpay signature validation.
6. Webhook validates HMAC over the exact raw body using a mandatory configured secret and constant-time comparison.
7. Webhook verifies order/payment IDs, expected amount, currency, product/plan and payment status against the internal pending order.
8. Persist webhook event IDs to make processing idempotent. Duplicate webhook delivery must not create duplicate entitlements.
9. Mark order paid and grant product entitlement or activate membership only after verified payment.
10. Handle failed, cancelled, refunded, disputed and subscription-renewal events explicitly.
11. Success page reads server-side order state; it must not unlock content based only on a URL parameter or browser callback.

### Suggested commerce tables

- `digital_products`: product slug, title, description, active status, price, currency, version and fulfilment type.
- `consumer_orders`: user_id, internal order ID, amount, currency, status, Razorpay order ID, timestamps.
- `consumer_order_items`: order_id, product_id, product version, quantity and locked price snapshot.
- `payment_events`: provider event ID (unique), payload reference/minimal required data, verification status, processed_at.
- `consumer_entitlements`: user_id, product/plan, source order, granted_at, expires_at, revoked_at.
- `membership_subscriptions`: user_id, provider subscription ID, plan, status, current period, cancellation state.

No consumer order should require a clinicId. Clinic plan billing remains separate from consumer purchases. Never use placeholder Razorpay secrets in production; fail closed when credentials are missing.

---

## 7. API-by-API change plan

| Existing API route | Plan |
|---|---|
| `POST /api/assess` | Preserve scoring and clinic/widget access contract. Add regression tests before any consumer-account integration. Review current public-demo/clinic association and make the consumer path explicit without leaking data into clinic CRM. |
| `POST /api/pcos-assessment` | Preserve response shape initially; add input validation, abuse protection and clinical review of scoring/percentile language before production claims. |
| `POST /api/analytics/track` | Strict allowlist of event names and metadata; reject health answers, journal text, lab values, document names, emails/phone and sensitive query strings. Respect analytics consent. |
| `POST /api/billing/razorpay/consumer-order` | Replace client-supplied amount/clinicId flow with catalog-based authenticated order creation. |
| `POST /api/billing/razorpay/webhook` | Verify raw-body HMAC safely; enforce idempotency and amount/currency/order matching; separate consumer order fulfillment from clinic plan upgrades. |
| `POST /api/billing/razorpay/create-order` | Preserve as clinic billing only; ensure clinic session authorization and server-side plan pricing. |
| `POST /api/book-appointment` | Preserve; validate consent and data minimization. Clarify consumer vs clinic routing. |
| `/api/clinic/*` | Preserve clinic session checks and existing behavior; regression-test login, leads, settings and widget. |
| `/api/clinics/*` | Preserve clinic registration and password recovery; do not reuse for consumer authentication. |
| `/api/leads` and `/api/superadmin/leads` | Preserve clinic lead intake and management; never write personal journal entries here. |
| `/api/superadmin/*` | Preserve internal platform functions; verify superadmin authorization on every route. |
| `/api/packages` and `/api/superadmin/packages/*` | Keep clinic packages separate from consumer products and memberships. |
| `/api/subscribe` | Review newsletter consent, deduplication and unsubscribe behavior. |
| `/api/tools/*` | Preserve calculator APIs and add input validation/regression tests as needed. |
| `/api/contact`, `/api/demo-request` | Keep consumer support and clinic demo leads separate by form intent and destination. |
| `/api/cron/reset-usage` | Preserve for clinic plan usage only. Do not apply to consumer entitlements. |

### Analytics and privacy boundary

Root `layout.js` currently loads Google Tag Manager, Meta Pixel and advertising scripts globally. Before authenticated consumer journal routes launch:

- Do not load advertising pixels/ads on `/my-journey/*`, account, checkout or document routes.
- Gate non-essential analytics on explicit consent where required.
- Send only minimal allowlisted product events.
- Never send health data, assessment responses, symptom details, report contents, medications, appointment notes or document metadata to analytics/ad networks.
- Avoid putting personal or health information in URL query strings.
- Review Adsterra/AdSense placement and suitability on sensitive health pages.

---

## 8. Clinic product separation and truthful claims

### `/ivf-clinics`

Build a new clinic-focused page using the existing CRM feature content and imagery, but review all claims before publication. Keep lead management, clinic portal, patient workflow, billing, reports and widget capabilities on this B2B page only.

The existing CRM page contains quantified claims such as 35% conversion increase, 20 hours saved weekly, 98% retention, and other benefit percentages, plus HIPAA/GDPR compliance language. These are not substantiated in the inspected codebase. Remove them unless the owner provides verifiable evidence and legal/compliance validation. Do not claim HIPAA compliance merely because encryption or access controls exist.

### Preserve clinic application

The current `/clinic` area contains the clinic dashboard and the following routes: billing, forgot-password, login, register, reset-password, settings and widget. Keep these routes, their API contracts, clinic registry, assessments and leads tables. Hide them from consumer navigation, not from authorized clinic users.

---

## 9. SEO, metadata and URL migration

- Update root metadata and homepage structured data to describe SORA as a consumer reproductive-health companion, not a unified CRM + assessment platform.
- Update `sitemap.js`: include new public consumer routes and `/ivf-clinics`; remove private/internal routes such as `/clinic`, `/superadmin`, `/widget` and authenticated account routes.
- Update `robots.js` consistently. Do not rely on robots.txt as access control.
- Keep existing assessment, tool, blog and legal URLs.
- Keep `/crm` available until `/ivf-clinics` is ready, then redirect `/crm` to `/ivf-clinics` with a permanent redirect after checking canonical URLs and backlinks.
- Do not index account, checkout, journal, report vault, clinic dashboard or superadmin pages.
- Check canonical tags, metadata, Open Graph, structured data and sitemap output after migration.

---

## 10. Implementation phases and acceptance gates

### Phase 0 — Baseline and safety
- Create a branch from current main.
- Capture route/API inventory and current behavior.
- Record current production environment variables without exposing secret values.
- Add regression checks for assessment, calculators, clinic login/dashboard, clinic leads, widget and clinic billing.
- Do not run destructive database changes.

**Gate:** Existing build and critical flows have a known baseline.

### Phase 1 — Consumer brand and information architecture
- Update design tokens and shared consumer header/footer.
- Redesign homepage and tools hub.
- Remove CRM links from consumer navbar/footer/homepage.
- Remove fabricated user counts, ratings, stars and unverified social proof across consumer surfaces.
- Add consumer pillar pages and product/membership information architecture.
- Create `/ivf-clinics` as a separate sales page.
- Preserve current CRM page until redirect is ready.

**Gate:** Mobile and desktop route review; existing assessment and tool URLs still work.

### Phase 2 — Digital product commerce
- Create catalog-driven product pages.
- Add order, payment-event and entitlement schema with RLS.
- Implement secure Razorpay order creation, webhook verification, idempotency and fulfillment.
- Add customer order history and digital delivery.
- Add refunds/cancellation and support workflow before accepting live payments.

**Gate:** Test mode payment lifecycle passes, duplicate webhooks do not duplicate access, client cannot alter price, and unauthorized users cannot access purchases.

### Phase 3 — Consumer account and personal journal
- Implement consumer auth separate from clinic auth.
- Add profile, cycle records, journal entries, appointments, medication records and private document storage.
- Add RLS, secure uploads, export and deletion.
- Keep data out of CRM leads and advertising analytics.

**Gate:** Cross-account access tests fail closed; user can read/write only their own records; deletion and export verified.

### Phase 4 — Membership and advanced features
- Add subscription plan catalog, subscription lifecycle and server-side entitlements.
- Gate advanced features using entitlements.
- Add learning library, reminders and member sessions.
- Add renewal, cancellation, payment-failure and refund handling.

**Gate:** Full membership lifecycle passes in Razorpay test mode.

### Phase 5 — Release and SEO migration
- Run full build, lint and route smoke tests.
- Test production-like Supabase RLS and storage policies.
- Verify payment webhooks and environment configuration.
- Deploy to staging first, then release in a controlled window.
- Monitor errors and rollback readiness.
- Redirect `/crm` only after the clinic page is ready.

---

## 11. Test plan

### Consumer
- Anonymous access to all intended free tools.
- Assessment start, submit, result and report regression.
- PCOS assessment start, submit and report regression.
- Account registration, login, logout, password recovery.
- Cycle entry create/edit/delete and timezone boundaries.
- Journal create/edit/delete and date ordering.
- Appointment and medication record CRUD.
- Document upload, signed download URL expiry and deletion.
- Export and account deletion.

### Commerce
- Invalid product ID rejected.
- Client-supplied amount ignored/rejected.
- Missing Razorpay credentials fail closed.
- Correct signature accepted; incorrect signature rejected.
- Wrong amount/currency/order association rejected.
- Duplicate webhook event is idempotent.
- Payment failure does not grant access.
- Captured payment grants exactly one entitlement.
- Refund/reversal revokes or updates access according to policy.
- Clinic plan billing does not affect consumer entitlements.

### Clinic regression
- Clinic login and logout.
- Clinic registration/password recovery.
- Dashboard loads only for authenticated clinic.
- Leads list/status updates and report access.
- Clinic settings and widget configuration.
- Widget origin/token validation.
- Clinic billing and plan usage.
- Superadmin access remains protected.

### Quality and accessibility
- Mobile layout at narrow widths.
- Keyboard navigation and visible focus.
- Form labels and validation messages.
- Color contrast and readable typography.
- No fake metrics, testimonials, ratings or compliance badges.
- No health information in analytics payloads or URL parameters.

---

## 12. Repository hygiene findings

The landing folder contains a few cleanup candidates:
- `landing/Unconfirmed 83613.crdownload` appears to be an accidental duplicate artifact; verify before deleting.
- `landing/lint-results.json` is approximately 1.47 MB and should be generated locally/CI rather than committed, if not intentionally consumed.
- `landing/dist/` appears to contain generated output; verify whether it is required before adding it to ignore rules.
- `landing/old_page.txt`, `temp_client_home.txt`, and `temp_diff.txt` should be reviewed before cleanup.
- `landing/README.md` is still the default Next.js starter text and should be replaced with SORA setup, environment, test and deployment instructions.

Do not delete or rewrite these artifacts until references and deployment dependencies have been checked.

---

## 13. Implementation order for the first coding sprint

1. Update `landing/DESIGN.md` and define consumer vs clinic design tokens.
2. Refactor `Navbar.js` and `Footer.js` into consumer and clinic-specific navigation components.
3. Redesign `ClientHome.js` and `page.module.css`; remove clinic promotion.
4. Rebuild `/tools` card data and UI without fabricated counts/ratings.
5. Add `/fertility-journey`, `/pcos`, `/fertility-planning`, `/products`, `/membership`, and `/ivf-clinics` page shells with real copy.
6. Update metadata, sitemap and robots behavior.
7. Add baseline automated/manual regression checks before altering APIs or schemas.

No production Supabase migration, payment launch, scoring change, clinic data migration or deployment should occur as part of the visual restructuring sprint.

---

## 14. Definition of done for the restructuring milestone

- Homepage communicates consumer SORA offerings only.
- Clinic CRM has a distinct page and navigation.
- Consumer header/footer contain no CRM, clinic portal, lead management or workflow automation links.
- All fake stats, fabricated user counts, stars and unsupported proof claims are removed or substantiated.
- Existing assessment tools, calculators, blogs and clinic application continue to work.
- Consumer and clinic identity/data boundaries are explicit.
- Journal is digital, in-app and private; no paper log workflow.
- Product and membership architecture is ready for secure commerce implementation.
- SEO metadata, sitemap and redirects are correct.
- The changes are delivered on `restructure/sora-consumer-platform`, never directly on `main`.
