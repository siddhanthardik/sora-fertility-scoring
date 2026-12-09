# SORA Fertility — Wave 3, Batch B: Clinic Portal & Clinic Authentication Visual Review

**Date:** 2026-12-06  
**Project:** SORA Fertility Redesign (Stitch Project ID: `4852751252885096001`)  
**Design System:** SORA Warm Botanical Editorial (`assets/12366701825955301591`)  
**Scope:** Wave 3, Batch B — 8 routes, 16 screens (8 Desktop + 8 Mobile)  
**Status:** Ready for User Review & Approval (Design-only; zero source code modified)

---

## 1. Routes & Screen Inventory

All 8 routes match `SORA_WAVE3_ROUTE_INVENTORY.md` and the actual source files under `landing/src/app/clinic/`:

| # | Route | Source File(s) | Desktop PNG | Desktop Stitch ID | Mobile PNG | Mobile Stitch ID |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `/clinic/login` | `src/app/clinic/login/page.js` | `01-clinic-login-desktop.png` | `cf45d340b44b49959b6d9e165bfd6ec1` | `02-clinic-login-mobile.png` | `c515d50233f54c55bee741719dc388fd` |
| 2 | `/clinic/register` | `src/app/clinic/register/page.js` | `03-clinic-register-desktop.png` | `b3b41c481dea4777bfd5e4d70da4df65` | `04-clinic-register-mobile.png` | `09c07bfe531c4e6bb5b95f87702bd51b` |
| 3 | `/clinic/forgot-password` | `src/app/clinic/forgot-password/page.js` | `05-clinic-forgot-password-desktop.png` | `96daf8f553ea4461a7dac467e4ceb8bb` | `06-clinic-forgot-password-mobile.png` | `56f0446c8dc147abb6fdadfc2115c2cc` |
| 4 | `/clinic/reset-password` | `src/app/clinic/reset-password/page.js` | `07-clinic-reset-password-desktop.png` | `3a498b0a86594289ba556785546f6642` | `08-clinic-reset-password-mobile.png` | `37dacf87d7ae4a34bad1deab34694063` |
| 5 | `/clinic` | `src/app/clinic/page.js`, `layout.js`, `LeadDetailsModal.js` | `09-clinic-dashboard-desktop.png` | `cdf8c0ad082e45ba9470d61325a64b82` | `10-clinic-dashboard-mobile.png` | `d567b83fcd554a858e56a0c035a19108` |
| 6 | `/clinic/widget` | `src/app/clinic/widget/page.js` | `11-clinic-widget-desktop.png` | `a284f1ee1ea74e18aa19339b3f4ee321` | `12-clinic-widget-mobile.png` | `9e2f5d47f35245cf957e671b817862bc` |
| 7 | `/clinic/billing` | `src/app/clinic/billing/page.js` | `13-clinic-billing-desktop.png` | `e556f70ddb2e48d7bff45b49a583f4c9` | `14-clinic-billing-mobile.png` | `8fede232c61848358e4240218158bcc0` |
| 8 | `/clinic/settings` | `src/app/clinic/settings/page.js` | `15-clinic-settings-desktop.png` | `bd2b49bcd90740cb9b4122e305af83ba` | `16-clinic-settings-mobile.png` | `cd90f9be727e4490afa3c83975d393c0` |

All 16 PNGs are saved in `landing/design-review/wave-3/batch-b-clinic-portal/`.

---

## 2. Visual & Functional Review by Screen

### A. Clinic Authentication Pages (Standalone Shell — `clinic/layout.js` `isAuthPage` branch)
1. **`/clinic/login` (`01`, `02`)**
   - **Layout & Shell:** Standalone Warm Ivory (`#faf7f2`) canvas with centered Pure White (`#ffffff`) editorial card and `#e6ddd3` hairline border. Zero public consumer navbar, footer, or clinic sidebar.
   - **Functionality Match:** Matches `login/page.js`: SORA wordmark, `"Welcome back"`, `"Sign in to your clinic dashboard."`, `Work Email` (`admin@clinic.com`), `Password` with inline `"Forgot Password?"` link and eye visibility toggle, Muted Rose (`#b85d6f`) `"Sign In"` CTA, and `"Don't have an account? Sign up here"`.
   - **Minor Note:** Mobile (`02`) includes a small `"Clinic Portal"` pill next to `SORA`; during Next.js implementation, keep this consistent across all 4 clinic auth cards (either subtle plain `"Clinic Portal"` text or omit the pill).

2. **`/clinic/register` (`03`, `04`)**
   - **Layout & Shell:** Standalone centered card sized cleanly for the 7-field clinic onboarding form. Desktop uses balanced two-column pairs (`Doctor's Name` + `Clinic Name`, `Clinic Website` + `City`); mobile stacks cleanly with `Country Code` + `Phone Number` side by side.
   - **Functionality Match:** Preserves all 7 fields from `register/page.js` (`doctorName`, `clinicName`, `countryCode` + `phone`, `website`, `city`, `email`, `password` with 8-char note and eye toggle), `"Sign Up"` button, and `"Already have an account? Log in here"`. No unverified compliance badges.

3. **`/clinic/forgot-password` (`05`, `06`)**
   - **Layout & Shell:** Clean standalone editorial card matching `/clinic/login`.
   - **Functionality Match:** `Work Email`, `"Send Reset Link"`, `"Remember your password? Sign in here"`.
   - **Minor Note:** Desktop (`05`) renders both the submit form and the calm confirmation banner simultaneously as a visual preview of the success state; in Next.js implementation, keep the existing mutually exclusive state (`success ? confirmationCard : form`).

4. **`/clinic/reset-password` (`07`, `08`)**
   - **Layout & Shell:** Clean standalone editorial card.
   - **Functionality Match:** `"Create New Password"`, `"Please enter your new password below."`, `New Password` (with 8-char helper and eye toggle), `Confirm New Password` (with eye toggle), and `"Reset Password"` button.

---

### B. Authenticated Clinic Portal Pages (`clinic/layout.js` Sidebar Shell)
All 4 authenticated pages share the exact `clinic/layout.js` navigation structure:
- **Desktop:** Fixed `256px` left sidebar (non-overlapping with main content) containing `SORA` wordmark, 4 nav links (`Leads Dashboard`, `Widget Embed`, `Billing`, `Settings`), and `Sign Out` pinned at the bottom. Active nav item uses soft rose highlight.
- **Mobile:** Compact top bar with `SORA` wordmark, `Clinic Portal` label, and hamburger drawer trigger (collapsed by default). No public consumer navbar or footer.

5. **`/clinic` — Leads Dashboard (`09`, `10`)**
   - **Functionality Match:** Preserves `Welcome` header, 3 KPI cards (`Total Leads`, `New / Uncontacted`, `High Risk Patients` — marked `(Sample)` in mockups), `Search leads...` input, 5-column table (`Date`, `Patient` name/email/phone, `Risk Band`, `Status` dropdown with `New` / `Contacted` / `Consultation Booked` / `Archived`, `Action` with `PDF Report` / `View Details`), and pagination (`Previous`, page numbers, `Next`).
   - **Visual Findings:**
     - Zero sidebar overlap on desktop (`09`).
     - **Minor implementation note:** On desktop row 3 (`Consultation Booked` select) and mobile card 2 (`Contacted` select), Stitch's select chevron is tight or omitted on longer option text; ensure `padding-right: 2rem` on `.statusSelect` during Next.js implementation.
     - `LeadDetailsModal.js` (opened on row click / `View Details`) is preserved in the interaction model and should be styled with the same Warm Botanical tokens during Phase 4 implementation.

6. **`/clinic/widget` — Widget Embed Center (`11`, `12`)**
   - **Functionality Match:** Preserves `Widget Embed Center` header, Card 1 `Your Embed Snippet` (`<script ...>` + `<div data-sora-fertility-widget></div>` + `Copy` button + `Using WordPress?` Custom HTML instructions), and Card 2 `Customization & Security` (`Primary Brand Color` color picker + hex input, `Button Text`, `Allowed Domains (CORS)` with comma-separated hint, and `Save Configuration` button).
   - **Visual Findings:** Clean, legible monospace wrapping on both desktop (`11`) and mobile (`12`).

7. **`/clinic/billing` — Billing & Plans (`13`, `14`)**
   - **Functionality Match:** Preserves `Upgrade Your Plan` header, 3-tier plan grid (`Starter` Free `Current Plan`, `Growth` with `Most Popular` badge and `Upgrade to Growth`, `Enterprise` with `Upgrade to Enterprise`), and Razorpay checkout integration note (`Payments processed securely via Razorpay.`).
   - **Visual Findings:** Equal-height cards on desktop (`13`) and clean vertical stacking on mobile (`14`). Note that actual plan names, INR prices, and feature arrays come dynamically from `/api/packages` at runtime.

8. **`/clinic/settings` — Clinic Settings (`15`, `16`)**
   - **Functionality Match:** Preserves `Clinic Settings` header and 3 structured sections: `General Profile` (`Clinic Name *`, `Owner Name`), `Notifications & Contact` (`Login Email (Read-only)` disabled input + support hint, `Lead Notification Email`), and `Security` (`New Password` with `"Leave blank to keep current password"`), plus `Save Settings` button.
   - **Visual Findings:** On mobile (`16`), the placeholder `"Leave blank to keep current password"` is clipped by 1 character (`passwor`) before the eye icon; adjust input right-padding or placeholder wording (`"Leave blank to keep current"`) during Next.js implementation.

---

## 3. Consistency & Readiness Verdict

- **Design System Adherence:** 100% consistent with `SORA Warm Botanical Editorial` (`#faf7f2` canvas, `#ffffff` cards, `#e6ddd3` hairline borders, `#b85d6f` primary accent, Playfair Display headings, Inter UI text).
- **Functional Fidelity:** All 8 routes, fields, states, and portal navigation items match the existing Next.js codebase without inventing unsupported metrics or compliance badges.
- **Unresolved Issues:** None blocking approval; 3 minor CSS polish notes (`statusSelect` chevron padding, mutually exclusive `forgot-password` success state, mobile password placeholder truncation) are documented above for Phase 4 implementation.

**Next Step:** Awaiting user approval of Wave 3 Batch B before proceeding to Batch C.
