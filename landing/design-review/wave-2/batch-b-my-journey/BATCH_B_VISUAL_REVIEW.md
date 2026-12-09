# SORA Fertility — Wave 2, Batch B (My Journey) Visual Review

**Stitch Project:** `SORA Fertility Redesign` (`projects/4852751252885096001`)  
**Design System:** `SORA Warm Botanical Editorial` (`assets/12366701825955301591`)  
**Export Location:** `landing/design-review/wave-2/batch-b-my-journey/`  

---

## 1. Screen Inventory & Export Status (16 / 16 Retrieved)

> **Route Mapping Note:** In the existing Next.js app (`landing/src/app/my-journey/`), Document Vault lives at `/my-journey/reports` (`JourneyShell.js` labels it `Document Vault`).

| # | Route | Device | Stitch Screen ID | Exported Preview | Status |
|---|---|---|---|---|---|
| 1 | `/my-journey/cycle` | Desktop | `9e80552c08914e658739c16579f92202` | `01-cycle-records-desktop.png` | Retrieved & Inspected |
| 2 | `/my-journey/cycle` | Mobile | `d7f948a151774fe1a46036c1180cde33` | `02-cycle-records-mobile.png` | Retrieved & Inspected |
| 3 | `/my-journey/journal` | Desktop | `4bc52597e7534598ae0975b1fa9ae7a8` | `03-daily-journal-desktop.png` | Retrieved & Inspected |
| 4 | `/my-journey/journal` | Mobile | `d0d7126ed53a4a9c9f712ca7b9f4ca15` | `04-daily-journal-mobile.png` | Retrieved & Inspected |
| 5 | `/my-journey/medications` | Desktop | `32c67d7c04b44a3c9204adaa9c5e0711` | `05-medications-desktop.png` | Retrieved & Inspected |
| 6 | `/my-journey/medications` | Mobile | `fa61a7ff107f409a9386067f8e4efabb` | `06-medications-mobile.png` | Retrieved & Inspected |
| 7 | `/my-journey/reports` (Document Vault) | Desktop | `1828e8054b604dd0b368748cd20f4853` | `07-document-vault-desktop.png` | Retrieved & Inspected |
| 8 | `/my-journey/reports` (Document Vault) | Mobile | `a3bc361438444e8282bdc6b4e1a5ea81` | `08-document-vault-mobile.png` | Retrieved & Inspected |
| 9 | `/my-journey/appointments` | Desktop | `910c6cf703ce4eb59ed756ff55da45e1` | `09-appointments-desktop.png` | Retrieved & Inspected |
| 10 | `/my-journey/appointments` | Mobile | `62a7e7b509da43a7b24075a9eb391e1f` | `10-appointments-mobile.png` | Retrieved & Inspected |
| 11 | `/my-journey/timeline` | Desktop | `dfab3b7e1c1b45798bd8d445fd5e21ce` | `11-timeline-desktop.png` | Retrieved & Inspected |
| 12 | `/my-journey/timeline` | Mobile | `2647e25484644943894704a74b9636ba` | `12-timeline-mobile.png` | Retrieved & Inspected |
| 13 | `/my-journey/membership` | Desktop | `a3678c2cf1ba4b3da75b946c7638838f` | `13-membership-desktop.png` | Retrieved & Inspected |
| 14 | `/my-journey/membership` | Mobile | `22033ac6fa394a8e8f936b0d64acc299` | `14-membership-mobile.png` | Retrieved & Inspected |
| 15 | `/my-journey/settings` | Desktop | `f2e2c31c86c44e8095111517327f97ed` | `15-settings-desktop.png` | Retrieved & Inspected |
| 16 | `/my-journey/settings` | Mobile | `bb09fbaba2984ab5a19799abf2f813e2` | `16-settings-mobile.png` | Retrieved & Inspected |

---

## 2. Design-System Consistency & Visual Evaluation

### Strengths
1. **Coherent Private Workspace Shell:** All 8 desktop screens use the 256px persistent sidebar (`SORA` + `Private` badge, all 9 `JourneyShell.js` navigation links with active highlight, user profile + `Sign Out`) and warm ivory `#faf7f2` canvas with `#ffffff` hairline-bordered (`#e6ddd3`) surfaces.
2. **Purpose-Built Page Layouts (Not Repetitive Card Grids):**
   - `Cycle Records` pairs a calm monthly calendar with a structured log form and cycle history table.
   - `Daily Journal` provides a distraction-free writing surface with `8px` symptom toggles, mood, 1–5 energy selector, and chronological entries.
   - `Medications`, `Document Vault`, and `Appointments` use asymmetric 2-column table/list + side-form layouts.
   - `Timeline` uses a clean vertical guide with date markers and a calm empty-state BBT prompt.
   - `Membership` cleanly separates included free guides from the non-pushy locked `SORA+ Member Insights` panel.
   - `Settings` separates Profile, `Export My Journey Data (JSON)`, and a restrained `Type DELETE to confirm` Account Deletion section.

### Issues & Inconsistencies Found (Must Fix in Implementation)
1. **Sidebar Overlap on `11-timeline-desktop.png`:** The fixed 256px sidebar overlaps the left edge of the main content (`"rsonal Journey Timeline"` and `"ctivity"` clipped). In implementation, `JourneyShell.js` uses a flex/grid container so this overlap cannot occur.
2. **Table Clipping on `07-document-vault-desktop.png`:** The `Stored Documents` table's `NOTES` column clips on the right (`"reviewe"`) and pushes the `Download` / `Delete` actions out of view. In implementation, place `Upload Document` above or use responsive column wrapping so `Download` & `Delete` are always visible without horizontal overflow.
3. **Date Input Width on `05-medications-desktop.png`:** Side-by-side `Start Date` / `End Date` inputs in the narrow right column slightly clip `mm/dd/yy` under the calendar icon; stack them or widen the form column (`380px`).
4. **Filter Tab Consistency (`11`, `12` vs `09`):** `11` and `12` use pill-shaped (`9999px`) filter tabs, whereas `09-appointments-desktop.png` uses `8px` segmented/underline tabs. Standardize on `8px` tabs.
5. **Mid-Word Wrap on `12-timeline-mobile.png`:** `"AMH Lab Results_Apr2025.pdf u / ploaded"` wraps mid-word; use normal word wrapping (`overflow-wrap: break-word`) on titles.
6. **Extraneous Mobile Public Footer on `02` and `14`:** `02-cycle-records-mobile.png` and `14-membership-mobile.png` include a public-style footer at the bottom, whereas `04`, `06`, `08`, `10`, `12`, and `16` correctly omit it inside the authenticated `JourneyShell`. Keep authenticated pages free of the public footer.

---

## 3. Recommendation

**Recommendation: APPROVE BATCH B (with the 6 implementation-phase layout fixes above)**

All 16 My Journey sub-page designs are complete and ready to proceed to **Batch C (Remaining Tools & Education)** upon your approval. Application source code in `landing/src/` remains completely unchanged.
