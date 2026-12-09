# SORA Fertility — Visual Design System

**Theme Name:** SORA Warm Botanical Editorial  
**Astryx Theme Slug:** `sora` (`themes/sora/soraTheme.ts`)  
**Target Aesthetic:** International fertility & women's wellness editorial brand — calm, warm ivory surfaces, soft botanical sage, muted rose accents, refined serif/sans typography, restrained hairline borders, and zero sterile hospital or generic SaaS tropes.

---

## 1. Visual Direction & Guardrails

### What SORA Emulates
- **Warm Ivory & Botanical Calm:** Linen-like ivory canvases (`#FAF7F2`, `#F4EFE8`) paired with crisp white structured cards (`#FFFFFF`) and botanical sage (`#5E7C6B`).
- **Editorial Typography:** Expressive editorial serif (`Playfair Display`) for primary hero/section headlines paired with clean geometric sans (`Outfit`) for UI headings and `Inter` for high-legibility forms, clinical explanations, and long-form reading.
- **Restrained Elevation:** `1px solid` warm stone hairlines (`#E6DDD3`) over heavy drop shadows; soft ambient elevation only on floating menus, popovers, and active modals.
- **Sophisticated Interactive Controls:** Tactile `8px` control radii, clear `:focus-visible` rose rings, smooth `180ms–240ms` cubic-bezier transitions, and generous mobile touch targets (`>= 44px`).

### What SORA Explicitly Avoids
- Generic AI-generated SaaS layouts and repetitive 3-card feature rows.
- Excessive rounded cards (`24px` pill-box cards) or pill-shaped primary CTA buttons.
- Unnecessary gradients, neon pinks (`#FF2A5F`), cold Tailwind slates (`#F8FAFC` / `#1E293B`), or overused glassmorphism.
- Excessive decorative icons inside every heading or bullet.
- Generic sterile medical website aesthetics.

---

## 2. Color System & Astryx Token Mapping

| Semantic Role | Hex (Light) | CSS / Legacy Token | Astryx Token (`@astryxdesign/core`) | Usage |
|---|---|---|---|---|
| **Primary Canvas** | `#FAF7F2` | `--color-ivory` | `--color-background-body` | Main page background |
| **Muted / Band Surface** | `#F4EFE8` | `--color-ivory-soft` | `--color-background-muted` | Editorial alternating bands, table headers, subtle containers |
| **Elevated Surface** | `#FFFFFF` | `--color-surface` | `--color-background-surface` / `--color-background-card` | Forms, structured panels, modals, assessment cards |
| **Soft Elevated Surface** | `#FDFBF7` | `--color-surface-elevated` | — | Sidebars (`JourneyShell`), secondary callouts |
| **Primary Text** | `#242124` | `--color-charcoal` | `--color-text-primary` | Headlines, body copy, form values |
| **Secondary Text** | `#5C5658` | `--color-charcoal-muted` | `--color-text-secondary` | Descriptions, subtitles, labels |
| **Subtle / Meta Text** | `#7D7678` | `--color-charcoal-subtle` | — | Helper text, timestamps, captions |
| **Primary Brand Accent** | `#B85D6F` | `--color-rose` | `--color-accent` | Primary CTAs, active indicators, focus rings |
| **Primary Accent Hover** | `#9F485A` | `--color-rose-hover` | — | Primary button hover |
| **On-Accent Text** | `#FFFFFF` | — | `--color-on-accent` | Text on rose primary buttons |
| **Botanical Secondary** | `#5E7C6B` | `--color-sage` | `--color-success` | Clinical/botanical badges, positive status, secondary highlights |
| **Warm Sand Gold** | `#C9A87C` | `--color-gold` | `--color-warning` (amber text `#82551B`) | Editorial accents, milestone markers, caution states |
| **Hairline Border** | `#E6DDD3` | `--color-border` | `--color-border` | Default card, divider, and table borders |
| **Control / Input Border** | `#CFC3B6` | `--color-border-strong` | `--color-border-control` / `--color-border-emphasized` | Form inputs, checkboxes, radios, hover borders |
| **Clinical Risk — Low** | `#EDF2EE` / `#395745` | `--color-risk-green-*` | `--color-success` | Optimal / low-risk indicators |
| **Clinical Risk — Moderate** | `#FBF2E3` / `#82551B` | `--color-risk-amber-*` | `--color-warning` | Moderate / monitor indicators |
| **Clinical Risk — High** | `#FAE8EA` / `#913443` | `--color-risk-red-*` | `--color-error` | High-priority clinical flags |

---

## 3. Typography Rules

- **Editorial Display (`--font-serif`: `'Playfair Display', Georgia, serif`):**
  - Used for Hero H1s, editorial pull-quotes, and featured story headlines.
  - Hero H1: `clamp(2.25rem, 4.2vw, 3.25rem)`, weight `600`, line-height `1.12`, letter-spacing `-0.02em`.
- **UI Display (`--font-display` / Astryx `--font-family-heading`: `'Outfit', system-ui, sans-serif`):**
  - Used for Page H1s (dashboards/tools), Section H2s, Card/Panel H3s, and numeric KPIs.
  - Page H1: `clamp(1.65rem, 2.8vw, 2.25rem)`, weight `600`, line-height `1.2`.
  - Section H2: `clamp(1.35rem, 2.2vw, 1.75rem)`, weight `600`, line-height `1.25`.
  - Subsection H3: `1.125rem`, weight `600`, line-height `1.35`.
- **Body & Controls (`--font-sans` / Astryx `--font-family-body`: `'Inter', system-ui, sans-serif`):**
  - Body Lead: `1.0625rem` (`17px`), line-height `1.65`.
  - Body Default: `0.9375rem–1rem` (`15–16px`), line-height `1.6`.
  - Caption / Meta: `0.8125rem` (`13px`), line-height `1.45`.
  - Eyebrow / Overline: `0.75rem` (`12px`), uppercase, letter-spacing `0.08em`, weight `600`.

---

## 4. Spacing, Layout & Shape Discipline

- **Base Unit:** `4px` / `8px` (`--spacing-1` to `--spacing-12` in Astryx).
- **Container Widths:**
  - Public editorial max-width: `1200px` with `24px` mobile / `40px` desktop horizontal padding.
  - Focused reading & forms (assessments, calculators, auth): `680px–760px` max-width.
  - App shells (`/my-journey`, `/clinic`): `256px` persistent desktop sidebar + fluid content area (`max-width: 1120px`).
- **Radius Tokens:**
  - `--radius-inner`: `4px` (checkboxes, small tags)
  - `--radius-element` / `--radius-control`: `8px` (all buttons, inputs, selects, nav items)
  - `--radius-container` / `--radius-card`: `12px` (cards, tables, panels)
  - `--radius-page`: `16px` (hero containers, modals)
  - `--radius-full`: `9999px` (strictly compact status badges & avatars — **never** primary buttons)
- **Shadows:**
  - `--shadow-low`: `0 1px 2px rgba(36, 33, 36, 0.04), 0 2px 8px rgba(36, 33, 36, 0.03)`
  - `--shadow-med`: `0 2px 6px rgba(36, 33, 36, 0.05), 0 8px 20px rgba(36, 33, 36, 0.04)`
  - `--shadow-high`: `0 4px 12px rgba(36, 33, 36, 0.06), 0 16px 36px rgba(36, 33, 36, 0.06)`

---

## 5. Component & Astryx Adoption Strategy

- **Use Meta Astryx (`@astryxdesign/core`)** for foundational primitives wrapped in `<Theme theme={themes[defaultThemeSlug]} mode="light">`:
  - Layout & Shell: `AppShell`, `Layout`, `Stack`, `Cluster`
  - Interactive Controls: `Button`, `TextInput`, `Select`, `Textarea`, `Checkbox`, `RadioGroup`, `Switch`, `Tabs`, `Modal`, `Drawer`
  - Feedback & Display: `Badge`, `Banner`, `Card`, `Table`, `Skeleton`, `Spinner`, `Tooltip`
- **Retain & Restyle Existing Specialized Components** (where replacement provides no benefit):
  - `QuizWizard.js` & `PcosWizard.js` (clinical branching & scoring engine preserved; UI primitives upgraded to SORA tokens/Astryx controls)
  - `PremiumReportTemplate.js` & `PcosReportTemplate.js` (A4 PDF export layout preserved)
  - `RichTextEditor.js` (TipTap blog CMS in `/superadmin`)
  - `recharts` visualizations in `/my-journey` (themed with SORA palette tokens)
  - `AdsterraAd.js` & `MarketingScripts.js` (monetization & analytics preserved)

---

## 6. Motion & Responsive Breakpoints

- **Motion:** Purposeful, calm transitions (`180ms–240ms cubic-bezier(0.25, 0.8, 0.25, 1)`). Respect `prefers-reduced-motion: reduce`. No continuous floating/pulsing loops on clinical forms.
- **Breakpoints:**
  - Mobile: `390px` (single-column, `>= 44px` tap targets, zero horizontal overflow)
  - Tablet: `768px` (2-column editorial splits, collapsible navigation drawer)
  - Laptop / Desktop: `1280px` / `1440px` (asymmetric editorial grids, persistent sidebars for `/my-journey` and `/clinic`)
