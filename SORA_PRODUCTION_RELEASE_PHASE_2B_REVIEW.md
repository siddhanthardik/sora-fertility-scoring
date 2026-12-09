# SORA Fertility — Production Release Phase 2B: Pre-Commit Verification

**Date:** 2026-12-07  
**Repository:** `D:\SORA` (`https://github.com/siddhanthardik/sora-fertility-scoring`)  
**Application:** `D:\SORA\landing`  
**Branch:** `restructure/sora-consumer-platform`  
**Mode:** **READ-ONLY VERIFICATION** (zero files staged, committed, pushed, modified, or deleted; zero SQL executed)

---

## 1. Reconciled Git Inventory

- **Current Branch:** `restructure/sora-consumer-platform`
- **Staged Changes (`git diff --cached --name-status`):** `0` files staged.
- **Tracked Diff (`git diff --stat`):** `139` modified tracked files (`13,527` insertions, `7,895` deletions).
- **Why Phase 1 (`297`) vs. Phase 2A (`455`) Differed (and Current Count):**
  - `git status --short` (default) collapses untracked directories (`landing/design-review/`, `landing/src/app/superadmin/seo/`, `landing/src/lib/seo-command/`, etc.) into single directory entries. Phase 1 saw `297` lines; after creating `SORA_PRODUCTION_RELEASE_PHASE_1_AUDIT.md` and `SORA_PRODUCTION_RELEASE_PHASE_2A_MANIFEST.md`, default `git status --short` is `299` lines.
  - `git status --short --untracked-files=all` expands every individual file inside untracked directories: Phase 2A saw `455` lines; with `SORA_PRODUCTION_RELEASE_PHASE_2A_MANIFEST.md` added, it is `456` lines (`139` modified + `317` untracked individual files: `269` proposed inclusion files + `184` excluded report/design-review files + `3` Category J files = `456`? Wait: `139` modified are included inside the `269` total inclusion count: `269` included + `184` excluded + `3` Category J = `456`).
- **Ignored Paths (`git status --short --ignored`, `12` entries):** `landing.zip`, `landing/.env.local`, `landing/.env.local.bak-20261206-160451`, `landing/.env.staging.local`, `landing/.next`, `landing/.superadmin-staging-credentials.txt`, `landing/data`, `landing/node_modules`, `landing/out`, and 3 local PDFs in `landing/`.

---

## 2. SQL Migration Assessment (All 10 Proposed Files — None Executed Here)

| File | Intended Env | Tables Created / Altered | Policies / Perms | Functions & Triggers | Destructive Ops | Dependencies | Applied to Staging? | Prod Compat Verified? |
|---|---|---|---|---|---|---|---|---|
| `staging-prep/01_clinic_registry_and_auth.sql` | Staging / Fresh Baseline | `public.clinic_registry` | `0` policies | `set_clinic_registry_updated_at`, `increment_clinic_assessment`, trigger | None | None | Yes | Unverified |
| `staging-prep/02_assessments_and_sora_settings.sql` | Staging / Baseline | `public.assessments`, `public.sora_settings` (+seed) | `0` policies | None | None | `01` | Yes | Unverified |
| `staging-prep/03_packages_and_clinic_configuration.sql` | Staging / Baseline | `public.sora_packages` (+seed), alters `clinic_registry` | `1` policy | None | None | `01` | Yes | Unverified |
| `staging-prep/04_storage_buckets_and_policies.sql` | Staging / Baseline | `storage.buckets` insert | `1` policy | None | None | Storage ext | Yes | Unverified |
| `staging-prep/05_cms_blog_and_seo.sql` | Staging / Baseline | `public.seo_settings`, `public.blog_posts`, `storage.buckets` | `3` policies | None | None | Storage ext | Yes | Unverified |
| `staging-prep/06_leads_subscribers_and_analytics.sql` | Staging / Baseline | `public.leads`, `public.subscribers`, `public.sora_events` | `0` policies | None | None | None | Yes | Unverified |
| `phase4_memberships.sql` | Staging & Prod | `membership_plans` (+seed), `user_memberships`, `membership_events`, alters `consumer_entitlements` | `4` policies | None | None | `phase2_consumer_commerce.sql` | Yes | Unverified |
| `phase5_native_seo_command_centre.sql` | Superseded v1 | 5 `seo_*` tables | RLS + `REVOKE anon/auth` | None | None | None | Superseded | Superseded by v2 |
| `phase5_native_seo_command_centre_v2.sql` | Fresh Prod / Clean Env | 5 `seo_*` tables + constraints/indexes | RLS + `REVOKE` + `GRANT service_role` | `seo_set_updated_at`, `seo_enforce_content_plan_transition`, 4 triggers | None (rollback commented) | None | Parity on staging | Unverified on prod |
| `phase5_native_seo_command_centre_reconcile.sql` | Existing `sora-staging` | Alters 5 existing `seo_*` tables (`IF EXISTS`) | RLS + `REVOKE` + `GRANT service_role` | Same 2 functions & 4 triggers | None (rollback commented) | Existing `seo_*` tables | **Yes** | N/A if prod lacks `seo_*` |

- **Git Inclusion vs. Production Execution:** All 10 SQL files are safe to include in Git for migration history/auditability. However, **committing them does NOT authorize execution**:
  - For a **fresh production database** lacking `seo_*` tables, use **`phase5_native_seo_command_centre_v2.sql`** (not `reconcile.sql`, because `reconcile.sql` uses `ALTER TABLE IF EXISTS` without `CREATE TABLE`).
  - `staging-prep/01..06.sql` should only be diffed against production—never blindly executed if production already has `clinic_registry`, `assessments`, or `sora_packages` data.

---

## 3. Staging / Production Isolation Assessment

- Inspected [consumer-auth.js](file:///D:/SORA/landing/src/lib/consumer-auth.js) (`getConfiguredSiteUrl`, lines 94–113):
  - Prioritizes `NEXT_PUBLIC_SITE_URL || SITE_URL` (`https://` required unless `localhost`/`127.0.0.1`).
  - Fallback: `if (env.NODE_ENV !== "production" || supaUrl.includes("ivkxtuoaxbcerrckbwwt")) return "http://localhost:3000"; return "https://sorafertility.com";`.
  - **Isolation Result:** When `NODE_ENV=production` and `SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_URL` point to production (`crxwaihhwcqgxarikyyw.supabase.co`), production users **cannot** be redirected to `sora-staging` or `http://localhost:3000`.
  - **Important Recommendation:** Explicitly set `NEXT_PUBLIC_SITE_URL=https://www.sorafertility.com` in `.env.production` so `getConfiguredSiteUrl()` uses `https://www.sorafertility.com` rather than falling back to apex `https://sorafertility.com`.
- Checked `settingsRegistry.js` (`widgetHostUrl`), `catalog.js` (`SORA_ENABLE_DEV_SAMPLE_CATALOG`), and `assess/route.js` (`SORA_ALLOW_PUBLIC_DEMO_ASSESSMENT`): all dev/sample flags default to disabled in production unless explicitly set to `"true"`.

---

## 4. Application Source Review (`landing/src/**`)

- **API Routes (`landing/src/app/api/**`):** Inspected full route tree—zero debug, test-seed, or temporary endpoints exist (`demo-request` is the B2B clinic demo request form).
- **Runtime Assets:** All 4 hero images (`bmi-hero.jpg`, `due-date-hero.jpg`, `egg-freezing-hero.jpg`, `ovulation-hero.jpg`) are present under `landing/public/`.
- **Existing Functionality:** Preserved across assessments, calculators, commerce, memberships, My Journey, clinic portal/widget, and SEO Command Centre (`121/121` tests passing, `140/140` build routes).
- **Staging Entire `landing/src` and `landing/supabase`:** Verified clean—no `.env*`, `.bak`, `design-review`, or build artifacts reside inside `landing/src` or `landing/supabase`.

---

## 5. Final Proposed Inclusion & Exclusion Lists

- **Final Inclusion List (`269` files):**
  - `landing/.gitignore`, `landing/AGENTS.md`, `landing/SORA_DESIGN_SYSTEM.md` (`3`)
  - `landing/next.config.mjs`, `landing/package.json`, `landing/package-lock.json` (`3`)
  - `landing/public/{bmi,due-date,egg-freezing,ovulation}-hero.jpg` (`4`)
  - `landing/src/**` (`234` files)
  - `landing/supabase/**` (`10` SQL files)
  - `landing/tests/*.mjs` (`15` test suites)
- **Final Exclusion List (`187` untracked + `12` ignored entries):**
  - `landing/design-review/**` (`115` QA captures)
  - `PHASE*.md` & `SORA_*.md` audit/phase reports (`69` files including Phase 1/2A/2B reports)
  - `Category J` unresolved design artifacts (`3` files): `DESIGN.md`, `themes/sora/soraTheme.doc.mjs`, `themes/sora/soraTheme.ts`
  - `.gitignore`-excluded secrets/builds (`12` entries): `.env.local`, `.env.staging.local`, `.env.local.bak-20261206-160451`, `.superadmin-staging-credentials.txt`, `.next/`, `out/`, `node_modules/`, `landing.zip`, `landing/data`, and 3 PDFs.

---

## 6. Remaining Blockers (Before Live Production Cutover — Not Blocking Git Staging)

1. Production Supabase (`crxwaihhwcqgxarikyyw.supabase.co`) backup, schema inspection, and additive migration execution.
2. Production `.env.production` secrets on Hostinger VPS (`SUPABASE_*`, `SORA_SUPERADMIN_*`, `SORA_CLINIC_SESSION_SECRET`, `RAZORPAY_*`, `RESEND_API_KEY`, `CRON_SECRET`, `NEXT_PUBLIC_SITE_URL=https://www.sorafertility.com`).
3. Hostinger VPS inspection (Node.js version, port `3107`, PM2 `sora-fertility`, Nginx/SSL, existing-site backup/rollback).

---

## 7. Exact Staging Commands for Next Approved Step (DO NOT RUN YET)

```powershell
# From D:\SORA on branch restructure/sora-consumer-platform
git add landing/.gitignore landing/AGENTS.md landing/SORA_DESIGN_SYSTEM.md `
  landing/next.config.mjs landing/package.json landing/package-lock.json `
  landing/public/bmi-hero.jpg landing/public/due-date-hero.jpg `
  landing/public/egg-freezing-hero.jpg landing/public/ovulation-hero.jpg `
  landing/src landing/supabase landing/tests

# Verify staged list == 269 files, zero .env*, zero design-review/, zero reports, zero Category J
git diff --cached --name-only | Measure-Object -Line
git status --short
```

---

**`READY FOR STAGING`**
