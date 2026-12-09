# SORA SEO Content Project — Page 6: Egg Freezing Planner Report

**Route Modified:** `/tools/egg-freezing-planner`  
**Brand:** SORA Fertility  
**Application:** `D:\SORA\landing`  
**Status:** Completed and verified

---

## 1. Files Changed

| File | Action | Summary |
| :--- | :--- | :--- |
| `D:\SORA\landing\src\app\tools\egg-freezing-planner\layout.js` | Updated | Updated SEO `<title>`, meta description, canonical URL, `index, follow` robots directive, Open Graph metadata (`/egg-freezing-hero.jpg`), and `WebPage` + `BreadcrumbList` JSON-LD structured data. |
| `D:\SORA\landing\src\app\tools\egg-freezing-planner\editorial.module.css` | Created | Page-scoped responsive editorial layout, 4-step egg freezing process grid, FAQ styling, and medical reference box styles without modifying shared `toolEditorial.module.css`. |
| `D:\SORA\landing\src\lib\eggFreezing.js` | Created | Extracted `evaluateEggFreezingPlan` preserving existing age/AMH/PCOS/surgery/early-menopause categorisation logic while replacing all 5 categories with neutral educational labels and AMH (`ng/mL`) / ovarian reserve limitation disclosures. |
| `D:\SORA\landing\src\app\tools\egg-freezing-planner\page.js` | Updated | Wired planner to `evaluateEggFreezingPlan`, replaced `"Qualitative Planning Stage"` with `"Educational Planning Summary"`, updated the result card Medical Boundary note, and added H1, hero intro + image, sections A–K (13 FAQs), supporting clinical image, internal links, and ASRM/HFEA/ESHRE references. |
| `D:\SORA\landing\src\app\lib\eggFreezingPdfGenerator.js` | Updated | Removed hardcoded INR cost tables and unverified egg-count recommendation boxes (`15–20`, `20–25`, `25–30 mature eggs`); replaced with a neutral cost-components checklist, ovarian reserve/egg-number limitations, and aligned educational disclaimers. |
| `D:\SORA\landing\src\app\api\tools\egg-freezing\route.js` | Updated | Removed inaccurate `"estimated costs"` claim from email HTML and aligned subject/body copy with actual PDF contents. |
| `D:\SORA\landing\tests\egg-freezing-planner.test.mjs` | Created | Added 8 unit tests covering all 5 neutral categories, AMH (`ng/mL`) and PCOS scenarios, prior surgery/early menopause, empty age fallback, valid PDF generation, and absence of legacy labels/prices/egg-count targets. |
| `D:\SORA\landing\public\egg-freezing-hero.jpg` | Created | Generated editorial hero photograph of an Indian woman sitting calmly by a sunlit window with a notebook and tea. |

**Scope & Policy Confirmation:**
- No other tool pages were modified.
- Existing planner logic (`baseLevel` 0–4 from age `<30`, `30–34`, `35–37`, `38–40`, `>40`, plus escalations for ovarian surgery/early menopause, AMH `< 1.0`, and PCOS) and PDF export/email actions were preserved unchanged.
- No `Author / Editor`, `SORA Editorial Team`, `Medical review`, `Pending review`, or `Last reviewed` blocks were added, per `D:\SORA\landing\AGENTS.md`.

---

## 2. SEO Metadata & Structured Data

- **Title:** `Egg Freezing Planner – Understand Your Options | SORA`
- **Meta Description:** `Explore the factors involved in planning egg freezing, understand the process and use SORA's free egg freezing planner to organise your next steps.`
- **Canonical URL:** `https://www.sorafertility.com/tools/egg-freezing-planner`
- **Robots:** `index, follow`
- **H1:** `Thinking about freezing your eggs? Start with a clearer plan.` (single `<h1>` on page)
- **Open Graph:** Configured with `https://www.sorafertility.com/egg-freezing-hero.jpg`
- **Structured Data:** `WebPage` and `BreadcrumbList` JSON-LD
- **Sitemap:** Confirmed `/tools/egg-freezing-planner` is present in `/sitemap.xml`

---

## 3. Content Sections, Medical Sources & Media

- **Sections A–K:**
  - **A. Introduction** (hero intro): defines egg freezing (oocyte cryopreservation) for medical or personal timing reasons without pressure or pregnancy promises.
  - **B. How this planner works**: documents only the actual inputs (`Current Age` 18–48, `Family-Building Timeline`, optional `Known AMH Level`, `PCOS Diagnosis`, `Family History of Early Menopause`, `Prior Ovarian Surgery or Cancer Treatment`), qualitative planning stages, and PDF summary export—explicitly clarifying it does not predict egg yield, embryo quality, clinic pricing, or live-birth probabilities.
  - **C. What happens during egg freezing**: 4-step process grid covering ovarian stimulation, monitoring, egg retrieval, and vitrification.
  - **D. Age and egg freezing**: explains why age at freezing is the primary factor, clearly distinguishing population-level evidence by age from individual clinical prognosis and reiterating ASRM/HFEA guidance that freezing eggs is not a guarantee.
  - **E. Ovarian reserve**: explains AMH and antral follicle count (AFC), their role in estimating stimulation response, and their limitations (neither measures egg quality or independently predicts natural fertility).
  - **F. How many eggs might be needed**: explains why there is no universal target number and that online summaries are orientation only, not a clinical prescription.
  - **G. What happens when frozen eggs are used**: thawing, fertilisation (typically ICSI), embryo culture, transfer, and storage consent considerations.
  - **H. Costs and practical planning**: itemised cost categories (consultation/testing, stimulation medications, monitoring/retrieval/vitrification, annual storage, future thaw/ICSI/transfer) without inventing prices or claiming clinic quotes.
  - **I. Limitations and risks**: balanced overview of hormone side effects, OHSS monitoring, retrieval procedure risks, uncertain future outcomes, and the possibility of never needing stored eggs.
  - **J. Questions to ask a fertility specialist**: 5 practical consultation questions plus `/doctors.jpg`.
  - **K. FAQs**: 13 expandable `<details>` questions & answers.
- **Medical References:**
  - ASRM Practice Committee — *Evidence-based outcomes after oocyte cryopreservation for donor oocyte in vitro fertilization and planned oocyte cryopreservation: a guideline* (2021)
  - HFEA — *Egg freezing: process, success rates and storage rules* (`https://www.hfea.gov.uk/treatments/fertility-preservation/egg-freezing/`)
  - ESHRE — *Guideline on Female Fertility Preservation* (`https://www.eshre.eu/Guidelines-and-Legal/Guidelines/Female-Fertility-Preservation`)
  - Includes explicit disclaimer that SORA is not affiliated with or endorsed by ASRM, HFEA, or ESHRE.
- **Images & Internal Links:** `/egg-freezing-hero.jpg`, `/doctors.jpg`, and links to `/fertility-assessment`, `/tools/ovulation-calculator`, `/tools/period-calculator`, `/pcos-assessment`, `/blog`, and `/tools`.

---

## 4. Verification & QA Results

### Static Analysis, Unit Tests & Production Build
- **ESLint (`src/lib/eggFreezing.js`, `src/app/tools/egg-freezing-planner/layout.js`, `src/app/tools/egg-freezing-planner/page.js`, `src/app/lib/eggFreezingPdfGenerator.js`, `src/app/api/tools/egg-freezing/route.js`):** Exited with code `0`.
- **Unit Tests (`node --test tests/*.mjs`):** `101` passed, `0` failed, `0` skipped across `13` suites (including 8 new tests in `tests/egg-freezing-planner.test.mjs`).
- **Production Build (`npm run build`):** Compiled cleanly (`128/128` static pages generated including `/tools/egg-freezing-planner`).

### Live Browser QA (`http://localhost:3000/tools/egg-freezing-planner`, QA server stopped after checks)
- **Desktop (`1280×800`):** HTTP `200`, `0` console/page errors, `0` horizontal overflow (`html`/`body` width `1272px`), single `<h1>` (`"Thinking about freezing your eggs? Start with a clearer plan."`), exact title/canonical/`index, follow`, `/egg-freezing-hero.jpg` and `/doctors.jpg` loaded (`HTTP 200`, visible), and `0` occurrences of forbidden editorial metadata or legacy category labels.
- **Mobile (`375×812`):** `0` horizontal overflow (`html`/`body` width `367px`); 4-step process grid and result card stacked cleanly.
- **Planner Scenarios, PDF Download & Validation:**
  - Age `27`, `5+ years / Unsure`, no flags → `Early Exploration Notes` (`Educational Summary`)
  - Age `32`, `2–5 years`, no flags → `General Planning Notes` (`Educational Summary`)
  - Age `31`, `PCOS = yes` → `Specialist Context Notes` (`Educational Summary`)
  - Age `32`, `AMH = 0.7 ng/mL` → `Consultation Preparation Notes` (`Educational Summary`), explicitly stating `0.7 ng/mL` and ovarian stimulation response limitations
  - Age `29`, `Prior Ovarian Surgery or Cancer Treatment = yes` → `Individualised Specialist Discussion` (`Consultation Guide`)
  - `Download PDF` (`POST /api/tools/egg-freezing`): returned HTTP `200` (`application/pdf`, `5900` bytes).
  - Empty age input: triggered native `required` validation and blocked submission without crashing.
- **FAQ & Routes:** `13` `<details>` elements present and first item expanded cleanly; `/sitemap.xml` included `/tools/egg-freezing-planner`; `/fertility-assessment` and `/tools/ovulation-calculator` returned HTTP `200` with `0` console/page errors.

### Limitations
- `Send PDF Summary` / `Download PDF` (`/api/tools/egg-freezing`) was not triggered against live Resend SMTP during browser QA, and its existing implementation was left unchanged.
- `sitemap.xml` lists apex host `https://sorafertility.com/...` across all tool routes while page canonicals use `https://www.sorafertility.com/...` (existing project-wide convention, left unchanged).
