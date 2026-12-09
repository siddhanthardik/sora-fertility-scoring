# SORA SEO Content Project — Page 2: PCOS Risk Assessment Report

**Date:** 2026-12-07  
**Route Modified:** `/pcos-assessment` (`https://www.sorafertility.com/pcos-assessment`)  
**Scope:** Existing PCOS Risk Assessment page only (no other tool pages modified; `PcosWizard.js`, `PcosReportTemplate.js`, and `/api/pcos-assessment/route.js` scoring preserved untouched)

---

## 1. Files Changed
- [src/app/pcos-assessment/page.js](file:///d:/SORA/landing/src/app/pcos-assessment/page.js)
- [src/app/pcos-assessment/ClientPcosAssessment.js](file:///d:/SORA/landing/src/app/pcos-assessment/ClientPcosAssessment.js)
- [src/app/pcos-assessment/page.module.css](file:///d:/SORA/landing/src/app/pcos-assessment/page.module.css)

---

## 2. SEO Metadata & Keyword Targets
- **SEO Title:** `PCOS Symptoms & Risk Assessment – Free Online Tool | SORA`
- **Meta Description:** `Explore common PCOS symptoms with SORA's free risk assessment. Understand menstrual, hormonal and reproductive health signs and when to seek medical advice.`
- **Canonical URL:** `https://www.sorafertility.com/pcos-assessment`
- **Indexability:** `index, follow` (verified in rendered DOM)
- **H1:** `Could your symptoms be related to PCOS?` (single H1 on the page)
- **Primary Keyword:** `PCOS symptoms`
- **Secondary Keywords Targeted Naturally:** `PCOS assessment`, `PCOS symptoms in women`, `PCOS test online`, `PCOD symptoms`, `PCOS self assessment`, `PCOS and irregular periods`, `PCOS and fertility`, `PCOS diagnosis criteria`

---

## 3. Content Sections Added
- **Section A — Introduction:** Empathetic overview explaining why people explore PCOS symptoms (irregular/missed periods, jawline acne, excess facial hair, hair thinning, weight shifts, conception questions, or ultrasound findings) without assuming diagnosis or fertility goals.
- **Interactive Assessment (`PcosWizard`):** Placed prominently near the top of the page above the educational article.
- **Section B — What is PCOS?:** Explains hormonal and metabolic pathways, androgen hormones, and clarifies that "polycystic" ovaries on ultrasound refer to small follicles rather than conventional ovarian cysts.
- **Section C — Common PCOS symptoms:** Covers irregular/absent periods, infrequent ovulation, acne, excess facial/body hair, scalp hair thinning, metabolic health, insulin resistance, and acanthosis nigricans, clarifying that body weight does not determine PCOS.
- **Section D — PCOS and menstrual cycles:** Explains ovulatory disruption, other causes of irregular periods, and links to `/tools/period-calculator`.
- **Section E — PCOS and fertility:** Explains why PCOS does not make pregnancy impossible, notes natural conception and ovulation treatment options, and links to `/fertility-assessment` and `/tools/ovulation-calculator`.
- **Section F — How is PCOS diagnosed?:** Summarises the 2023 International Evidence-Based Guideline (2 of 3 adult criteria after excluding other causes, ultrasound/AMH nuances, and adolescent differences).
- **Section G — What does the SORA PCOS Risk Assessment tell you?:** Faithfully documents the 14 questions, 0–100 pattern-match score, 4 categories (*Low*, *Moderate*, *High*, *Very High Pattern Match*), and explicit non-diagnostic notice.
- **Sections H & I — Next steps & clinician-guided management:** Balanced overview without weight stigma, unsupported supplement claims, or prescription dosing.
- **Section J — When should someone seek medical advice?:** Clear guidance including urgent clinical attention for sudden severe pelvic pain or heavy bleeding.
- **Section K — Frequently asked questions:** 12 concise, expandable `<details>`/`<summary>` FAQs.

---

## 4. Medical References & Editorial Info
- **Author / Editor:** SORA Editorial Team
- **Medical Review:** `Medical review: Pending review by a qualified healthcare professional.`
- **Last Reviewed:** `7 December 2026`
- **References (no endorsement claimed):**
  - Monash Centre for Health Research and Implementation (MCHRI) — *International Evidence-Based Guideline for the Assessment and Management of Polycystic Ovary Syndrome (2023)* (`https://www.monash.edu/medicine/mchri/pcos/guideline`)
  - World Health Organization (WHO) — `https://www.who.int/`
  - National Health Service (NHS) — `https://www.nhs.uk/conditions/polycystic-ovary-syndrome-pcos/`
  - American Society for Reproductive Medicine (ASRM) — `https://www.asrm.org/`

---

## 5. Images, Icons & Internal Links
- **Images:** `/hero-pcos.png` (hero) and `/doctors.jpg` (supporting clinical consultation photo), both with descriptive alt text.
- **Lucide Icons:** `Activity`, `ClipboardList`, `CalendarDays`, `HeartPulse`, `Microscope`, `Stethoscope`, `Lock`.
- **Internal Links Added (verified existing routes):** `/tools`, `/fertility-assessment`, `/tools/period-calculator`, `/tools/ovulation-calculator`, `/tools/bmi-calculator`, `/blog/what-is-fertility-reproductive-health`, `/blog/can-you-get-pregnant-naturally-with-low-amh-what-you-need-to-know`.

---

## 6. Metadata, Structured Data & Claims
- Added explicit `canonical`, `openGraph`, and `robots: { index: true, follow: true }` fallbacks in `generateMetadata()`, plus valid `WebPage` and `BreadcrumbList` JSON-LD (no fake ratings, no fake medical reviewer markup).
- Verified `/sitemap.xml` includes `https://sorafertility.com/pcos-assessment`.
- Removed generic placeholder intro and avoided unsupported prevalence, cure, or diagnostic-accuracy claims.

---

## 7. Tests & Browser QA Results
- **ESLint (`eslint.cmd` on `page.js` and `ClientPcosAssessment.js`):** **PASS** (`0` errors/warnings).
- **Unit & Regression Tests (`node --test tests/*.mjs`):** **PASS** (`87/87` passed across 11 suites).
- **Production Build & TypeScript (`npm run build`):** **PASS** (`128/128` routes compiled, exit code `0`).
- **Browser QA (`http://localhost:3000/pcos-assessment`):**
  - **Desktop (1280×800):** HTTP `200`, `0` console errors, single H1, verified title/canonical/`index, follow`, `/hero-pcos.png` and `/doctors.jpg` loaded (`200`), `0` horizontal overflow, and `PcosWizard` cleanly progressed through Eligibility (age `28`, non-pregnant, pre-menopausal) into Menstrual History (Step 4 of 14).
  - **Mobile (375×812):** `0` horizontal overflow (`367px` body/main inside `375px` viewport; all 12 section cards `327px`), and FAQ `<details>` expanded cleanly.
  - **Sitemap & Internal Link:** `/sitemap.xml` (`200`) includes `/pcos-assessment`; `/tools/ovulation-calculator` (`200`).

---

## 8. Outstanding Medical-Review Requirements
- Replace `"Medical review: Pending review by a qualified healthcare professional."` only after a real qualified healthcare clinician reviews and approves the content.
