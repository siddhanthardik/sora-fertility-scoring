# SORA SEO Content Project — Page 4: Ovulation Calculator Report

**Route Modified:** `/tools/ovulation-calculator`  
**Brand:** SORA Fertility  
**Application:** `D:\SORA\landing`  
**Status:** Completed and verified

---

## 1. Files Changed

| File | Action | Summary |
| :--- | :--- | :--- |
| `D:\SORA\landing\src\app\tools\ovulation-calculator\layout.js` | Created | Added SEO title, meta description, canonical URL, `index, follow` robots directive, Open Graph metadata (`/ovulation-hero.jpg`), and `WebPage` + `BreadcrumbList` JSON-LD structured data. |
| `D:\SORA\landing\src\app\tools\ovulation-calculator\editorial.module.css` | Created | Page-scoped responsive editorial layout, 3-part fertile-window overview bar, FAQ styling, and medical reference box styles without modifying shared `toolEditorial.module.css`. |
| `D:\SORA\landing\src\lib\ovulation.js` | Created | Extracted `calculateOvulationWindow` pure helper aligned to the ASRM 6-day fertile window (`ovulationDate - 5` through `ovulationDate`, `windowDayStart` through `windowDayEnd = cycleDays - 14`) with timezone-safe `YYYY-MM-DD` parsing. |
| `D:\SORA\landing\tests\ovulation-calculator.test.mjs` | Created | Added 6 unit tests covering 21-, 28-, and 40-day cycles, month/year boundary (`2026-12-20`), leap-year boundary (`2024-02-15`), and invalid/empty inputs. |
| `D:\SORA\landing\src\app\tools\ovulation-calculator\page.js` | Updated | Wired calculator to `calculateOvulationWindow`, aligned Section B & FAQ #6 to the 6-day fertile window, and added H1, hero intro + image, sections A–K (14 FAQs), supporting clinical image, internal links, and ASRM/NHS/WHO references. |
| `D:\SORA\landing\public\ovulation-hero.jpg` | Created | Generated editorial hero photograph of an Indian woman writing cycle notes by a sunlit window in warm ivory, muted rose, and botanical sage tones. |

**Scope & Editorial Policy Confirmation:**
- No other tool pages were modified.
- `calculateOvulation` date arithmetic and logic were preserved unchanged (`ovulationDate = periodDate + (cycleDays - 14)`, `nextPeriodDate = periodDate + cycleDays`, `windowStart = ovulationDate - 5`, `windowEnd = ovulationDate + 1`, `windowDayStart = Math.max(1, cycleDays - 14 - 5)`, `windowDayEnd = Math.max(1, cycleDays - 14 + 1)`).
- No `Author / Editor`, `SORA Editorial Team`, `Medical review`, `Pending review`, or `Last reviewed` blocks were added, per `D:\SORA\landing\AGENTS.md`.

---

## 2. SEO Metadata, Keywords & Structured Data

- **Final SEO Title:** `Ovulation Calculator – Estimate Your Fertile Window | SORA`
- **Final Meta Description:** `Estimate your ovulation date and fertile window with SORA's free ovulation calculator. Understand your cycle, fertile days and the limits of calendar predictions.`
- **Canonical URL:** `https://www.sorafertility.com/tools/ovulation-calculator`
- **Robots:** `index, follow`
- **H1:** `When are you most likely to be ovulating?` (single `<h1>` on page)
- **Primary Keyword Target:** Ovulation Calculator
- **Secondary Keyword Targets:** fertile window calculator, when am I ovulating, ovulation date calculator, calculate ovulation day, best days to conceive, signs of ovulation, how many days after period is ovulation, fertile days calculator, ovulation and menstrual cycle, ovulation calculator for irregular periods
- **Open Graph:** Configured with `https://www.sorafertility.com/ovulation-hero.jpg`
- **Structured Data:** `WebPage` and `BreadcrumbList` JSON-LD (no fake review/rating or medical professional schema)
- **Sitemap:** Confirmed `/tools/ovulation-calculator` is present in `/sitemap.xml`

---

## 3. Content Sections & Accuracy Improvements

- **Section A — Introduction:** Explains ovulation and different visitor reasons for estimating it (trying to conceive, understanding cycle patterns, irregular cycles) and sets expectations that calendar estimates can differ from actual ovulation timing.
- **Section B — How the SORA Ovulation Calculator Works:** Explains the two real inputs (`First day of last menstrual period` and `Average cycle length` 20–45 days, default 28), plain-English calculation, and explicitly discloses that the 14-day luteal phase is a standard assumption rather than a measurement of the user's body, and that the tool runs locally without storing menstrual history, confirming ovulation, detecting LH surges, measuring hormones, tracking BBT, or predicting pregnancy.
- **Section C — What is Ovulation?:** Covers egg release, 12–24 hour egg lifespan, up to 5-day sperm survival, hormonal regulation, and cycle-to-cycle variation (does not always happen on day 14).
- **Section D — Understanding the Fertile Window:** Uses the ASRM definition (six-day interval ending on ovulation day), includes a 3-part fertile-window visual bar, and gives one clearly labelled hypothetical 28-day cycle example.
- **Section E — When Does Ovulation Usually Happen?:** Explains the ~10–16 days before the next period range, clarifies cycle day vs. ovulation day vs. days before ovulation vs. next expected period, and notes reduced predictability in irregular cycles.
- **Section F — Signs That Ovulation May Be Approaching:** Covers cervical mucus changes (clue, not proof), urinary LH kits (detects LH surge, not egg release), basal body temperature (retrospective pattern), and mid-cycle discomfort/libido shifts (non-specific).
- **Section G — Why Ovulation Dates Can Change:** Covers normal variation, stress, illness, sleep/routine shifts, weight changes, intense training, breastfeeding, PCOS, thyroid conditions, perimenopause, and hormonal contraception changes.
- **Section H — Ovulation and PCOS:** Explains irregular/absent ovulation, reduced calendar predictability, that the calculator cannot diagnose PCOS or confirm ovulation, and that PCOS does not mean automatic infertility; links to `/pcos-assessment`.
- **Section I — If You Are Trying to Conceive:** Grounded in ASRM's 2022 committee opinion (intercourse every 1–2 days in the 6-day fertile window, or 2–3 times/week to reduce scheduling stress, both partners relevant in evaluation, no pregnancy promises or unverified routines); links to `/tools/period-calculator` and `/fertility-assessment`.
- **Section J — When to Seek Medical Advice:** Includes ASRM age-based evaluation timelines (after 12 months under age 35, after 6 months at age 35+, earlier/immediate evaluation over 40 or with irregular cycles/known risk factors).
- **Section K — Frequently Asked Questions:** 14 original, direct Q&A `<details>` items covering calculation, fertile window, day 14 myth, egg/sperm lifespan, pre/post-ovulation conception, signs, confirmation limits, irregular cycles, PCOS, and OPKs.

**Claims Clarified / Boundaries Enforced:**
- Explicitly states the 14-day luteal phase is an assumption, not a personal measurement.
- Clarifies calendar tracking is not a reliable contraception method and cannot confirm ovulation or pregnancy.

---

## 4. Medical References Used

1. **American Society for Reproductive Medicine (ASRM)** — *Optimizing natural fertility: a committee opinion* (published January 2022): `https://www.asrm.org/practice-guidance/practice-committee-documents/optimizing-natural-fertility-a-committee-opinion-2021/`
2. **NHS** — *Periods and fertility in the menstrual cycle*: `https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/`
3. **American Society for Reproductive Medicine (ASRM)** — *Fertility evaluation of infertile women: a committee opinion*: `https://www.asrm.org/practice-guidance/practice-committee-documents/fertility-evaluation-of-infertile-women-a-committee-opinion-2026/`
4. **World Health Organization (WHO)** — `https://www.who.int/`

Includes explicit disclaimer that SORA is not affiliated with or endorsed by ASRM, NHS, or WHO.

---

## 5. Images, Icons & Internal Links

- **Images:**
  - `/ovulation-hero.jpg` (hero image, meaningful alt text)
  - `/doctors.jpg` (supporting clinical consultation image, meaningful alt text)
- **Icons (`lucide-react`):** `CalendarDays`, `CalendarHeart`, `Egg`, `HeartPulse`, `Activity`, `Thermometer`, `TestTube`, `Stethoscope`, `ArrowRight`, `BookmarkPlus`, `ChevronRight`, `RefreshCw`
- **Internal Links:**
  - `/tools/period-calculator`
  - `/fertility-assessment`
  - `/pcos-assessment`
  - `/tools/due-date-calculator`
  - `/blog`
  - `/tools`
  - `/my-journey/cycle`

---

## 6. Verification & QA Results

### Static Analysis, Unit Tests & Production Build
- **ESLint (`src/lib/ovulation.js`, `src/app/tools/ovulation-calculator/layout.js`, `src/app/tools/ovulation-calculator/page.js`):** Exited with code `0`.
- **Unit Tests (`node --test tests/*.mjs`):** `93` passed, `0` failed, `0` skipped across `12` suites.
- **Production Build (`npm run build`):** Compiled cleanly; `128/128` static pages generated including `/tools/ovulation-calculator`.

### Live Browser QA (`http://localhost:3000/tools/ovulation-calculator`, QA server stopped after checks)
- **Desktop (`1280x800`):** HTTP `200`, `0` console/page errors, `0` horizontal overflow (`html`/`body` width `1272px`), single `<h1>` (`"When are you most likely to be ovulating?"`), exact title/canonical/`index, follow`, `/ovulation-hero.jpg` and `/doctors.jpg` loaded (`HTTP 200`, visible), and `0` occurrences of forbidden editorial metadata (`Author / Editor`, `SORA Editorial Team`, `Medical review`, `Pending review`, `Last reviewed`).
- **Mobile (`375x812`):** `0` horizontal overflow (`html`/`body`/`header`/`main`/`footer` width `367px`).
- **Calculator Functional Tests (Aligned 6-Day Fertile Window):**
  - Normal (`2026-03-01`, cycle `28`): Ovulation `March 15`, Fertile Window `March 10 – March 15`, Next Period `March 29`, Cycle Days `9–14`.
  - Short cycle (`2026-03-01`, cycle `21`): Ovulation `March 8`, Fertile Window `March 3 – March 8`, Next Period `March 22`, Cycle Days `2–7`.
  - Long cycle (`2026-03-01`, cycle `40`): Ovulation `March 27`, Fertile Window `March 22 – March 27`, Next Period `April 10`, Cycle Days `21–26`.
  - Month/year boundary (`2026-12-20`, cycle `28`): Ovulation `January 3`, Fertile Window `December 29 – January 3`, Next Period `January 17`, Cycle Days `9–14`.
  - Leap-year boundary (`2024-02-15`, cycle `28`): Ovulation `February 29`, Fertile Window `February 24 – February 29`, Next Period `March 14`, Cycle Days `9–14`.
  - Empty input handling: Native `required` validation prevented submission without crashing.
- **FAQ & Routes:** `14` `<details>` elements present and first item expanded cleanly; `/sitemap.xml` returned `200` and included `/tools/ovulation-calculator`; `/tools/period-calculator` and `/pcos-assessment` returned `200` with `0` console/page errors.

### Remaining Issues
- None blocking. Minor observation from browser QA: the default `<summary>` disclosure marker (`▶`) on `<details>` items does not rotate when open, and the calculator's existing `toLocaleDateString(undefined, { day: "numeric", month: "long" })` formatting omits the year (preserved intentionally per the requirement not to alter calculation/formatting logic).
