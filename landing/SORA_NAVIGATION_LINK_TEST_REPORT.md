# SORA Fertility — Navigation Link & Accessibility Test Report (Pre-Implementation Baseline)

**Target:** `http://localhost:3000/` (`sora-staging`)  
**Branch:** `restructure/sora-consumer-platform`  
**Date:** 2026-12-05  

---

## 1. Summary

- **Total Top-Level Links Tested:** `8`
- **Total Dropdown Links Tested:** `10` (`18` desktop nav links total)
- **Cleanly Rendering Links:** `17 / 18`
- **Broken / Degraded Destination (`HTTP 200` but Error Screen):** `1` — **`Learn` (`/blog`)** renders `Database Error: Could not find the table 'public.blog_posts' in the schema cache` with no H1, no Navbar, and no Footer in `sora-staging`.
- **Keyboard / Accessibility Issues Found:**
  - **Escape Key:** Pressing `Escape` while a dropdown is open via hover or focus does **not** close the dropdown (CSS-only `:hover` / `:focus-within`).
  - **Mobile Sub-Navigation:** Mobile drawer (`390x844`) shows only the `8` top-level links; none of the `10` dropdown sub-links are accessible from the mobile menu.
  - **Auth / Logout Behavior:** Unauthenticated clicks on `My Journey` (`/my-journey`) and `My Fertility Journey` (`/my-journey`) cleanly redirect (`307` -> `200`) to `/my-account/login?next=%2Fmy-journey` (tested unauthenticated; authenticated-state header behavior is unchanged since `Navbar` is static across public routes).

---

## 2. Top-Level Navigation Links (`1440x900`)

| Label | Destination | HTTP Status | Rendered Heading / Content | Status |
|---|---|---|---|---|
| `Fertility Journey` | `/fertility-assessment` | `200` | H1: `Know your fertility signals. Before time becomes pressure.` | **PASS** |
| `PCOS` | `/pcos-assessment` | `200` | H1: `Understand your PCOS Risk. Evidence-based screening.` | **PASS** |
| `Fertility Planning` | `/tools/egg-freezing-planner` | `200` | H1: `Egg Freezing Planner™` | **PASS** |
| `Free Tools` | `/tools` | `200` | H1: `SORA Fertility Tools Directory` | **PASS** |
| `Learn` | `/blog` | `200` | **Error Screen (no H1, no Navbar/Footer):** `Database Error: Could not find the table 'public.blog_posts' in the schema cache` | **FAIL** |
| `Membership` | `/membership` | `200` | H1: `A calm, private space for your fertility journey — with expandable member insights` | **PASS** |
| `Digital Guides` | `/products` | `200` | H1: `Reproductive-Health Guides & Programmes` (`Digital Guides Are Being Prepared`) | **PASS** |
| `My Journey` (CTA) | `/my-journey` -> `/my-account/login?next=%2Fmy-journey` | `307` -> `200` | H1: `Sign in to My Journey` | **PASS** |

---

## 3. Dropdown Links (`1440x900`)

| Parent Menu | Item Label | Destination | Direct URL HTTP | Rendered Heading / Notes | Status |
|---|---|---|---|---|---|
| `Fertility Journey` | `Fertility Assessment` | `/fertility-assessment` | `200` | H1: `Know your fertility signals...` (duplicates parent href) | **PASS** |
| `Fertility Journey` | `Sample Fertility Report` | `/sample-report` | `200` | H1: `Sample Premium Report Generator` (standalone report view) | **PASS** |
| `Fertility Journey` | `My Fertility Journey` | `/my-journey` -> `/my-account/login?next=%2Fmy-journey` | `307` -> `200` | H1: `Sign in to My Journey` (duplicates `My Journey` CTA) | **PASS** |
| `PCOS` | `PCOS Assessment` | `/pcos-assessment` | `200` | H1: `Understand your PCOS Risk...` (duplicates parent href) | **PASS** |
| `PCOS` | `Sample PCOS Report` | `/pcos-assessment/sample` | `200` | Standalone report (`Executive Summary`, etc.; no H1) | **PASS** |
| `Fertility Planning` | `Egg Freezing Planner` | `/tools/egg-freezing-planner` | `200` | H1: `Egg Freezing Planner™` (duplicates parent href & `/tools`) | **PASS** |
| `Fertility Planning` | `Period Calculator` | `/tools/period-calculator` | `200` | H1: `Period Calculator` (duplicates `/tools`) | **PASS** |
| `Fertility Planning` | `Ovulation Calculator` | `/tools/ovulation-calculator` | `200` | H1: `Ovulation Calculator` (duplicates `/tools`) | **PASS** |
| `Fertility Planning` | `Due Date Calculator` | `/tools/due-date-calculator` | `200` | H1: `SORA Pregnancy Due Date Calculator™` (duplicates `/tools`) | **PASS** |
| `Fertility Planning` | `BMI Calculator` | `/tools/bmi-calculator` | `200` | H1: `BMI Fertility Calculator` (duplicates `/tools`) | **PASS** |

---

## 4. Interaction, Keyboard & Mobile Results

- **Hover & Tab Navigation (`1440x900`):** Hover opens each dropdown; `Tab` navigates sequentially through triggers and items, opening the next dropdown when focus moves.
- **Browser Back Button:** Verified working from `/sample-report` and `/pcos-assessment` back to `/`.
- **Outside Click:** Clicking outside blurs `:focus-within` and closes the dropdown (`PASS`).
- **Escape Key:** **FAIL** — Pressing `Escape` while a dropdown is hovered or focused does **not** close the dropdown (`visibleAfterEscOnHover: true`, `visibleAfterEscapeOnFocus: true`).
- **Mobile Menu (`390x844`):** Hamburger opens (`aria-expanded="true"`) and closes (`aria-expanded="false"`) cleanly, showing the 8 top-level links, but **omits all 10 dropdown sub-links**.
- **Non-blocking Staging Analytics Note:** Pages with `MarketingScripts` emit background `POST /api/analytics/track -> 500` in `sora-staging` due to missing legacy `public.sora_events` table.
