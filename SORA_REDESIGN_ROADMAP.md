# SORA Fertility — Redesign Roadmap

This roadmap follows the 5-phase controlled redesign workflow. **No application code is modified in Phase 1.**

---

## Phase 1 — Application Discovery *(Current Phase — Complete)*
- [x] Inspect tech stack (`Next.js 16.2.6`, `React 19.2.4`, `Tailwind CSS v4`, CSS Modules, Supabase, Razorpay).
- [x] Inventory all public, assessment, tool, consumer journey, auth, commerce, clinic, and superadmin routes (`SORA_ROUTE_INVENTORY.md`).
- [x] Document all clinical, API, database, auth, and payment contracts to preserve (`SORA_FEATURE_PRESERVATION.md`).
- [x] Audit current UI/UX, styling inconsistencies, and component architecture (`SORA_CURRENT_DESIGN_AUDIT.md`).
- **Gate:** User review and approval of Phase 1 deliverables before starting Phase 2.

---

## Phase 2 — Design System & Meta Astryx Integration
1. Study Meta Astryx documentation, available themes, and component primitives (`astryx` skill).
2. Define the custom SORA visual direction:
   - Warm ivory (`#faf7f2`) & soft botanical sage (`#5e7c6b`) + muted rose (`#b85d6f`) & sand gold (`#c9a87c`).
   - Editorial typography pairing (`Playfair Display` / `Outfit` / `Inter`).
   - Restrained borders, subtle elevation, refined form controls, purposeful transitions.
3. Produce deliverables:
   - `SORA_DESIGN_SYSTEM.md`
   - `DESIGN.md`
   - Custom Astryx theme & token mapping compatible with Tailwind v4 and existing `globals.css`.

---

## Phase 3 — Google Stitch Visual Design
1. Verify Stitch MCP access and create the dedicated **`SORA Fertility Redesign`** project.
2. Design pages in priority order (desktop + mobile for each, reviewing hierarchy and interactions before moving on):
   - **Wave 1 (P0 — Core Consumer & Assessments):** `/`, `/fertility-assessment`, `/pcos-assessment`, `/my-account/login` & `/register`, `/my-journey` (Overview, Cycle, Journal).
   - **Wave 2 (P1 — Tools, Content & Commerce):** `/tools` & `/tools/*` (5 calculators), `/sample-report`, `/pcos-assessment/sample`, `/blog` & `/blog/[slug]`, `/my-journey/*` (Medications, Reports, Appointments, Timeline, Membership), `/membership` & `/membership/plans`, `/products`, `/products/[slug]`, `/checkout`, `/order/success`, `/widget`.
   - **Wave 3 (P2/P3 — B2B Clinics, Supporting & Admin):** `/crm`, `/ivf-clinics`, `/clinic/*` (Login, Register, Leads, Widget, Billing, Settings), `/about`, `/contact`, `/book-appointment`, `/my-journey/settings`, `/superadmin/*`, legal pages.

---

## Phase 4 — Controlled Implementation
1. Install/configure Astryx theme and shared UI primitives in `landing/`.
2. Implement approved Stitch designs wave-by-wave, keeping all existing routes, API contracts, Supabase queries, Razorpay flows, and clinical scoring logic intact.
3. Verify each wave with `next build` / TypeScript & lint checks before advancing.

---

## Phase 5 — Page-by-Page Quality Assurance
1. Compare each implemented route against its approved Stitch design across desktop, tablet, and mobile viewports.
2. Verify typography, spacing, colors, interactive forms, auth flows, API responses, and zero console errors.
3. Run full production build (`npm run build`) and regression checks across consumer, assessment, commerce, and clinic workflows.
