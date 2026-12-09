# SORA Fertility — Production Release Phase 1: Pre-Deployment Audit

**Date:** 2026-12-07  
**Repository:** `https://github.com/siddhanthardik/sora-fertility-scoring`  
**Local Root / App:** `D:\SORA` / `D:\SORA\landing`  
**Working Branch:** `restructure/sora-consumer-platform`  
**Target Production Domain:** `https://www.sorafertility.com`  
**Target Hostinger VPS Path / Port / PM2:** `/var/www/sora-fertility` · port `3107` · PM2 `sora-fertility`  
**Mode:** **AUDIT ONLY** (no commits, pushes, branch changes, deployments, DNS/Nginx edits, credential changes, deletions, or SQL migrations executed)

---

## 1. Executive Summary

The SORA Fertility Next.js `16.5.0` consumer platform—including all 7 SEO-optimised assessments/calculators, digital product commerce, memberships, My Journey, clinic portal/widget, Resend transactional email, and the zero-subscription Native SEO Command Centre (Stages 1–3)—passes all local automated quality gates (`0` lint errors, `121/121` tests passing, `0` npm audit vulnerabilities, and a clean `140`-route production build).

However, **live production cutover cannot happen yet**: the working tree has `297` uncommitted entries, the production Supabase project (`crxwaihhwcqgxarikyyw.supabase.co`) schema and storage buckets are unverified, production environment secrets (Resend, Razorpay live keys/webhook, Cron, Superadmin/Clinic) must be provisioned in `/var/www/sora-fertility/landing/.env.production` on the Hostinger VPS, and the live VPS / Nginx / existing-site rollback plan has not yet been inspected.

---

## 2. Git Status & Branch Readiness

- **Current / Intended Release Branch:** `restructure/sora-consumer-platform` (preserved; did not switch to `main`).
- **Remote Sync (`origin/restructure/sora-consumer-platform`):** `0` commits behind, `2` commits ahead (`171d480`, `2167206`).
- **Working Tree (`git status --short`):** `297` entries — `139` modified tracked files, `158` untracked files/directories, `0` deleted files, `0` merge conflicts.
- **Tracked Environment Files (`git ls-files "*env*"`):** Only `landing/.env.example` (placeholders) and `landing/.env.staging.local.example` are tracked. `.env.local`, `.env.staging.local`, and `.env.local.bak-20261206-160451` are untracked and ignored by `landing/.gitignore`.
- **SEO Command Centre & Stage 3 Presence:** Confirmed present (`landing/src/app/superadmin/seo/page.js`, `landing/src/lib/seo-command/*`, `landing/src/app/api/superadmin/seo/*`, `SORA_NATIVE_SEO_STAGE_3_REPORT.md`).
- **Issues:**
  - **[BLOCKER]** `297` uncommitted entries must be cleanly staged/committed on `restructure/sora-consumer-platform` (excluding `.env.local.bak-*`, `landing/.next/`, `landing/out/`, `landing.zip`, `themes/`, `DESIGN.md`, `landing/design-review/`, and internal audit `.md` reports unless desired) before pulling onto the VPS.
  - **[LOW]** `DEPLOY_HOSTINGER.md` references `git pull origin main`; release deployment must explicitly pull `restructure/sora-consumer-platform` (or merge into `main` only after approval).

---

## 3. Build & Test Results (`D:\SORA\landing`)

| Check | Result | Notes |
|---|---|---|
| `npm run lint` | **0 errors** | 17 pre-existing warnings (`@next/next/no-img-element` in 7 files, `react-hooks/exhaustive-deps` in 5 older superadmin pages); 0 errors/warnings in new SEO/commerce/membership code |
| `node --test tests/*.mjs` | **121 / 121 passed** | 14 suites, `0` failed, `0` skipped (Google APIs & DNS mocked where credentials absent) |
| `npm audit` | **0 vulnerabilities** | Clean |
| `npm audit --omit=dev` | **0 vulnerabilities** | Clean |
| `npm run build` | **Passed** | Next.js `16.5.0` (Turbopack), `140 / 140` static/dynamic routes compiled |

- **[LOW]** Pre-existing lint warnings (`17` warnings) do not block build or runtime, and can be addressed in a separate cleanup pass.

---

## 4. Environment Configuration Checklist (Names Only — No Secrets Printed)

| Variable Group | Local `.env.local` Status | Production Requirement (`crxwaihhwcqgxarikyyw` / VPS) | Severity if Missing |
|---|---|---|---|
| `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | `SET` (`sora-staging` `ivkxtuoaxbcerrckbwwt.supabase.co`) | Must point to **production** `https://crxwaihhwcqgxarikyyw.supabase.co` — never copy staging keys | **BLOCKER** |
| `SORA_SUPERADMIN_PASSWORD`, `SORA_SUPERADMIN_SESSION_SECRET`, `SORA_SUPERADMIN_EMAIL` | `SET` | Strong unique production values required in `.env.production` | **BLOCKER** |
| `SORA_CLINIC_SESSION_SECRET` | Not set in `.env.local` | Dedicated random secret required for clinic portal HMAC sessions | **HIGH** |
| `RAZORPAY_KEY_ID`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Secret & webhook are `PLACEHOLDER` in `.env.local` (set in `.env.staging.local`) | Live (or verified test-mode) keys + webhook secret for `https://www.sorafertility.com/api/billing/razorpay/webhook` | **BLOCKER** |
| `RESEND_API_KEY`, `SORA_CONTACT_RECIPIENT` | Not set in `.env.local` (`SMTP_*` empty) | `RESEND_API_KEY` required for verified `sorafertility.com` transactional emails | **BLOCKER** |
| `CRON_SECRET` | Not set in `.env.local` | Required for `/api/cron/reset-usage` (fails closed when absent) | **HIGH** |
| `NEXT_PUBLIC_SORA_CLINIC_ID`, `SORA_ALLOWED_WIDGET_ORIGINS` | `SET` (staging) | Set to production main clinic ID & `https://www.sorafertility.com,https://sorafertility.com` | **HIGH** |
| `NEXT_PUBLIC_BASE_URL`, `NEXT_PUBLIC_SITE_URL` | Not set in `.env.local` | Set to `https://www.sorafertility.com` | **MEDIUM** |
| `SORA_ENABLE_DEV_SAMPLE_CATALOG`, `SORA_ALLOW_PUBLIC_DEMO_ASSESSMENT` | `SET` in `.env.local` | Must be **omitted / `false`** in production | **HIGH** |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `GOOGLE_OAUTH_REFRESH_TOKEN` / `GOOGLE_SERVICE_ACCOUNT_JSON`, `GA4_PROPERTY_ID` | Not configured | Optional for launch; SEO Command Centre shows honest `Disconnected` state until configured | **LOW** |
| `NEXT_PUBLIC_GTM_ID`, `NEXT_PUBLIC_META_PIXEL_ID` | `EMPTY` | Optional marketing tags (already gated off private routes via `isPrivateRoute`) | **LOW** |

---

## 5. Production Database Readiness (`crxwaihhwcqgxarikyyw.supabase.co`)

- **[BLOCKER] Unverified Production Schema:** Production Supabase has **not** been inspected or migrated. Must verify/apply (in order, after a verified production DB backup):
  1. `staging-prep/01..06.sql` baseline (clinics, assessments, `sora_settings`, packages, storage buckets, `blog_posts`, `seo_settings`, leads/subscribers/events) — skipping synthetic staging seed rows.
  2. `phase2_consumer_commerce.sql` (7 tables: `consumer_products`, `consumer_orders`, `consumer_order_items`, `consumer_payments`, `consumer_entitlements`, `consumer_access_tokens`, `consumer_webhook_events` + private `consumer-products` bucket).
  3. `phase3_consumer_journey.sql` (`consumer_profiles`, `cycle_records`, `daily_journal`, `appointments`, `medications`, `consumer_documents` + triggers/RLS).
  4. `phase4_memberships.sql` (membership plans, user memberships, content).
  5. `phase5_native_seo_command_centre_reconcile.sql` (`seo_audit_history`, `seo_keyword_projects`, `seo_content_plans`, `seo_competitors`, `seo_action_log`, `seo_set_updated_at()`, `seo_enforce_content_plan_transition()`, RLS + `service_role` grants).
- **[HIGH] Production Data Preservation:** Existing production clinic, lead, and assessment rows must be backed up via Supabase snapshot before running any additive `CREATE TABLE IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS` SQL.

---

## 6. VPS Deployment Prerequisites (Hostinger VPS)

Per `DEPLOY_HOSTINGER.md` and `PHASE2_DEPLOYMENT_CHECKLIST.md` (unverified directly on remote VPS):
- **[BLOCKER] VPS Inspection Required:** SSH access check needed to verify:
  - **OS & Node.js:** Ubuntu compatibility with Node.js `20+` / `25.8.2` (`node -v`, `npm -v`).
  - **Directory & Permissions:** `/var/www/sora-fertility` owned by deploy user (`chown -R $USER:$USER`).
  - **Port `3107` & PM2:** Confirm port `3107` is free (`ss -tulpn | grep 3107`) and configure `pm2 start npm --name sora-fertility -- run start -- -p 3107` + `pm2 save`.
  - **Nginx & SSL:** Dedicated `/etc/nginx/sites-available/sora-fertility` block proxying `127.0.0.1:3107`, with Certbot SSL for `www.sorafertility.com` and `sorafertility.com`.
  - **Disk Space:** Verify free disk space (`df -h`) for `node_modules` + `.next` build cache.
  - **Backup & Rollback:** Archive current live webroot / PM2 process / Nginx config and Supabase DB snapshot before cutover so rollback takes `< 2` minutes.

---

## 7. Domain Cutover Risks (`https://www.sorafertility.com`)

- **[HIGH] Live Site Replacement & Rollback:** Live `https://www.sorafertility.com` is currently serving an older build (confirmed in Stage 3 crawl: 12-URL sitemap, missing canonicals on 27/27 URLs, 2 broken `/egg-freezing-planner` & `/ovulation-calculator` 404s). Replacing it without backing up the existing deployment/PM2 unit risks downtime if `.env.production` or DB migrations are incomplete.
- **[MEDIUM] Canonical & Apex Redirect Continuity:** Nginx must 301-redirect `https://sorafertility.com/*` → `https://www.sorafertility.com/$request_uri` to match `sitemap.js` and `robots.js`.
- **[HIGH] Auth & Payment Cutover Dependencies:** Razorpay webhook URL (`https://www.sorafertility.com/api/billing/razorpay/webhook`) and Supabase Auth redirect URLs (`/my-account/confirm`, `/my-account/reset-password`, `/clinic/reset-password`) must point to `https://www.sorafertility.com`.

---

## 8. Security Concerns

- **[HIGH] Stale Local Backup File:** `landing/.env.local.bak-20261206-160451` (untracked) references older production credentials; remove locally once production vault secrets are confirmed.
- **[MEDIUM] In-Memory OAuth Nonce Store:** `consumedOAuthNonces` in `google-auth.js` is process-local (acceptable for single-instance PM2 on Hostinger VPS; document if ever scaled multi-instance).
- **[LOW] No Hardcoded Secrets in Repo:** Confirmed via source scan and `git ls-files`.

---

## 9. Blockers Requiring Resolution Before Cutover

1. **Git Hygiene (`BLOCKER`):** Cleanly commit application code, assets, SQL migrations, and tests on `restructure/sora-consumer-platform` (excluding backups, build outputs, and scratch files).
2. **Production Supabase Schema & Storage (`BLOCKER`):** Backup `crxwaihhwcqgxarikyyw.supabase.co`, inspect existing tables/buckets, and apply missing Phase 2–5 migrations.
3. **Production `.env.production` Secrets (`BLOCKER`):** Provision production Supabase, Superadmin, Clinic, Resend, Razorpay, and Cron secrets on the VPS.
4. **Hostinger VPS & Rollback Verification (`BLOCKER`):** Verify Node.js, port `3107`, PM2, Nginx, SSL, and existing-site backup/rollback procedure before switching traffic.

---

## 10. Recommended Next Steps & Final Verdict

**Verdict: `READY FOR PHASE 2`** *(for release preparation: Git commit hygiene, production Supabase inspection/backup/migration, and VPS pre-cutover setup — **NOT** yet ready for live traffic cutover until the 4 `BLOCKER` items above are completed).*

1. **Phase 2A — Git Commit & Push:** Stage and commit only the clean application/migration/test changes on `restructure/sora-consumer-platform` and push to GitHub.
2. **Phase 2B — Production Supabase Inspection & Migration:** Take a production backup of `crxwaihhwcqgxarikyyw.supabase.co`, diff existing tables/buckets, and apply idempotent migrations.
3. **Phase 2C — Hostinger VPS Preflight & Cutover:** Back up existing live service, configure `.env.production`, build on VPS, start `sora-fertility` on port `3107`, configure Nginx/SSL, and run post-deploy smoke tests.
