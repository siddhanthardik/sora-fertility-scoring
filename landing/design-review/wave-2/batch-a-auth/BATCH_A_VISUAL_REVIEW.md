# SORA Fertility — Wave 2, Batch A (Authentication) Visual Review

**Stitch Project:** `SORA Fertility Redesign` (`projects/4852751252885096001`)  
**Design System:** `SORA Warm Botanical Editorial` (`assets/12366701825955301591`)  
**Export Location:** `landing/design-review/wave-2/batch-a-auth/`  

---

## 1. Screen Inventory & Export Status (8 / 8 Retrieved)

| # | Route | Device | Stitch Screen ID | Exported Preview | Status |
|---|---|---|---|---|---|
| 1 | `/my-account/login` | Desktop | `adc36cd982d94db5bc8dd5155527e3cb` | `01-login-desktop.png` | Retrieved & Inspected |
| 2 | `/my-account/login` | Mobile | `b403abb5176740788ce774954aaab4c4` | `02-login-mobile.png` | Retrieved & Inspected |
| 3 | `/my-account/register` | Desktop | `c434b24e9540416da22dca8696896a47` | `03-register-desktop.png` | Retrieved & Inspected |
| 4 | `/my-account/register` | Mobile | `f9a8552ef89c4beaa7d5651f0809585f` | `04-register-mobile.png` | Retrieved & Inspected |
| 5 | `/my-account/forgot-password` | Desktop | `2da227b09c7e4055b18cacbb6d6c3846` | `05-forgot-password-desktop.png` | Retrieved & Inspected |
| 6 | `/my-account/forgot-password` | Mobile | `0062e53ea7904186b67b171d48373655` | `06-forgot-password-mobile.png` | Retrieved & Inspected |
| 7 | `/my-account/reset-password` | Desktop | `5c0deb73350449d4acd2684d392c89f9` | `07-reset-password-desktop.png` | Retrieved & Inspected |
| 8 | `/my-account/reset-password` | Mobile | `72de3298a4b4461c920b875d105aa24c` | `08-reset-password-mobile.png` | Retrieved & Inspected |

---

## 2. Design-System Consistency & Visual Evaluation

### Strengths
1. **Unified Header & Control Geometry:** All 8 screens use a consistent rectangular `8px`-radius `My Journey` primary button in the header and `8px` inputs/buttons inside the auth cards — completely resolving the Wave 1 capsule/outline drift.
2. **Calm, Private Editorial Tone:** Warm ivory (`#faf7f2`) canvas, crisp white (`#ffffff`) hairline-bordered (`#e6ddd3`) auth cards (`460px–480px`), `Playfair Display` headings, and `Inter` labels/copy create a reassuring, non-clinical, privacy-first experience.
3. **Zero Decorative Clutter:** Eyebrow labels (`PRIVATE PERSONAL WORKSPACE`, `PRIVATE PERSONAL ACCOUNT`, `ACCOUNT RECOVERY`) are clean uppercase text without unnecessary pill wrappers.
4. **Functional Fidelity:** Preserves all real fields and flows from `landing/src/app/my-account/*` (optional Display Name, Email, Password with visibility eye toggle, `8+ characters, letter & number` rule, Privacy/Terms consent checkbox, `?confirmed=1` / error / reset confirmation states, and recovery navigation).

### Minor Deviations & Implementation Notes
1. **Footer Column Count on `05-forgot-password-desktop.png`:** `05` renders 2 footer link columns (`Explore`, `Legal`), whereas `01`, `03`, and `07` render the canonical 3-column footer (`Explore`, `Company & Account`, `Legal`). Implementation uses the shared `Footer.js` component so this will be 100% consistent.
2. **Inline Confirmation Preview on `05`:** `05` displays the confirmation banner inline below `Send Reset Link` as a state preview; in implementation this banner renders conditionally upon `POST /api/my-account/forgot-password` success (and error banners render conditionally with `role="alert"`).
3. **Accessibility:** Ensure the password visibility toggle button includes `aria-label="Show password"` / `"Hide password"` and `aria-pressed`, and keep `12px–13px` helper text at `#5c5658` for WCAG AA contrast.

---

## 3. Recommendation

**Recommendation: APPROVE BATCH A**

All 8 authentication screens (desktop and mobile) adhere to the SORA Warm Botanical Editorial design system and are ready to proceed to **Batch B (My Journey)** upon your approval.
