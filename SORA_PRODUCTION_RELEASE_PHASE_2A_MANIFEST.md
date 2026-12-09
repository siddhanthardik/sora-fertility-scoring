# SORA Fertility — Production Release Phase 2A: Git Release Manifest

**Date:** 2026-12-07  
**Repository:** `D:\SORA` (`https://github.com/siddhanthardik/sora-fertility-scoring`)  
**Application:** `D:\SORA\landing`  
**Mode:** **PREPARATION ONLY** (zero commits, pushes, staging, branch switches, deletions, or source edits performed)

---

## 1. Branch & Remote Status

- **Current Branch:** `restructure/sora-consumer-platform`
- **Remote Comparison (`origin/restructure/sora-consumer-platform`):** `0` commits behind, `2` commits ahead:
  - `171d480` `feat(sora): implement consumer accounts and fertility journey`
  - `2167206` `feat(sora): implement database-backed consumer catalogue`
- **Recent History (`git log --oneline -5`):** `171d480`, `2167206`, `bbb63a5`, `d43a827`, `970a1c4`
- **Working Tree Summary (`git status --short --untracked-files=all`):** `455` total entries (`0` deleted, `0` merge conflicts).

---

## 2. Changed-File Classifications (All 455 Entries)

| Category | Count | Description | Action |
|---|---|---|---|
| **A. Required application source** | `235` | `landing/src/**` (app routes, APIs, components, `lib/seo-command/*`, `lib/commerce/*`, `lib/membership/*`, `lib/email/*`, `proxy.js`) + `landing/next.config.mjs` | **INCLUDE** |
| **B. Public runtime assets** | `4` | `landing/public/bmi-hero.jpg`, `due-date-hero.jpg`, `egg-freezing-hero.jpg`, `ovulation-hero.jpg` | **INCLUDE** |
| **C. Supabase migrations & config** | `10` | `landing/supabase/phase4_memberships.sql`, `phase5_native_seo_command_centre*.sql` (3 files), `staging-prep/01..06.sql` (6 files) | **INCLUDE** |
| **D. Automated tests & fixtures** | `15` | `landing/tests/*.mjs` (all 15 test suites covering 121 passing tests) | **INCLUDE** |
| **E. Package manifests & lockfiles** | `2` | `landing/package.json`, `landing/package-lock.json` (includes `cheerio@1.2.0`, `resend`, `recharts`, `next@16.5.0`) | **INCLUDE** |
| **F. Maintainer documentation** | `3` | `landing/.gitignore`, `landing/AGENTS.md`, `landing/SORA_DESIGN_SYSTEM.md` | **INCLUDE** |
| **G. Build output & generated files** | `0` untracked (ignored) | `landing/.next/`, `landing/out/`, `landing/node_modules/`, `landing.zip` (all ignored by `.gitignore`) | **EXCLUDE** |
| **H. Local backups & env files** | `0` untracked (ignored) | `landing/.env.local`, `landing/.env.staging.local`, `landing/.env.local.bak-20261206-160451`, `landing/data/*.json` (all ignored by `.gitignore`) | **EXCLUDE** |
| **I. Temporary, design-review & audit reports** | `183` | `landing/design-review/**` (`115` screenshots/HTML captures) + `68` `PHASE*.md` / `SORA_*.md` audit & phase reports at root and `landing/` | **EXCLUDE** |
| **J. Unknown — requires manual review** | `3` | `DESIGN.md` (root), `themes/sora/soraTheme.doc.mjs`, `themes/sora/soraTheme.ts` | **MANUAL REVIEW** |

---

## 3. Proposed Release Inclusion Manifest (`269` Files)

1. **Application Source (`235` files):**
   - `landing/next.config.mjs`
   - All modified/new files under `landing/src/**` (consumer pages, calculators/planners, commerce, memberships, My Journey, clinic portal/widget, Resend email library, Superadmin portal, and Native SEO Command Centre Stages 1–3).
2. **Runtime Public Assets (`4` files):**
   - `landing/public/bmi-hero.jpg`
   - `landing/public/due-date-hero.jpg`
   - `landing/public/egg-freezing-hero.jpg`
   - `landing/public/ovulation-hero.jpg`
3. **Database Migrations (`10` files):**
   - `landing/supabase/phase4_memberships.sql`
   - `landing/supabase/phase5_native_seo_command_centre.sql`
   - `landing/supabase/phase5_native_seo_command_centre_v2.sql`
   - `landing/supabase/phase5_native_seo_command_centre_reconcile.sql`
   - `landing/supabase/staging-prep/01_clinic_registry_and_auth.sql` through `06_leads_subscribers_and_analytics.sql`
4. **Tests (`15` files):**
   - `landing/tests/*.mjs`
5. **Dependencies & Maintainer Docs (`5` files):**
   - `landing/package.json`, `landing/package-lock.json`, `landing/.gitignore`, `landing/AGENTS.md`, `landing/SORA_DESIGN_SYSTEM.md`

---

## 4. Proposed Exclusions & Reasons

- **`landing/.env.local`, `landing/.env.staging.local`, `landing/.env.local.bak-20261206-160451` (Ignored):** Contain real staging/older-production credentials and environment secrets.
- **`landing/.next/`, `landing/out/`, `landing/node_modules/`, `landing.zip` (Ignored):** Generated build/export artifacts, installed dependencies, and local archive; VPS runs `npm ci && npm run build`.
- **`landing/design-review/**` (`115` files):** Temporary visual QA screenshots and HTML snapshots, not required at runtime.
- **`PHASE*.md` & `SORA_*.md` audit/phase reports (`68` files):** Internal audit/execution logs; exclude from release commit unless you explicitly want historical reports in Git.
- **`Category J — Manual Review Required (`3` files):**
  - `DESIGN.md` (root): Design reference doc; check whether to keep at root or omit.
  - `themes/sora/soraTheme.doc.mjs` & `themes/sora/soraTheme.ts`: Not imported anywhere in `landing/src/`; confirm whether these are Stitch reference artifacts to exclude or keep.

---

## 5. Secret-Safety Findings

- **Tracked Env Files (`git ls-files "*env*"`):** Only `landing/.env.example` (placeholders) and `landing/.env.staging.local.example`.
- **Source & Migration Scan (`landing/src`, `landing/tests`, `landing/supabase`):**
  - Zero private keys (`-----BEGIN ... PRIVATE KEY-----`), zero Resend keys (`re_*`), zero `sk_live_*` keys, and zero `NEXT_PUBLIC_*` service-role leaks.
  - `src/lib/commerce/security.js` (`131–132`) only checks `rzp_live_` prefixes inside `validateRazorpayConfig` to block live keys in non-production.
  - `src/lib/consumer-auth.js` (`109`) references the public staging Supabase project ref (`ivkxtuoaxbcerrckbwwt`) for localhost redirect fallback (no key/secret).
  - `tests/*.mjs` and `supabase/*.sql` contain only synthetic test placeholders and staging-prep SQL comments.

---

## 6. Potential Risks & `.gitignore` Recommendations

1. **Line-ending normalization (CRLF vs LF):** `git diff` showed LF→CRLF warnings on Windows; preserve `.gitattributes` or `core.autocrlf` consistently before committing.
2. **`.gitignore` additions (recommended separately, not applied):** Consider adding `landing/design-review/` and `themes/` (if unused) to `.gitignore` so future `git status` runs stay clean.
3. **Clean VPS Install:** Including `package.json`, `package-lock.json`, `next.config.mjs`, `landing/public/*-hero.jpg`, `landing/src/**`, `landing/supabase/**`, and `landing/tests/*.mjs` guarantees `npm ci && npm run build` works cleanly on the Hostinger VPS.

---

## 7. Exact Commands for Future Approved Staging & Commit (DO NOT RUN YET)

```powershell
# From D:\SORA on branch restructure/sora-consumer-platform
git add landing/.gitignore landing/AGENTS.md landing/SORA_DESIGN_SYSTEM.md `
  landing/next.config.mjs landing/package.json landing/package-lock.json `
  landing/public/bmi-hero.jpg landing/public/due-date-hero.jpg `
  landing/public/egg-freezing-hero.jpg landing/public/ovulation-hero.jpg `
  landing/src landing/supabase landing/tests

# Review staged list before committing (ensure zero .env* or design-review/ files)
git status --short

# Commit only after review
git commit -m "feat(sora): prepare consumer platform, commerce, memberships, and native SEO command centre for production"
```

---

## 8. Final Recommendation

**`READY FOR PHASE 2B REVIEW`** — The `269` candidate release files are clean, secret-free, and verified by `npm run lint` (`0` errors), `node --test tests/*.mjs` (`121/121`), `npm audit` (`0` vulnerabilities), and `npm run build` (`140/140` routes). Pending manual decision only on the `3` Category J files (`DESIGN.md`, `themes/sora/*`).
