# SORA Fertility — Design Component Inventory (Wave 1)

This inventory maps the reusable UI patterns established across the 12 Wave 1 Stitch screens to Meta Astryx (`@astryxdesign/core`) primitives and existing SORA components to retain.

---

## 1. Navigation & App Shells

| Component | Used On | Astryx / Implementation Mapping | Notes |
|---|---|---|---|
| `TopNavBar` | `/`, `/fertility-assessment`, `/pcos-assessment`, `/tools`, `/tools/*` | Retain `Navbar.js` structure + `Button` / `Drawer` (mobile) | 4 dropdown groups + `My Journey` CTA; active group indicator |
| `SiteFooter` | All public & tool pages | Retain `Footer.js` structure + SORA tokens | 3-column link directory + medical disclaimer banner |
| `JourneySidebarShell` | `/my-journey/*` | `AppShell` / `JourneyShell.js` | 256px persistent desktop sidebar (`Private` badge, 9 nav links, email + `Sign Out`); mobile drawer |
| `EditorialBreadcrumb` | `/fertility-assessment`, `/pcos-assessment`, `/tools/*` | `Text` + `Link` | Clean `Section / Page` path above focused workspaces |

---

## 2. Layout & Editorial Containers

| Component | Used On | Astryx / Implementation Mapping | Notes |
|---|---|---|---|
| `EditorialHeroSplit` | `/` | `Layout` / CSS Grid | Asymmetric text + portrait frame with hairline border |
| `StaggeredEditorialRow` | `/` | `Layout` / CSS Grid | Alternating image/copy rows replacing 3-card SaaS grids |
| `ToolWorkspaceLayout` | `/tools`, `/tools/ovulation-calculator` | `Layout` + `Stack` | `max-width: 720px` main column + `300px` desktop aside (hidden on mobile) |
| `SurfaceCard` | All Wave 1 pages | `Card` | Pure white `#ffffff`, `1px solid #e6ddd3`, `12px` radius, restrained shadow |

---

## 3. Forms, Assessments & Interactive Controls

| Component | Used On | Astryx / Implementation Mapping | Notes |
|---|---|---|---|
| `StepProgressBar` | `/fertility-assessment`, `/pcos-assessment` | Custom thin bar + `Badge` | Step label + percentage + rose fill |
| `SelectableOptionRow` | `/fertility-assessment`, `/pcos-assessment` | `RadioGroup` / `Checkbox` styled rows | `>= 52px` touch target, rose border & tint when selected |
| `UnitNumberInput` | `/fertility-assessment`, `/tools/*` | `TextInput` | Label, helper text, unit suffix (`years`, `days`), inline validation |
| `DatePickerField` | `/tools/ovulation-calculator`, `/my-journey` | `TextInput` (`type="date"`) | Clean hairline border, `8px` radius |
| `CategoryFilterTabs` | `/tools` | `Tabs` | Horizontal underline tabs (`All Tools`, `Cycle & Ovulation`, etc.) |
| `StickyAssessmentBar` | Mobile assessments | `Cluster` / sticky bottom bar | `Back` secondary + `Continue` primary + privacy caption |

---

## 4. Clinical Feedback & Data Display

| Component | Used On | Astryx / Implementation Mapping | Notes |
|---|---|---|---|
| `StatusBadge` | `/my-journey`, `/tools`, `/pcos-assessment` | `Badge` | Compact `9999px` pill reserved for status (`Fertile Window`, `Private`, `Moderate`) |
| `CalculatorResultBanner` | `/tools/ovulation-calculator` | `Banner` / `Card` | Botanical-tinted summary + 3-row key-value breakdown |
| `JourneyTimelineFeed` | `/my-journey` | `Stack` + `Badge` | Chronological date-marked entries + calm empty-state prompt |
| `MedicalBoundaryStrip` | Assessments, calculators, footer | `Text` + subtle border | Clear non-diagnostic clinical boundary notice |
