# SORA — Global Removal of Editorial Credential Footers from Free Tools

**Date:** 2026-12-07  
**Project:** `D:\SORA` (`D:\SORA\landing`)

---

## 1. Free-Tool Routes Audited
Every public free-tool route in `landing/src/app` was audited:
1. `/tools` ([src/app/tools/page.js](file:///d:/SORA/landing/src/app/tools/page.js))
2. `/fertility-assessment` ([src/app/fertility-assessment/ClientAssessment.js](file:///d:/SORA/landing/src/app/fertility-assessment/ClientAssessment.js)) — **contained all 3 fields**
3. `/pcos-assessment` ([src/app/pcos-assessment/ClientPcosAssessment.js](file:///d:/SORA/landing/src/app/pcos-assessment/ClientPcosAssessment.js)) — **contained all 3 fields**
4. `/tools/period-calculator` ([src/app/tools/period-calculator/page.js](file:///d:/SORA/landing/src/app/tools/period-calculator/page.js)) — none found
5. `/tools/ovulation-calculator` ([src/app/tools/ovulation-calculator/page.js](file:///d:/SORA/landing/src/app/tools/ovulation-calculator/page.js)) — none found
6. `/tools/due-date-calculator` ([src/app/tools/due-date-calculator/page.js](file:///d:/SORA/landing/src/app/tools/due-date-calculator/page.js)) — none found
7. `/tools/egg-freezing-planner` ([src/app/tools/egg-freezing-planner/page.js](file:///d:/SORA/landing/src/app/tools/egg-freezing-planner/page.js)) — none found
8. `/tools/bmi-calculator` ([src/app/tools/bmi-calculator/page.js](file:///d:/SORA/landing/src/app/tools/bmi-calculator/page.js)) — none found

*(Note: No shared editorial footer component existed across tools; the three fields were only present in `ClientAssessment.js` and `ClientPcosAssessment.js`.)*

---

## 2. Files Modified
- [src/app/fertility-assessment/ClientAssessment.js](file:///d:/SORA/landing/src/app/fertility-assessment/ClientAssessment.js) — Removed `Author / Editor: SORA Editorial Team`, `Medical review: Pending review by a qualified reproductive-health professional.`, `Last reviewed: 7 December 2026`, and the extra `marginTop: "12px"` on `References:`. Preserved ICMR/ASRM/WHO references and the medical disclaimer.
- [src/app/pcos-assessment/ClientPcosAssessment.js](file:///d:/SORA/landing/src/app/pcos-assessment/ClientPcosAssessment.js) — Removed `Author / Editor: SORA Editorial Team`, `Medical review: Pending review by a qualified healthcare professional.`, `Last reviewed: 7 December 2026`, and the extra `marginTop: "12px"` on `References:`. Preserved Monash 2023/WHO/NHS/ASRM references and the medical disclaimer.
- [landing/AGENTS.md](file:///d:/SORA/landing/AGENTS.md) — Added project-level rule: `"Do not add Author / Editor, Medical review status or Last reviewed date blocks to SORA free-tool pages."`

---

## 3. Confirmation of Removal & Preserved Content
- **Source Code Re-Search (`landing/src`):** `0` occurrences of `Author / Editor`, `SORA Editorial Team`, `Pending review`, or `Last reviewed`.
- **Unrelated Match Verified:** `src/app/components/PremiumReportTemplate.js` line 399 contains a PDF clinical recommendation card titled `Medical Review` (*"Manage chronic conditions like Thyroid issues or Diabetes."*), which is clinical guidance in the PDF template rather than an editorial credential footer and was preserved untouched.
- **Medical Disclaimers & References Preserved:** Confirmed via live rendered HTML checks that all 8 free-tool routes retain their medical disclaimers, and `/fertility-assessment` and `/pcos-assessment` retain their `References:` sections.

---

## 4. Test, Build & Live Route Verification Results
- **ESLint (`eslint.cmd` on modified files):** **PASS** (`0` errors/warnings).
- **Unit & Regression Tests (`node --test tests/*.mjs`):** **PASS** (`87/87` passed across 11 suites).
- **Production Build & TypeScript (`npm run build`):** **PASS** (`128/128` routes compiled, exit code `0`).
- **Live HTTP Verification across all 8 tool routes (`next start -p 3000`):** All 8 routes returned HTTP `200`, `hasForbiddenEditorialFields: false`, and `hasDisclaimer: true`.
