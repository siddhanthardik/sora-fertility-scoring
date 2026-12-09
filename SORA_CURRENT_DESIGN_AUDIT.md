# SORA Fertility — Current Design Audit

## 1. Visual & Architectural Overview

The current SORA application has **two conflicting visual languages** coexisting in production:

1. **Newer "Warm Clinical Editorial" Token System (`src/app/globals.css`, `Navbar`, `Footer`, `/my-journey/*`, `/membership`, `/products`):**
   - **Palette:** Warm Ivory (`#faf7f2`, `#f4efe8`), Pure White (`#ffffff`), Muted Rose (`#b85d6f`), Calm Sage (`#5e7c6b`), Warm Sand Gold (`#c9a87c`), Deep Charcoal (`#242124`).
   - **Typography:** `Outfit` (display), `Inter` (sans), `Playfair Display` (serif — imported in `globals.css` but underutilized).
   - **Tokens:** `--radius-control: 8px`, `--radius-card: 12px`, `--radius-panel: 16px`, subtle borders (`#e9e2d9`).

2. **Legacy Hardcoded UI Styles (`/tools/*`, `/sample-report`, `/pcos-assessment`, `/crm`, `/clinic/*`, `/superadmin`):**
   - **Hardcoded Colors:** Neon pink (`#ff2a5f`), cold Tailwind slate (`#1e293b`, `#64748b`, `#f8fafc`, `#e2e8f0`, `#f3f4f6`), and `#fafafa` backgrounds that clash with Warm Ivory (`#faf7f2`).
   - **Font Overrides:** Several tool pages (e.g. `src/app/tools/ovulation-calculator/page.js`) override `fontFamily: 'system-ui, -apple-system, sans-serif'` inline, bypassing `Outfit` / `Inter`.
   - **Heavy Radii & Shadows:** Legacy `borderRadius: '24px'` cards and generic drop shadows (`0 10px 25px -5px rgba(0,0,0,0.05)`).

---

## 2. Component & Styling Audit

| Area | Current State | Key Issues Identified |
|---|---|---|
| **Component Library** | No unified UI component library (no Astryx, Radix, or shadcn installed). Custom CSS Modules + inline styles. | High duplication of buttons, form inputs, cards, modals, and badges across 20+ `.module.css` files and inline `style={{...}}` blocks. |
| **Navigation (`Navbar.js`, `Footer.js`)** | Functional 4-group dropdown navbar (`Fertility Journey`, `PCOS`, `Free Tools`, `Learn`) + `My Journey` CTA. | Dropdowns and mobile accordion work well, but several routes (`/sample-report`, `/widget`) omit `Navbar`/`Footer` entirely or use a separate `ClinicNavbar.js` with different styling. |
| **Homepage (`ClientHome.js`)** | Long vertical stack of offering cards, 7-item tool grid, journey preview, blog cards. | Relies on repetitive card grids and generic SaaS section pacing rather than an editorial, art-directed women's wellness layout. |
| **Assessments (`QuizWizard.js`, `PcosWizard.js`)** | 1,600+ line monolithic client component (`QuizWizard.js`) mixing step state, scoring payload, UI rendering, and report output. | Needs visual elevation (calmer progress indicator, refined radio/option cards, editorial result hierarchy) without touching scoring logic. |
| **Free Tools (`/tools/*`)** | Shared `.toolLayout` / `.tool-page-wrapper` classes in `globals.css` paired with inline styles per tool. | Visually disconnected from the SORA brand; inconsistent spacing, `#ff2a5f` accents, and cold slate surfaces. |
| **My Journey (`/my-journey/*`)** | Clean `JourneyShell.js` sidebar + mobile drawer using `journey.module.css` and warm ivory tokens. | Already closest to the target direction, but forms, empty states, tables, and charts (`recharts`) lack unified Astryx primitives and micro-interactions. |
| **Clinic Portal & Superadmin** | Separate `clinicLayout.module.css` and a 1,620-line `superadmin/page.js`. | Dense, utilitarian admin tables and modals; inconsistent with the refined SORA brand system. |

---

## 3. Responsiveness & Accessibility Observations

- **Mobile-first grids** exist in `globals.css` for `/tools/*` (hiding the 300px ad aside below `960px` to prevent blank blocks).
- **Focus states:** `globals.css` defines `:focus-visible` with `2px solid var(--color-rose)`, which is good, though inline-styled elements in legacy pages sometimes override or omit accessible labels/contrast.
- **Typography scale:** `h1`-`h6` all default to `Outfit` `font-weight: 700`; `Playfair Display` is loaded from Google Fonts but rarely applied for editorial warmth.

---

## 4. Summary of Redesign Opportunities

1. **Unify under one SORA Design System** (Warm Ivory, Soft Botanical Sage, Muted Rose, Editorial Serif + Sans pairing) using **Meta Astryx** tokens and components.
2. **Eliminate legacy `#ff2a5f` / `#f8fafc` inline styles** across `/tools/*`, `/sample-report`, and `/pcos-assessment`.
3. **Standardize form controls, buttons, cards, and navigation shells** across Consumer, Assessment, Journey, and Clinic surfaces.
4. **Upgrade visual hierarchy** from repetitive multi-card grids to calm, editorial layouts with restrained borders, purposeful motion, and mobile-first ergonomics.
