# SORA Fertility — Wave 1 Design Report

## 1. Wave 1 Coverage & Responsive Status

| Page / Route | Desktop (`1440px`) | Mobile (`390px`) | Key States Covered |
|---|---|---|---|
| **Homepage (`/`)** | `4eec8ff80e73476e8e4d3cc5d19d4f2e` | `2722a5f6a83b4e61a5a918737f9354c0` | Sticky nav, asymmetric hero, staggered editorial pathways, 7-tool index, My Journey preview, featured articles, 3-column footer |
| **Fertility Assessment (`/fertility-assessment`)** | `102a0882907c40f68ab605f2a8d5afbe` | `30e76f1e7d82454fb3f4ef8f036c1aea` | Breadcrumb, step progress bar (`33%`), radio option active state, numeric inputs with unit suffixes, Back/Continue action bar, privacy/medical boundary |
| **PCOS Assessment (`/pcos-assessment`)** | `7af399b520b0485683f5007b367f8fa9` | `21c7122ace53451c862c647bd2b13e38` | Multi-select Rotterdam symptom checklist, checked/unchecked states, inline calm result summary preview + PDF CTA, sticky mobile actions |
| **Free Tools Directory (`/tools`)** | `0137f290a01349949afcf91d936340b6` | `459ddc23299b47729e637da4c1b76311` | Category filter tabs, 7-tool index (calculators + assessments), 300px desktop aside (`My Journey` + reserved sponsor slot, hidden on mobile), 2-column FAQ |
| **Ovulation Calculator (`/tools/ovulation-calculator`)** | `f0b69f479f2048278fbb1bc38b07e608` | `e1c3380768e6451b82685e4e07d39dad` | Canonical tool layout: date picker, cycle-length stepper, calculated fertile window & ovulation day summary, 3-row breakdown, Save to My Journey, clinical disclaimer |
| **My Journey Overview (`/my-journey`)** | `f9be853de7404d4ba8d44b7cf06d8f68` | `4fdc2fbd2ba34e56a5d7527dbb51c54d` | Persistent 256px sidebar / mobile drawer, greeting + `+ Log Cycle or Note` CTA, Cycle/Journal summary, Appointments/Meds/Vault panel, Timeline with empty-state prompt, Membership strip |

---

## 2. Design Review & Consistency Audit

- **Brand & Palette Cohesion:** Every screen uses the Warm Ivory (`#faf7f2`) canvas, Pure White (`#ffffff`) hairline-bordered panels (`#e6ddd3`), Muted Rose (`#b85d6f`) primary actions, and Botanical Sage (`#5e7c6b`) clinical status accents — completely eliminating the legacy `#ff2a5f` / `#1e293b` split.
- **Anti-Pattern Compliance:** Zero repetitive 3-card SaaS grids on the homepage; asymmetric editorial splits on `/` and `/tools`; `8px` control radii on buttons and inputs; compact pill badges reserved strictly for status indicators (`Private`, `Fertile Window`, `25%`).
- **Clinical & Functional Fidelity:**
  - Assessment screens preserve multi-step progress, radio/checkbox interactions, numeric inputs, and non-diagnostic clinical boundary copy.
  - `/my-journey` preserves all 9 `JourneyShell.js` navigation items (`Overview`, `Cycle Records`, `Daily Journal`, `Medications`, `Document Vault`, `Appointments`, `Timeline`, `Membership`, `Settings`) and `Sign Out` footer.
  - `/tools` and `/tools/ovulation-calculator` preserve the desktop 300px aside (`AdsterraAd`) while omitting blank ad blocks on mobile.

---

## 3. Unresolved Items / Next Waves (Pending Review)

- **Remaining Wave 1 / Wave 2 Sub-pages:**
  - `/my-account/login` & `/my-account/register` (consumer auth)
  - `/my-journey/cycle`, `/my-journey/journal`, `/my-journey/medications`, `/my-journey/reports`, `/my-journey/appointments`, `/my-journey/timeline`, `/my-journey/membership`
  - Remaining 4 calculators (`/tools/period-calculator`, `due-date-calculator`, `egg-freezing-planner`, `bmi-calculator`) — will reuse the canonical Ovulation Calculator pattern with tool-specific inputs (e.g., Natural/IUI/IVF mode tabs for Due Date, PDF summary card for Egg Freezing).
  - `/sample-report`, `/pcos-assessment/sample`, `/blog`, `/blog/[slug]`, `/membership`, `/products`, `/checkout`, `/order/success`, `/widget`.
- **Wave 3:** `/crm`, `/ivf-clinics`, `/clinic/*`, `/superadmin/*`, `/about`, `/contact`, `/book-appointment`.
