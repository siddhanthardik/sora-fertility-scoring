---
name: SORA Warm Botanical Editorial
colors:
  background: '#faf7f2'
  background-elevated: '#fdfbf7'
  surface: '#ffffff'
  surface-muted: '#f4efe8'
  surface-rose-tint: '#f8ecee'
  surface-sage-tint: '#edf2ee'
  text-primary: '#242124'
  text-secondary: '#5c5658'
  text-muted: '#7d7678'
  primary: '#b85d6f'
  primary-hover: '#9f485a'
  on-primary: '#ffffff'
  secondary: '#5e7c6b'
  secondary-hover: '#4c6858'
  on-secondary: '#ffffff'
  accent-gold: '#c9a87c'
  border: '#e6ddd3'
  border-strong: '#cfc3b6'
  border-rose: '#e8c9cf'
  border-sage: '#c5d5ca'
  status-success-bg: '#edf2ee'
  status-success-text: '#395745'
  status-warning-bg: '#fbf2e3'
  status-warning-text: '#82551b'
  status-error-bg: '#fae8ea'
  status-error-text: '#913443'
typography:
  editorial-display:
    fontFamily: Playfair Display
    fontSize: 48px
    fontWeight: '600'
    lineHeight: 54px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Outfit
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.01em
  title-md:
    fontFamily: Outfit
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  body-lg:
    fontFamily: Inter
    fontSize: 17px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 24px
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.08em
rounded:
  inner: 4px
  element: 8px
  container: 12px
  page: 16px
  pill: 9999px
spacing:
  base: 8px
  container-margin: 24px
  gutter: 24px
  section-padding: 80px
---

## Brand & Style

SORA Fertility is an international reproductive-health and women's wellness companion. Its visual language combines **editorial warmth** with **clinical clarity** — warm ivory canvases (`#FAF7F2`), soft botanical sage (`#5E7C6B`), muted rose (`#B85D6F`), and warm charcoal typography (`#242124`).

## Layout & Anti-Pattern Rules

- **Editorial Asymmetry over Repetitive Grids:** Vary section rhythms with split editorial compositions, numbered steps, and focused single-column tools rather than repetitive 3-card rows.
- **Restrained Surfaces:** Prefer `1px solid #E6DDD3` hairline borders on `#FFFFFF` or `#FAF7F2` surfaces; avoid heavy drop shadows, neon pinks, cold slates, glassmorphism, or decorative gradients.
- **Control Discipline:** All buttons and form inputs use `8px` border radius (`--radius-element`). Pill radius (`9999px`) is reserved strictly for compact status badges.
- **Typography Pairing:** `Playfair Display` for editorial hero/story headlines, `Outfit` for UI section headings and metrics, `Inter` for body copy, forms, and clinical explanations.
