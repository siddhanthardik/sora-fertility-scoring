# SORA Fertility — Design System Specification

**Theme Name:** Warm Clinical Editorial
**Applies To:** All consumer-facing public pages, fertility tools, auth flows, My Journey workspace, membership, commerce, and consumer admin surfaces.

---

## 1. Colour Tokens

| Token | Value | Usage |
|---|---|---|
| `--color-ivory` | `#FAF7F2` | Primary page canvas |
| `--color-ivory-soft` | `#F4EFE8` | Subtle alternating editorial bands & table headers |
| `--color-surface` | `#FFFFFF` | Primary structured panels & forms |
| `--color-surface-elevated` | `#FDFBF7` | Soft secondary panels & sidebars |
| `--color-charcoal` | `#242124` | Primary headings & body text |
| `--color-charcoal-muted` | `#5C5658` | Secondary descriptions & labels |
| `--color-charcoal-subtle` | `#7D7678` | Metadata & helper text |
| `--color-rose` | `#B85D6F` | Restrained brand accent & primary action fill |
| `--color-rose-hover` | `#9F485A` | Primary button hover & active accent |
| `--color-rose-tint` | `#F8ECEE` | Soft alert / rose status background |
| `--color-sage` | `#5E7C6B` | Positive, clinical, and informational accent |
| `--color-sage-tint` | `#EDF2EE` | Confirmed / active / healthy status tint |
| `--color-border` | `#E6DDD3` | Default hairline borders (`1px solid`) |
| `--color-border-strong` | `#CFC3B6` | Form inputs & hover borders |

---

## 2. Typography Scale

- **Display / Headings (`--font-display`: `Outfit`):**
  - Hero H1: `clamp(2.15rem, 4vw, 3.1rem)`, weight `600`–`700`, line-height `1.14`, letter-spacing `-0.02em`
  - Page H1: `clamp(1.65rem, 2.8vw, 2.25rem)`, weight `600`, line-height `1.2`
  - Section H2: `clamp(1.35rem, 2.2vw, 1.75rem)`, weight `600`, line-height `1.25`
  - Subsection H3: `1.125rem`, weight `600`, line-height `1.35`
- **Body & UI (`--font-sans`: `Inter`):**
  - Lead / Body LG: `1.0625rem` (`17px`), line-height `1.65`
  - Body Default: `0.9375rem`–`1rem` (`15–16px`), line-height `1.6`
  - Caption / Meta: `0.8125rem` (`13px`), line-height `1.45`
  - Eyebrow / Label: `0.75rem` (`12px`), uppercase, letter-spacing `0.06em`, weight `600`

---

## 3. Shape & Elevation Discipline

- **Control Radius (`--radius-control: 8px`):** Used for **all** primary buttons, secondary buttons, form inputs, selects, textareas, and navigation items.
- **Card / Panel Radius (`--radius-card: 12px`, `--radius-panel: 16px`):** Used for structured forms, tables, and content containers.
- **Pill Radius (`--radius-pill: 9999px`):** Reserved **strictly** for compact status indicators (`Active`, `Free`, `Private`, `Upcoming`), small filter chips, and compact category labels — **never** for standard buttons or large CTAs.
- **Elevation:** Prefer `1px solid var(--color-border)` hairlines over drop shadows; reserve subtle shadow (`0 2px 10px rgba(36, 33, 36, 0.04)`) only for dropdown menus and active modals.

---

## 4. Interactive Controls & Accessibility

- **Button Heights:** Default `42px` (`padding: 0 18px`), Compact `36px` (`padding: 0 14px`), Large Hero/CTA `46px` (`padding: 0 22px`).
- **Focus Ring:** `outline: 2px solid var(--color-rose); outline-offset: 2px;` on `:focus-visible`.
- **Responsive Breakpoints:** `1440px` (max container `1200px`), `1280px` (laptop), `768px` (tablet), `390px` (mobile, zero horizontal overflow).
