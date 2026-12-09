# SORA SEO Content Project — Page 3: Period Calculator Report

**Route:** `/tools/period-calculator`  
**Brand:** SORA Fertility  
**Application:** `D:\SORA\landing`  
**Status:** Completed and verified

---

## 1. Files Audited & Modified

| File | Action | Purpose |
| :--- | :--- | :--- |
| `D:\SORA\landing\src\app\tools\period-calculator\layout.js` | Updated | Added SEO title, meta description, canonical URL, Open Graph metadata, `index, follow` robots directive, and `WebPage` + `BreadcrumbList` JSON-LD structured data. |
| `D:\SORA\landing\src\app\tools\period-calculator\editorial.module.css` | Created | Page-specific responsive layout, phase timeline, FAQ styling, and medical reference box styles without modifying shared `toolEditorial.module.css`. |
| `D:\SORA\landing\src\app\tools\period-calculator\page.js` | Updated | Preserved `calculatePeriod` and calculator UI verbatim while adding the H1, hero image, human-edited educational sections A–J, supporting image, 12 expandable FAQs, verified internal links, and WHO/NHS/Mayo Clinic references. |

**Scope & Policy Confirmation:**
- No other tool pages were modified.
- `calculatePeriod` date arithmetic and calculator logic were preserved unchanged (`nextPeriodDate = startDate + cycle`, `ovulationDate = nextPeriodDate - 14`, `fertileStart = ovulationDate - 5`, `fertileEnd = ovulationDate + 1`, plus 3-cycle `outlook`).
- No `Author / Editor`, `SORA Editorial Team`, `Medical review`, `Pending review`, or `Last reviewed` blocks were added, in compliance with `D:\SORA\landing\AGENTS.md`.

---

## 2. SEO Metadata & Structured Data

- **Title:** `Period Calculator – Estimate Your Next Period Date | SORA`
- **Canonical URL:** `https://www.sorafertility.com/tools/period-calculator`
- **Robots:** `index, follow`
- **H1:** `When might your next period arrive?` (single `<h1>` on page)
- **Open Graph:** Configured with `/hero-fertility.jpg`
- **Structured Data (JSON-LD):** `WebPage` and `BreadcrumbList`
- **Sitemap:** Confirmed `/tools/period-calculator` is present in `/sitemap.xml`

---

## 3. Content, Media & Internal Links

- **Educational Sections (A–J):** Human-edited sections explaining cycle calculation, normal cycle variation, menstrual cycle phases, irregular cycles, late/missed period considerations, tracking guidance, and when to seek clinical care.
- **FAQs:** 12 expandable `<details>`/`<summary>` items.
- **Images:** `/hero-fertility.jpg` and `/doctors.jpg` (verified via Next.js image optimization in live browser QA).
- **Internal Links:** Includes links to `/fertility-assessment`, `/pcos-assessment`, `/tools/ovulation-calculator`, `/tools/due-date-calculator`, and published blog articles.
- **Clinical References:** WHO, NHS, and Mayo Clinic references included.

---

## 4. Verification Results

### Static Analysis, Unit Tests & Production Build
- **ESLint (`src/app/tools/period-calculator/layout.js`, `src/app/tools/period-calculator/page.js`):** Exited with code `0`.
- **Unit Tests (`node --test tests/*.mjs`):** `87` passed, `0` failed, `0` skipped across `11` suites.
- **Production Build (`npm run build`):** Succeeded (`next build` compiled cleanly in `37.1s`, TypeScript check finished in `347ms`, `128/128` static pages generated, `/tools/period-calculator` built cleanly).

### Live Browser QA (`http://localhost:3000/tools/period-calculator`)
- **Desktop (`1280x800`):** HTTP `200`, `0` console errors, `0` uncaught page errors, `0` horizontal overflow (`html`/`body` width `1272px <= 1280px`).
- **Mobile (`375x812`):** `0` horizontal overflow (`html`/`body`/`main`/`header`/`footer` width `367px <= 375px`; `0` overflowing child/media elements).
- **SEO & Copy Checks:** Confirmed single `<h1>` (`"When might your next period arrive?"`), exact title, canonical URL, `index, follow`, `/hero-fertility.jpg` and `/doctors.jpg` loaded (`200 OK`, visible), and `0` occurrences of forbidden editorial metadata (`Author / Editor`, `SORA Editorial Team`, `Medical review`, `Pending review`, `Last reviewed`).
- **Calculator Date Boundary Tests (28-day cycle):**
  - Normal date (`2026-03-01`): Rendered `March 29, 2026`
  - Month/year boundary (`2026-12-20`): Rendered `January 17, 2027`
  - Leap-year boundary (`2024-02-15`): Rendered `March 14, 2024` (Fertile Window `Feb 24 – March 1, 2024`, Ovulation Day `February 29, 2024`, plus 3-Month Cycle Outlook)
  - Empty input handling: Triggered native HTML5 `required` validation (`input:invalid` count `1`), prevented submission, and did not crash.
- **Interactive & Route Checks:**
  - Expanding first FAQ `<details>` toggled `open` state and revealed answer content.
  - `/sitemap.xml` returned HTTP `200` and included `/tools/period-calculator`.
  - `/tools/due-date-calculator` returned HTTP `200` with `0` console/page errors.
