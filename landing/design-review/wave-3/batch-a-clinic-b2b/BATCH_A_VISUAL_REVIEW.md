# SORA Fertility — Wave 3, Batch A (Clinic B2B Public Pages) Visual Review

**Stitch Project:** `SORA Fertility Redesign` (`projects/4852751252885096001`)  
**Design System:** `SORA Warm Botanical Editorial` (`assets/12366701825955301591`)  
**Export Location:** `landing/design-review/wave-3/batch-a-clinic-b2b/`  

---

## 1. Screen Inventory & Export Status (6 / 6 Retrieved)

| # | Route | Device | Stitch Screen ID | Exported Preview | Status |
|---|---|---|---|---|---|
| 1 | `/ivf-clinics` | Desktop | `d969b8cc5dfd42439bedf4953666971c` | `01-ivf-clinics-desktop.png` | Retrieved & Inspected |
| 2 | `/ivf-clinics` | Mobile | `a1f05518f73246009cf5dde65fd69e41` | `02-ivf-clinics-mobile.png` | Retrieved & Inspected |
| 3 | `/crm` | Desktop | `76ff5b0fdf6e427b979b7871fbf39322` | `03-crm-desktop.png` | Retrieved & Inspected |
| 4 | `/crm` | Mobile | `735db31985dd45a1a3403bdf3354ca8e` | `04-crm-mobile.png` | Retrieved & Inspected |
| 5 | `/widget` | Desktop | `72fd9fe23a9747ee99e2b8d8a7d46ea5` | `05-widget-desktop.png` | Retrieved & Inspected |
| 6 | `/widget` | Mobile | `b08fa3b8af0c41e49d8dd7ba2b25a32a` | `06-widget-mobile.png` | Retrieved & Inspected |

---

## 2. Visual Design Decisions & Preserved Functionality

1. **B2B Navigation Separation (`01`–`04`):** Preserves `ClinicNavbar.js` (`SORA` + `For IVF Clinics`, `Platform Features`, `Clinical Workflow`, `Patient Engagement`, `Clinic Login`, `Consumer Site`, `Book a Demo`), keeping clinic B2B visitors clearly separated from the consumer navigation while sharing SORA's Warm Ivory (`#faf7f2`), Pure White (`#ffffff`), Muted Rose (`#b85d6f`), and Botanical Sage (`#5e7c6b`) design system.
2. **`/ivf-clinics` (`01`, `02`):** Asymmetric hero split with `Request a Clinic Demo →`, `Clinic Login`, and `Register a clinic account` links; 2-column hairline-divided editorial capabilities index (`01`–`06` replacing repetitive 3-card grids); domain-restricted widget + pre-consultation summary workflow split; and standard 3-column `Footer`.
3. **`/crm` (`03`, `04`):** Staggered editorial splits for `Lead Management & Inquiry Pipeline`, `Clinical Operations & Cycle Timeline`, `Financial & Compliance Core`, `Patient Portal Preview`, and the `DemoModal` / inline demo form fields (`Full Name *`, `Clinic Name *`, `Work Email *`, `WhatsApp / Phone *`, `City`, `Country`, `Biggest Clinic Challenge`).
4. **`/widget` (`05`, `06`):** Standalone iframe layout (no public `TopNavBar` or `Footer`), white-label clinic header strip (`Partner Fertility Clinic` + quiet `Powered by SORA`), thin progress bar, tall touch-friendly radio rows, and non-diagnostic boundary caption.

---

## 3. Issues Requiring Correction Before / During Implementation

1. **Unverified Claims & Metrics in `/crm` (`03`, `04`):** Stitch generated unverified metrics and compliance badges inside the `/crm` preview frames (`"148 New Inquiries +18%"`, `"42.6% Consult Conversion"`, `"HIPAA & GDPR Ready · HL7/FHIR Compatible · Go Live in 14 Days"`, `"SART/ESHRE-aligned"`). **Strict Requirement:** During implementation, strip all unverified compliance badges and fabricated conversion/inquiry percentages, using only verified copy from `src/app/crm/page.js` and real product screenshots (`public/crm-hero-dashboard.png`, `crm-lead-funnel.png`, `crm-cycle-tracking.png`, `patient-portal-mobile.png`).
2. **Footer Column Drift on `03-crm-desktop.png`:** `03` renders a 2-column footer (`Platform`, `Legal`) instead of the canonical 3-column `Footer.js` (`Explore`, `Company & Account`, `Legal`). Implementation will render the shared `Footer.js`.
3. **Loading, Empty, Error & Permission States:**
   - `/ivf-clinics` & `/crm`: preserve `DemoModal` `idle` / `loading` / `success` / `error` states (`POST /api/demo-request`).
   - `/widget`: preserve `whiteLabel`, `customLogoUrl`, `forceReportType`, `allowPremium` from `getClinic(clinicId)` and fallback to default clinic settings when `clinicId` is absent.

---

## 4. Recommendation

**Recommendation: APPROVE WAVE 3 BATCH A (with the `/crm` copy/metric cleanup and 3-column footer fix in implementation)**

Awaiting your explicit approval before proceeding to **Wave 3, Batch B (Clinic Portal & Clinic Auth — 8 routes)**. Application source code in `landing/src/` remains untouched.
