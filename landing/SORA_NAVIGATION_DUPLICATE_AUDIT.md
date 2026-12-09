# SORA Fertility — Navigation Duplicate Audit & Proposed Architecture

**Branch:** `restructure/sora-consumer-platform`  
**Audited Component:** `landing/src/app/components/Navbar.js`  
**Date:** 2026-12-05  

---

## 1. Duplicate & Information Architecture Findings

1. **Top-Level vs. Dropdown Self-Duplication:**
   - `Fertility Journey` (`href="/fertility-assessment"`) opens a dropdown whose **first item** is `Fertility Assessment` (`href="/fertility-assessment"`).
   - `PCOS` (`href="/pcos-assessment"`) opens a dropdown whose **first item** is `PCOS Assessment` (`href="/pcos-assessment"`).
   - `Fertility Planning` (`href="/tools/egg-freezing-planner"`) opens a dropdown whose **first item** is `Egg Freezing Planner` (`href="/tools/egg-freezing-planner"`).
2. **`My Journey` Duplicated Inside `Fertility Journey`:**
   - `My Fertility Journey` (`/my-journey`) appears inside the `Fertility Journey` dropdown **and** as the primary right-side `My Journey` CTA (`/my-journey`).
3. **`Fertility Planning` Duplicates `Free Tools` Directory:**
   - The `Fertility Planning` dropdown holds 5 calculators (`Egg Freezing Planner`, `Period Calculator`, `Ovulation Calculator`, `Due Date Calculator`, `BMI Calculator`), all of which already live under `Free Tools` (`/tools`), while `Free Tools` itself has no dropdown.
   - `BMI Calculator` is misclassified under `Fertility Planning` (it is a hormonal/PCOS context tool).
4. **Top-Level crowding (`8` items) & `Digital Guides` / `Membership` placement:**
   - Desktop nav currently shows 8 items (`Fertility Journey`, `PCOS`, `Fertility Planning`, `Free Tools`, `Learn`, `Membership`, `Digital Guides`, `My Journey`).
   - `Digital Guides` (`/products`) currently shows `"In Preparation"` (`0` published products in staging) and belongs naturally under `Learn`.
   - `Membership` (`/membership`) has no online checkout until Phase 5 and competes visually with the `My Journey` CTA when placed at the top level.
5. **Desktop / Mobile Parity & Accessibility Gaps:**
   - Mobile drawer omits all 7 dropdown sub-links (`Sample Fertility Report`, `Sample PCOS Report`, and all 5 calculators).
   - Dropdowns rely purely on CSS `:hover` / `:focus-within`, lacking `aria-expanded`, `Escape` key closing, outside-click closing, and active-route indication.
6. **Undiscovered Important Pages:**
   - `/about`, `/contact`, and `/membership/plans` are not reachable from the main navbar (only from footer or subpages).

---

## 2. Priority Architecture Decisions (For User Approval)

Before implementing Phase 6, please confirm these three structural decisions:

### Decision 1 — Should `Fertility Planning` remain its own top-level menu?
- **Recommendation:** **No — consolidate all calculators under `Free Tools` (with a clean dropdown + `/tools` hub), OR repurpose `Planning` only if we keep distinct planning journeys (`Egg Freezing Planner`, `Due Date Calculator`).**
- **Best IA Choice:** Remove the redundant `Fertility Planning` top-level item and move all 5 calculators + 2 assessments cleanly under **`Free Tools`** (`/tools`), eliminating the 100% overlap.

### Decision 2 — Should `Digital Guides` become part of `Learn`?
- **Recommendation:** **Yes.** Make `Learn` a dropdown containing:
  - `Articles & Guides` (`/blog`)
  - `Digital Guides` (`/products`)
  - *(Optional)* `Sample Reports` or keep sample reports under Assessments.

### Decision 3 — Should `Membership` remain in the public navigation or move into the account experience?
- **Recommendation:** **Move `Membership` primarily into `My Journey` (`/my-journey/membership`) + Homepage + Footer** (and/or a subtle link under `Learn` or `My Journey`), rather than keeping it as a top-level public navbar item while online billing is deferred to Phase 5.

---

## 3. Recommended Sitemap (Clean 5-Item Nav + `My Journey` CTA)

1. **Fertility Journey** (or **Assessments**)
   - `Fertility Assessment` (`/fertility-assessment`)
   - `Sample Fertility Report` (`/sample-report`)
2. **PCOS** (or **Conditions**)
   - `PCOS Assessment` (`/pcos-assessment`)
   - `Sample PCOS Report` (`/pcos-assessment/sample`)
3. **Free Tools** (`/tools`)
   - `All Free Tools` (`/tools`)
   - `Period Calculator` (`/tools/period-calculator`)
   - `Ovulation Calculator` (`/tools/ovulation-calculator`)
   - `Due Date Calculator` (`/tools/due-date-calculator`)
   - `Egg Freezing Planner` (`/tools/egg-freezing-planner`)
   - `BMI Calculator` (`/tools/bmi-calculator`)
4. **Learn** (`/blog`)
   - `Articles & Education` (`/blog`)
   - `Digital Guides` (`/products`)
   - `About SORA` (`/about`)
5. **My Journey** (Primary Account CTA -> `/my-journey`, which houses `Membership` `/my-journey/membership` once signed in; `/membership` remains linked from Homepage & Footer).

*(Alternatively, if you prefer keeping `Membership` visible in public nav or keeping `Planning` separate, we can adjust the shared `NAV_CONFIG` in one place.)*
