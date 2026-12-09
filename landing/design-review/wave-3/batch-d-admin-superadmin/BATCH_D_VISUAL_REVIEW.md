# SORA Fertility — Wave 3, Batch D: Admin & Superadmin Visual Review

**Date:** 2026-12-06  
**Project:** SORA Fertility Redesign (Stitch Project ID: `4852751252885096001`)  
**Design System:** SORA Warm Botanical Editorial (`assets/12366701825955301591`)  
**Route Inventory:** `SORA_WAVE3_BATCH_D_ROUTE_INVENTORY.md`  
**Scope:** Wave 3, Batch D — 2 Routes, 8 Screens (4 Desktop + 4 Mobile)  
**Status:** Complete & Ready for User Approval (Design-only; `landing/src/` untouched)

---

## 1. Route Coverage & Screen Matrix

No separate `/admin` route exists in `landing/src/app/`. All platform administration lives under `/superadmin` and `/superadmin/memberships`:

| # | Route / View | Desktop PNG | Desktop Stitch ID | Mobile PNG | Mobile Stitch ID |
|---|---|---|---|---|---|
| 1 | `/superadmin` (Auth Gate) | `01-superadmin-auth-desktop.png` | `f5dec6491abd48119e73a83a6b1193f7` | `02-superadmin-auth-mobile.png` | `e563a55efba6419dae1675449869cc38` |
| 2 | `/superadmin` (Network Clinics Dashboard) | `03-superadmin-clinics-desktop.png` | `438931c3fa694546ba0bf1ef5145339e` | `04-superadmin-clinics-mobile.png` | `c55affaad3494c4e93d94e3bc0027ae8` |
| 3 | `/superadmin?tab=leads` (Leads Management) | `05-superadmin-leads-desktop.png` | `8f555de1908f4e4599a9ba90bac7435b` | `06-superadmin-leads-mobile.png` | `b98c42b921784ee69f17544e2cbabfff` |
| 4 | `/superadmin/memberships` (Consumer Memberships) | `07-superadmin-memberships-desktop.png` | `914ecb58b30c4c8fb18729f3fdb4928d` | `08-superadmin-memberships-mobile.png` | `8e143108b7ac496ba1a3f1cf4f52170c` |

All 8 PNGs are exported in `landing/design-review/wave-3/batch-d-admin-superadmin/` and visually inspected.

---

## 2. Visual & Functional Review

### A. `/superadmin` — Authentication Gate (`01`, `02`)
- **Shell & Boundaries:** Standalone Warm Ivory (`#faf7f2`) canvas with centered Pure White (`#ffffff`) card, no public consumer navbar, footer, or operations sidebar.
- **Functionality:** Matches `superadmin/page.js` password gate (`Enter access code...`, `Authenticate` -> `POST /api/superadmin/session`).
- **Correction Note:** `01` and `02` include a security footer claiming *"All authentication attempts and session activities are logged..."*. During Phase 4 Next.js implementation, omit that claim or replace it with truthful copy (*"Restricted to authorized SORA platform administrators."*) because `/api/superadmin/session` does not expose an auth audit log.

### B. `/superadmin` — Network Clinics Dashboard (`03`, `04`)
- **Shell:** Fixed `256px` left sidebar (non-overlapping) on desktop with all 9 existing tabs (`Registered Clinics`, `Leads Management`, `Add New Clinic`, `Package Manager`, `SEO Management`, `Blog Management`, `Growth Intelligence`, `Subscribers`, `Platform Settings`), `Consumer Memberships` link, and `Sign Out` at bottom.
- **Data Integrity:** Summary strip (`Total Clinics`, `Active`, `Pending Auth`, `Assessments`) and 3 tenant rows are clearly labeled `Sample` / `Illustrative Clinic A–C` with zero fake revenue or decorative charts.
- **Functionality:** Preserves search (`name`, `ownerName`, `ownerEmail`, `clinicId`), 5-column table (`Clinic Profile`, `Usage`, `Subscription` dropdown, `Status` + `Verification` dropdowns, `Controls` `Setup` / `Code`), and pagination.
- **Correction Note:** On desktop (`03`), the `STATUS` column select chevrons (`ACTIVE`, `VERIFIED`, `PENDING`) crowd/overlap the last character of the label. During Phase 4 implementation, add `padding-right: 1.75rem` to `.selectInput`.

### C. `/superadmin?tab=leads` — Leads Management (`05`, `06`)
- **Data Privacy:** Uses redacted example rows (`Illustrative Lead 1–3`, `lead1@example.com`, `+1 (555) 010-1001`) with zero real PHI.
- **Functionality:** Preserves `SuperadminLeads.js` (`Refresh`, `Search leads by name, email, or phone...`, 5 columns `Name`, `Contact`, `Clinic`, `Triage Tier`, `Captured Date`, and click-to-open `LeadDetailsModal`).
- **Correction Note (Mobile `06`):** Stitch rendered the mobile navigation drawer open alongside the main viewport (`1356px` wide) with a shortened 4-item nav list (`Leads`, `Clinics`, `Audit Log`, `Settings`). During Phase 4 implementation, keep the mobile drawer collapsed by default and render the exact 9 Superadmin tabs + `Consumer Memberships` + `Sign Out`.

### D. `/superadmin/memberships` — Consumer Memberships Console (`07`, `08`)
- **Shell & Security:** Dedicated operations layout with `Back to Superadmin` link, no consumer navbar or public footer.
- **Functionality & Destructive Confirmations:** Preserves all 4 operational sections from `superadmin/memberships/page.js`:
  1. `Grant Membership to Consumer` (email lookup -> `Find User`, matched user row, `User UUID`, `Plan` select, `Optional expiry date`, `Notes`, `Grant Membership`).
  2. `Membership Plans` (active/inactive status + `Deactivate` toggle + inline `Save Plan` form).
  3. `User Memberships` (`Revoke` destructive action + inline confirmation bar: `"Confirm revocation of this active membership?"` `[Cancel]` `[Confirm Revoke]`).
  4. `Recent Membership Audit Events` (chronological tabular log).
- **Correction Note (Mobile `08`):** The matched-user confirmation pill (`sample.user@example.com (uuid-sample-01) • Matched`) overflows the right edge of the card on 390px mobile. During Phase 4 implementation, render matched user results as a wrapping block (`overflow-wrap: anywhere` / stacked email and UUID) with zero horizontal overflow.

---

## 3. Unresolved Issues & Implementation Checklist

1. **Select chevron padding (`03`):** Add `padding-right: 1.75rem` on inline status/plan `<select>` controls in `/superadmin`.
2. **Mobile drawer state & nav parity (`06`):** Ensure mobile `/superadmin` drawer is collapsed by default and lists all 9 tabs + `Consumer Memberships` + `Sign Out` (remove Stitch's invented `Audit Log` item from the `/superadmin` drawer).
3. **Mobile matched-user pill overflow (`08`):** Replace single-line `nowrap` pill on `/superadmin/memberships` with wrapping block layout.
4. **Truthful auth gate notice (`01`, `02`):** Do not claim login-attempt audit logging on `/superadmin` gate unless backed by the API.
5. **Remaining `/superadmin` tabs & modals:** Tabs 3–9 (`Add New Clinic`, `Package Manager`, `SEO Management`, `Blog Management`, `Growth Intelligence`, `Subscribers`, `Platform Settings`) and `Clinic Setup` / `LeadDetailsModal` modals will inherit the exact same `256px` sidebar shell, `#faf7f2` canvas, `#ffffff` hairline cards, and `8px` control radius during Phase 4 implementation.

**Next Step:** Awaiting explicit user approval of Wave 3 Batch D before beginning Phase 4 (Next.js Implementation).
