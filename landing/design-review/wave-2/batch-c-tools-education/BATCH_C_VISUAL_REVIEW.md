# SORA Fertility — Wave 2, Batch C (Tools & Education) Visual Review

**Stitch Project:** `SORA Fertility Redesign` (`projects/4852751252885096001`)  
**Design System:** `SORA Warm Botanical Editorial` (`assets/12366701825955301591`)  
**Export Location:** `landing/design-review/wave-2/batch-c-tools-education/`  

---

## 1. Screen Inventory & Export Status (16 / 16 Retrieved)

| # | Route | Device | Stitch Screen ID | Exported Preview | Status |
|---|---|---|---|---|---|
| 1 | `/tools/egg-freezing-planner` | Desktop | `841619f4aeaf4f059bc0399a7b8c9d8d` | `01-egg-freezing-planner-desktop.png` | Retrieved & Inspected |
| 2 | `/tools/egg-freezing-planner` | Mobile | `cf61fc9743024028a0cd0f2123f51349` | `02-egg-freezing-planner-mobile.png` | Retrieved & Inspected |
| 3 | `/tools/period-calculator` | Desktop | `09a771b7e8ca46d4b819fa76467a8998` | `03-period-calculator-desktop.png` | Retrieved & Inspected |
| 4 | `/tools/period-calculator` | Mobile | `22233dc5e2a9407aab9c27d71ed1e665` | `04-period-calculator-mobile.png` | Retrieved & Inspected |
| 5 | `/tools/due-date-calculator` | Desktop | `70488d7147d54f15823059ff37d90ad2` | `05-due-date-calculator-desktop.png` | Retrieved & Inspected |
| 6 | `/tools/due-date-calculator` | Mobile | `3d8fd81017ab4e269d3d04aa3c1d1d5c` | `06-due-date-calculator-mobile.png` | Retrieved & Inspected |
| 7 | `/tools/bmi-calculator` | Desktop | `fd9a5258580f4bd39b087fc0287d698f` | `07-bmi-calculator-desktop.png` | Retrieved & Inspected |
| 8 | `/tools/bmi-calculator` | Mobile | `cf1aab4f37684c21a68e6d456a416ccb` | `08-bmi-calculator-mobile.png` | Retrieved & Inspected |
| 9 | `/blog` | Desktop | `bdff1a608e304dec956ad7bfd5d580f8` | `09-blog-listing-desktop.png` | Retrieved & Inspected |
| 10 | `/blog` | Mobile | `fb73d1a481b449aba5c15123810e04f8` | `10-blog-listing-mobile.png` | Retrieved & Inspected |
| 11 | `/blog/[slug]` | Desktop | `6ecc146b88c94d779bdb02f12b5653b1` | `11-blog-article-desktop.png` | Retrieved & Inspected |
| 12 | `/blog/[slug]` | Mobile | `ce37927f147642da855609f7910ed28b` | `12-blog-article-mobile.png` | Retrieved & Inspected |
| 13 | `/sample-report` | Desktop | `c465d2b9d86a47bc84c4c4e446530158` | `13-sample-fertility-report-desktop.png` | Retrieved & Inspected |
| 14 | `/sample-report` | Mobile | `5e2e68c8da52431ab85a573efb8f7614` | `14-sample-fertility-report-mobile.png` | Retrieved & Inspected |
| 15 | `/pcos-assessment/sample` | Desktop | `af9d8adea5524a99934ecb5be8ff315a` | `15-sample-pcos-report-desktop.png` | Retrieved & Inspected |
| 16 | `/pcos-assessment/sample` | Mobile | `6c2f34b6a5764b5a9f19a5af01665213` | `16-sample-pcos-report-mobile.png` | Retrieved & Inspected |

---

## 2. Page-Specific Design Decisions & Consistency

1. **Header & Footer Unification:** All 8 desktop screens (`01`, `03`, `05`, `07`, `09`, `11`, `13`, `15`) use the unified `TopNavBar` (`8px` solid rose `My Journey` CTA) and 3-column `SiteFooter` (`Explore`, `Company & Account`, `Legal`), and all 8 mobile screens stack cleanly at `390px` without blank desktop ad blocks.
2. **Task-Specific Calculator Layouts:**
   - **Egg Freezing Planner (`01`, `02`):** Two numbered sections (`01 · Age & Timeline`, `02 · Clinical Context (Optional)`), qualitative `Favorable Planning Window` summary without fabricated success rates, and inline `Download or Email PDF Summary`.
   - **Period Calculator (`03`, `04`):** Compact inline date + stepper strip, 3-row projection table, 3-month cycle outlook, and explicit uncertainty disclaimer.
   - **Due Date Calculator (`05`, `06`):** 3-way conception method tabs (`Natural`, `IUI`, `IVF`), secondary basis selector (`LMP`/`Ultrasound`/`Conception`), prominent serif due date + gestational week/trimester, milestone rows, and optional Email PDF timeline.
   - **BMI Calculator (`07`, `08`):** `Metric (cm/kg)` vs `Imperial (ft/lbs)` switcher, calculated BMI + 4-band horizontal range bar, reproductive-health context, and dedicated BMI limitations callout.
3. **Editorial Blog (`09`–`12`):** Asymmetric lead feature, hairline-divided vertical article list (no repetitive 3-card SaaS grids), graceful empty state, `680px` long-form reading measure with pull-quote, `SocialShare`, related tool callout, and `SubscribeForm`.
4. **Credible Clinical Sample Reports (`13`–`16`):** Clean `820px` A4-proportioned white document sheets with `Download Sample PDF`, exact clinical scoring/factor structures from `sample-report/page.js` and `pcos-assessment/sample/page.js`, and explicit non-diagnostic boundaries.

---

## 3. Minor Visual Issues Noted for Implementation

1. **Double Calendar Icon on Mobile Date Inputs (`04`, `06`):** `04-period-calculator-mobile.png` and `06-due-date-calculator-mobile.png` render two calendar icons inside `<input type="date">`. In implementation, use the native browser date picker indicator without a duplicate overlay icon.
2. **Mobile Article Cover Image & Button Color (`12`):** `12-blog-article-mobile.png` shows a sliver of cropped text at the top edge of the generated cover image and a charcoal `#242124` `Subscribe` button instead of Muted Rose `#b85d6f`. In implementation, real Supabase `blog_posts.cover_image` assets and the Muted Rose primary button token will be used.
3. **Minor Non-Status Pills (`03`, `04`, `13`, `14`):** Keep `28-day average` and `Sample Clinical Report` as plain uppercase metadata text rather than pill badges during implementation.

---

## 4. Recommendation

**Recommendation: APPROVE BATCH C**

All 16 Tools & Education screens are complete and ready to proceed to **Batch D (Membership & Commerce)** upon your approval. Application source code in `landing/src/` remains untouched.
