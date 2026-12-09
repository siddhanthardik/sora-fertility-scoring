# SORA Fertility — Visual QA Report

**Target:** `http://localhost:3000` (`sora-staging`)  
**Branch:** `restructure/sora-consumer-platform`  
**Date:** 2026-12-04  

---

## 1. Browser QA Summary (Inspected at `1440px`, `1280px`, `768px`, `390px`)

| Route | Viewports Tested | Overflow | Images | Button & Palette QA | Status |
|---|---|---|---|---|---|
| `/` | `1440x900`, `1280x800`, `768x1024`, `390x844` (+ mobile drawer) | `0` overflow | `8/8` loaded | Restrained `8px` buttons (`40px` nav, `46px` body), Warm Ivory / Muted Rose / Calm Sage. Added `Membership` to mobile drawer for nav parity. | **PASS** |
| `/tools` | `1440x900`, `390x844` | `0` overflow | `2/2` loaded | Restrained `8px` buttons, consistent Warm Clinical palette. | **PASS** |
| `/fertility-assessment` | `1440x900`, `390x844` | `0` overflow | `4/4` loaded | Fixed pale-pink hero & bright `#e11d48`/`#ff2a5f` `.btnHighlight` discrepancy to Warm Ivory & Muted Rose (`var(--color-rose)`). | **PASS (Fixed)** |
| `/pcos-assessment` | `1440x900`, `390x844` | `0` overflow | `3/3` loaded | Unified shared hero/button styles via `fertility-assessment/page.module.css` & `PcosWizard.module.css` (`var(--color-rose)`). | **PASS (Fixed)** |
| `/membership` | `1440x900`, `390x844` | `0` overflow | `2/2` loaded | `8px` rectangular buttons (`42px` height), Warm Ivory / Muted Rose, compact tier status pills only. | **PASS** |
| `/products` | `1440x900`, `390x844` | `0` overflow | `2/2` loaded | `8px` rectangular buttons, Warm Ivory / Muted Rose / Calm Sage empty state. | **PASS** |
| `/my-account/login` | `1440x900`, `390x844` | `0` overflow | `2/2` loaded | Centered `12px` card, `44px` `8px`-rounded Muted Rose submit button. | **PASS** |

---

## 2. Observed Staging Notes & Unverified Routes

- **Non-UI Staging Analytics Note:** During browser navigation on `/fertility-assessment`, `/pcos-assessment`, and `/membership`, background `POST /api/analytics/track` logged `500` in `sora-staging` because legacy table `public.sora_events` is not present in `sora-staging`. This is unrelated to the UI/UX redesign and did not block page rendering.
- **Uninspected Routes (Not Individually Screenshotted in Browser):** Individual calculator subpages (`/tools/*`), `/blog`, `/blog/[slug]`, `/about`, `/contact`, legal pages, authenticated `/my-journey/*` pages, `/superadmin*`, and B2B `/clinic/*` were verified via `next build` (`104/104` pages) and shared CSS module updates, but were not individually rendered in screenshots in this QA pass.
