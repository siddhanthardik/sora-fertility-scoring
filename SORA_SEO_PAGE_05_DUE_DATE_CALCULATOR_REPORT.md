# SORA SEO Content Project — Page 5: Due Date Calculator Report

**Route Modified:** `/tools/due-date-calculator`  
**Brand:** SORA Fertility  
**Application:** `D:\SORA\landing`  
**Status:** Completed and verified

---

## 1. Files Changed

| File | Action | Summary |
| :--- | :--- | :--- |
| `D:\SORA\landing\src\app\tools\due-date-calculator\layout.js` | Updated | Updated SEO `<title>`, meta description, canonical URL, `index, follow` robots directive, Open Graph metadata (`/due-date-hero.jpg`), and `WebPage` + `BreadcrumbList` JSON-LD structured data. |
| `D:\SORA\landing\src\app\tools\due-date-calculator\editorial.module.css` | Created | Page-scoped responsive editorial layout, 3-part trimester overview grid, FAQ styling, and medical reference box styles without modifying shared `toolEditorial.module.css`. |
| `D:\SORA\landing\src\app\tools\due-date-calculator\page.js` | Updated | Preserved all existing calculator modes, formulas, outputs, and `Email Pregnancy Timeline PDF` flow while adding the H1, hero intro + image, sections A–J (13 FAQs), supporting clinical image, internal links, and ACOG/NHS/WHO references. |
| `D:\SORA\landing\public\due-date-hero.jpg` | Created | Generated editorial hero photograph of an Indian expectant mother in natural daylight. |

**Scope & Policy Confirmation:**
- No other tool pages were modified.
- All existing calculator modes and date formulas were preserved verbatim:
  - Natural Conception — LMP (`+280 days`)
  - Natural Conception — Conception Date (`+266 days`)
  - Natural Conception — Ultrasound Scan (`+(280 - (weeks * 7 + days))`)
  - IUI Procedure (`+266 days`)
  - IVF Transfer — Day 3 (`+263 days`) & Day 5 (`+261 days`)
- No `Author / Editor`, `SORA Editorial Team`, `Medical review`, `Pending review`, or `Last reviewed` blocks were added, per `D:\SORA\landing\AGENTS.md`.

---

## 2. SEO Metadata & Structured Data

- **Title:** `Pregnancy Due Date Calculator – Estimate Your Due Date | SORA`
- **Meta Description:** `Estimate your pregnancy due date using your last menstrual period or the available date options. Understand how pregnancy dating works with SORA's free calculator.`
- **Canonical URL:** `https://www.sorafertility.com/tools/due-date-calculator`
- **Robots:** `index, follow`
- **H1:** `When might your baby be due?` (single `<h1>` on page)
- **Open Graph:** Configured with `https://www.sorafertility.com/due-date-hero.jpg`
- **Structured Data:** `WebPage` and `BreadcrumbList` JSON-LD
- **Sitemap:** Confirmed `/tools/due-date-calculator` is present in `/sitemap.xml`

---

## 3. Content Sections, References & Media

- **Sections A–J:**
  - **A. Introduction** (hero intro): what an estimated due date means and why it serves as a midpoint rather than an exact birth date.
  - **B. How this calculator works**: explains only the inputs and pathways actually supported (`Natural Conception` via LMP, Conception Date, or Ultrasound Scan; `IUI Procedure`; `IVF Transfer` Day 3/Day 5) and discloses that LMP mode uses the 280-day convention without custom cycle length.
  - **C. How pregnancy is dated**: gestational age from the first day of the last menstrual period vs. fertilisation.
  - **D. The 40-week convention**: 280-day estimate, 3-part trimester overview, and NHS guidance that only ~1 in 20 babies arrive on their exact due date (most between 37 and 42 weeks).
  - **E. Why due dates can change**: cycle length differences, irregular periods/PCOS, uncertain LMP recall, and early ultrasound measurements.
  - **F. First-trimester ultrasound**: crown-rump length (CRL) accuracy per ACOG Committee Opinion No. 700, NHS dating scan guidance, and WHO early ultrasound recommendation before 24 weeks.
  - **G. What if I do not know my last period date?**: guidance on using the calculator's ultrasound/conception/IUI/IVF options when known or arranging an early dating scan with a clinician.
  - **H. Twins and multiple pregnancies**: same initial dating principles, but closer monitoring and individualised delivery timing.
  - **I. When to contact a healthcare professional**: early antenatal booking and calm, non-alarming symptom guidance, plus `/doctors.jpg`.
  - **J. FAQs**: 13 expandable `<details>` questions & answers.
- **Medical References:**
  - ACOG Committee Opinion No. 700 — *Methods for Estimating the Due Date* (May 2017; reaffirmed 2022)
  - NHS — *Your pregnancy due date and due date calculator*
  - WHO — *WHO recommendations on antenatal care for a positive pregnancy experience* (2016; early ultrasound recommendation reaffirmed 2022)
  - Includes explicit disclaimer that SORA is not affiliated with or endorsed by ACOG, NHS, or WHO.
- **Images & Internal Links:** `/due-date-hero.jpg`, `/doctors.jpg`, and links to `/tools/ovulation-calculator`, `/tools/period-calculator`, `/fertility-assessment`, `/pcos-assessment`, `/blog`, `/tools`, and `/my-journey`.

---

## 4. Verification & QA Results

### Static Analysis, Unit Tests & Production Build
- **ESLint (`src/app/tools/due-date-calculator/layout.js`, `src/app/tools/due-date-calculator/page.js`):** Exited with code `0`.
- **Unit Tests (`node --test tests/*.mjs`):** `93` passed, `0` failed, `0` skipped across `12` suites.
- **Production Build (`npm run build`):** Compiled cleanly (`128/128` static pages generated including `/tools/due-date-calculator`).

### Live Browser QA (`http://localhost:3000/tools/due-date-calculator`, QA server stopped after checks)
- **Desktop (`1280×800`):** HTTP `200`, `0` console/page errors, `0` horizontal overflow (`html`/`body` width `1272px`), single `<h1>` (`"When might your baby be due?"`), exact title/canonical/`index, follow`, `/due-date-hero.jpg` and `/doctors.jpg` loaded (`HTTP 200`, visible), and `0` occurrences of forbidden editorial metadata.
- **Mobile (`375×812`):** `0` horizontal overflow (`html`/`body`/`header`/`main`/`footer` width `367px`).
- **Calculator Functional Tests:**
  - Natural Conception — LMP (`2026-03-01`): `Estimated Due Date: 6 December 2026`
  - Natural Conception — LMP year boundary (`2026-05-01`): `Estimated Due Date: 5 February 2027`
  - Natural Conception — LMP leap-year boundary (`2023-06-01`): `Estimated Due Date: 7 March 2024`
  - Natural Conception — Conception Date (`2026-03-15`): `Estimated Due Date: 6 December 2026`
  - Natural Conception — Ultrasound Scan (`2026-04-26`, `8` weeks, `0` days): `Estimated Due Date: 6 December 2026`
  - IUI Procedure (`2026-03-15`): `Estimated Due Date: 6 December 2026`
  - IVF Transfer — Day 5 (`2026-03-20`) & Day 3 (`2026-03-18`): `Estimated Due Date: 6 December 2026`
  - Empty input handling: Native `required` validation prevented submission without crashing.
- **FAQ & Routes:** `13` `<details>` elements present and first item expanded cleanly; `/sitemap.xml` included `/tools/due-date-calculator`; `/tools/ovulation-calculator` and `/fertility-assessment` returned HTTP `200` with `0` console/page errors.

### Limitations
- `Email Pregnancy Timeline PDF` (`/api/tools/due-date`) was not triggered to send live SMTP email during browser QA, and its existing implementation was left unchanged.
- In `calculateDueDate`, `new Date(dateInput)` parses `YYYY-MM-DD` strings per browser default (unchanged per the requirement to preserve existing calculator logic).
