# SORA Fertility — Wave 1 Visual Design Review

**Reviewer Role:** Senior Product Designer (Healthcare & Consumer Digital Products)  
**Stitch Project:** `SORA Fertility Redesign` (`projects/4852751252885096001`)  
**Design System:** `SORA Warm Botanical Editorial` (`assets/12366701825955301591`)  
**Export Location:** `landing/design-review/wave-1/`  

---

## 1. Screen Retrieval & Export Status (12 / 12 Retrieved)

All 12 Wave 1 screens were retrieved from Google Stitch MCP (`list_screens` + `download_file`) and exported as PNGs:

| # | Route | Device | Stitch Screen ID | Exported Preview Filename | Size | Status |
|---|---|---|---|---|---|---|
| 1 | `/` | Desktop | `4eec8ff80e73476e8e4d3cc5d19d4f2e` | `01-homepage-desktop.png` | 6,628,966 B | Retrieved & Inspected |
| 2 | `/` | Mobile | `2722a5f6a83b4e61a5a918737f9354c0` | `02-homepage-mobile.png` | 1,383,837 B | Retrieved & Inspected |
| 3 | `/fertility-assessment` | Desktop | `102a0882907c40f68ab605f2a8d5afbe` | `03-fertility-assessment-desktop.png` | 348,909 B | Retrieved & Inspected |
| 4 | `/fertility-assessment` | Mobile | `30e76f1e7d82454fb3f4ef8f036c1aea` | `04-fertility-assessment-mobile.png` | 193,191 B | Retrieved & Inspected |
| 5 | `/pcos-assessment` | Desktop | `7af399b520b0485683f5007b367f8fa9` | `05-pcos-assessment-desktop.png` | 492,940 B | Retrieved & Inspected |
| 6 | `/pcos-assessment` | Mobile | `21c7122ace53451c862c647bd2b13e38` | `06-pcos-assessment-mobile.png` | 193,740 B | Retrieved & Inspected |
| 7 | `/tools` | Desktop | `0137f290a01349949afcf91d936340b6` | `07-tools-directory-desktop.png` | 689,866 B | Retrieved & Inspected |
| 8 | `/tools` | Mobile | `459ddc23299b47729e637da4c1b76311` | `08-tools-directory-mobile.png` | 344,158 B | Retrieved & Inspected |
| 9 | `/tools/ovulation-calculator` | Desktop | `f0b69f479f2048278fbb1bc38b07e608` | `09-ovulation-calculator-desktop.png` | 540,552 B | Retrieved & Inspected |
| 10 | `/tools/ovulation-calculator` | Mobile | `e1c3380768e6451b82685e4e07d39dad` | `10-ovulation-calculator-mobile.png` | 228,544 B | Retrieved & Inspected |
| 11 | `/my-journey` | Desktop | `f9be853de7404d4ba8d44b7cf06d8f68` | `11-my-journey-overview-desktop.png` | 468,332 B | Retrieved & Inspected |
| 12 | `/my-journey` | Mobile | `4fdc2fbd2ba34e56a5d7527dbb51c54d` | `12-my-journey-overview-mobile.png` | 222,208 B | Retrieved & Inspected |

---

## 2. Design System Alignment & Visual Evaluation

### Strengths
1. **Authentic Warm Botanical Editorial Identity:** Across all 12 screens, the Warm Ivory (`#faf7f2`) canvas, Pure White (`#ffffff`) structured surfaces, `1px solid #e6ddd3` hairline borders, Muted Rose (`#b85d6f`) primary actions, and Botanical Sage (`#5e7c6b`) status accents establish a cohesive, calm women's wellness brand. Legacy `#ff2a5f` neon pink and cold `#f8fafc`/`#1e293b` slates are completely eliminated.
2. **Editorial Typography & Restraint:** `Playfair Display` headlines paired with `Inter` UI/body text give the homepage, assessments, and My Journey greeting genuine editorial authority. Line heights and measure (`max-width: 720px` on assessments and calculators) are comfortable for clinical reading.
3. **Human-Centered Assessment UX (`03`, `04`, `05`, `06`):** Tall (`>= 52px`) radio and checkbox rows with subtle rose active borders, clear clinical helper copy, unit-suffixed numeric inputs (`years`, `days`), and sticky mobile action bars (`Back` + `Continue`) feel calm and trustworthy. Non-diagnostic medical boundary notes are consistently visible without alarmist styling.
4. **Private Workspace Quality (`11`, `12`):** `/my-journey` successfully avoids generic SaaS admin dashboards. The 256px persistent sidebar, asymmetric `Current Cycle & Recent Logs` vs. `Upcoming & Active Care` split, chronological timeline with a calm empty-state BBT prompt, and quiet `Free Account · Private & Encrypted` strip feel genuinely private and purpose-built.

### Weaknesses & Inconsistencies Found
1. **Header & Footer Drift Across Screens (Must Standardize):**
   - The `My Journey` CTA button in the top navbar varies across screens: solid rose `8px` (`01`, `05`), outlined rose `8px` (`03`, `07`, `09`), and pill-shaped `9999px` (`08`, `10`). Per `DESIGN.md`, all buttons must use `8px` radius and a single consistent header style.
   - The desktop footer on `03`, `05`, `07`, and `09` renders only 2 link columns (`Explore`, `Legal`), omitting the `Company & Account` column shown in `01` and required by `Footer.js`.
2. **AI-Generated Image Artifact on Homepage (`01`):**
   - In `01-homepage-desktop.png`, the image for `01 · Fertility Journey & Assessment` depicts a tablet displaying a fabricated website mockup ("Nurturing New Beginnings"). This must be replaced with real SORA photography (`public/hero-fertility.jpg`) during implementation.
3. **Card & Pill Overuse on `/tools` (`07`, `08`) and Calculator (`09`, `10`):**
   - `07-tools-directory-desktop.png` wraps every tool in a separate bordered card with repeated `Free • No Signup` pill badges, feeling slightly boxier than the cleaner hairline-divided 2-column index on `01-homepage-desktop.png`.
   - `09` and `10` include unnecessary decorative/meta pills (`Cycle Estimation Tool`, `28-Day Baseline`, `Educational`). Reserve pill badges strictly for meaningful clinical/workspace status (`Fertile Window`, `Private`, `Moderate Clinical Relevance`).
4. **PCOS Dual-State Preview (`05`):**
   - `05-pcos-assessment-desktop.png` displays Step 1 and the `Live Summary Preview` simultaneously in one frame. In implementation, these must remain separate wizard steps/states.
5. **Mobile Document Vault Visibility (`12`):**
   - `12-my-journey-overview-mobile.png` shows `AMH Lab Results_Apr2025.pdf` only inside the Timeline feed, whereas desktop (`11`) gives Document Vault a dedicated sub-section under `Upcoming & Active Care`.

---

## 3. Accessibility, Responsiveness & Usability Notes
- **Mobile Touch Targets & Overflow:** All 6 mobile screens (`02`, `04`, `06`, `08`, `10`, `12`) stack cleanly at `390px` with zero horizontal overflow, full-width primary CTAs, and no blank desktop ad blocks.
- **Contrast:** Deep charcoal (`#242124`) on `#faf7f2` / `#ffffff` and white on `#b85d6f` maintain strong readability; muted helper text (`#7d7678`) should be kept at `#5c5658` for small captions (`12px–13px`) to ensure WCAG AA contrast.
- **Interactive States:** Step progress, selected/unselected radio & checkbox states, calculated results, and empty-state prompts are all clearly represented.

---

## 4. Improvements Required Before Implementation (Carry into Wave 2 & Phase 4)
1. Standardize `TopNavBar` (`My Journey` `8px` button) and 3-column `SiteFooter` across all public and tool templates.
2. Replace the `01` tablet-mockup image with real SORA photography (`public/hero-fertility.jpg`, `hero-pcos.png`, `hero_mother_baby.png`, `doctors.jpg`).
3. Simplify `/tools` (`07`) toward the cleaner hairline-divided editorial index used on the homepage, and strip non-essential meta pills (`Cycle Estimation Tool`, `28-Day Baseline`) on `/tools/ovulation-calculator` (`09`, `10`).
4. Ensure `12px–13px` helper/meta text uses `#5c5658` (not `#7d7678`) for reliable WCAG AA contrast.

---

## 5. Recommendation

**Recommendation: APPROVE WAVE 1 (with implementation-phase polish notes above)**

Wave 1 establishes a cohesive, calm, editorial healthcare visual language across all 6 core routes (12 screens) and is ready to serve as the visual foundation for **Wave 2** once approved.
