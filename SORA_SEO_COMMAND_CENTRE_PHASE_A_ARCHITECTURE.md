# SORA — SEO Command Centre
## Phase A: Integration Discovery & Technical Architecture

**Date:** 2026-12-07  
**Project Root:** `D:\SORA`  
**Application:** `D:\SORA\landing`  
**Mode:** **READ-ONLY DISCOVERY** (no code edited, no packages installed, no DB tables/migrations created, no env vars changed, no credits spent)

---

## 1. Existing SORA Architecture Findings

- **Runtime & Framework:** Next.js `16.5.0` (App Router, Turbopack), React `19.2.4`, Node.js `v25.8.2`.
- **Superadmin Authentication (`src/app/lib/superadminAuth.js`):** All `/api/superadmin/*` routes use `authorizeSuperadminRequest(request, { checkOrigin })`, validating the HMAC-SHA256 signed `sora_superadmin` HttpOnly cookie and enforcing same-origin checks on mutations. `/superadmin/*` is wrapped in `src/app/superadmin/layout.js` (`robots: { index: false, follow: false }`).
- **Superadmin Navigation (`src/app/superadmin/page.js`):** Uses a left sidebar with tab buttons and `<Link>` routes (`/superadmin/products`, `orders`, `delivery`, `memberships`, `customers`, `assessment-analytics`, `leads`, `growth`, `audit`, `subscribers`) styled with `superadmin.module.css` and SORA Warm Botanical Editorial tokens.
- **Existing SEO Schema & API (`supabase/staging-prep/05_cms_blog_and_seo.sql`, `src/app/api/superadmin/seo/route.js`, `src/lib/seo.js`):**
  - `public.seo_settings`: stores per-route `meta_title`, `meta_description`, `meta_keywords`, OG/Twitter fields, `canonical_url`, `noindex`, `nofollow`, `structured_data` (JSONB), `ai_summary`, and `target_entities`. Currently `0` rows in staging.
  - `public.blog_posts`: stores editorial articles (`published` boolean, `slug`, `category`, `related_tool`, `faqs` JSONB).
  - No existing OpenSEO integration code exists in `src/`.

---

## 2. Verified OpenSEO Connection Methods

Inspected `https://github.com/every-app/open-seo` (`README.md`, `web/content/docs/mcp.mdx`, `web/content/docs/mcp-tools.md`, `src/server/mcp/server.ts`, `src/server/mcp/api-key-auth.ts`):
- **No generic public REST API:** OpenSEO exposes its programmatic integration interface via a **Streamable HTTP MCP server** at `/mcp` (`https://app.openseo.so/mcp` for hosted OpenSEO, or `<self-hosted-origin>/mcp` for Docker/Cloudflare self-hosted).
- **Hosted vs. Self-Hosted Parity:** Both hosted and self-hosted OpenSEO expose the same MCP server toolset (`src/server/mcp/server.ts`). Key differences:
  - **Hosted (`app.openseo.so`):** Managed DataForSEO/AI billing (+28% markup over raw DataForSEO), per-user `MCP_RATE_LIMIT` (`5000 req/min`), and `set_report_sharing` public URLs.
  - **Self-Hosted (Docker / Cloudflare / EveryApp):** Bring-your-own `DATAFORSEO_API_KEY` (and optional OpenRouter key for AI visibility); no hosted rate-limit binding.

---

## 3. Verified Available MCP Tools

Confirmed directly from `src/server/mcp/server.ts` and `web/content/docs/mcp-tools.md`:
- **Identity & Projects (Free / No Credits):** `whoami`, `list_projects`, `create_project`, `get_project_context`, `update_project_context`, `research_project_website`, `save_project_website_setup`
- **Keyword Research & SERP (Credit-consuming unless cached/saved):** `research_keywords`, `get_suggested_keywords`, `get_keyword_metrics`, `get_domain_keyword_suggestions`, `get_serp_results`, `search_serp_locations` (location lookup), `list_saved_keywords` (free), `save_keywords` (free), `remove_saved_keywords` (free)
- **Site Audits:** `run_site_audit` (uses credits), `get_audit_status`, `get_audit_pages`, `get_audit_issues`, `get_audit_lighthouse`, `list_site_audits`, `delete_site_audit`
- **Competitor Intelligence & Backlinks:** `get_domain_overview`, `get_ranked_keywords`, `find_serp_competitors`, `get_backlinks_overview`, `get_backlinks_profile`
- **Rank Tracking:** `create_rank_tracker`, `get_rank_tracker`, `add_rank_tracking_keywords`, `remove_rank_tracking_keywords`, `pin_rank_tracking_keywords`, `estimate_rank_tracker_cost` (free), `run_rank_tracker` (uses credits), `get_rank_history` (free)
- **AI Visibility:** `get_ai_visibility_tracker`, `generate_ai_visibility_prompts`, `research_ai_visibility_prompts`, `update_ai_research_keywords`, `complete_ai_research_setup`, `save_ai_visibility_tracker`, `estimate_ai_visibility_cost` (free), `set_ai_visibility_schedule`, `run_ai_visibility_check` (uses credits), `get_ai_visibility_run`, `get_ai_visibility_results`, `get_ai_visibility_answer`, `get_ai_visibility_sources`, `get_ai_visibility_trend`, `export_ai_visibility_data`, `explore_prompt`
- **Google Search Console & GA4:** `list_search_console_sites`, `set_search_console_site`, `get_search_console_performance`, `inspect_urls` (up to 10 URLs/call), `list_google_analytics_properties`, `set_google_analytics_property`, `get_google_analytics_*`, `get_search_opportunities`
- **Reports & IndexNow:** `list_reports`, `get_report`, `save_report`, `delete_report`, `set_report_sharing`, `get_report_format`, `list_report_templates`, `save_report_template`, `delete_report_template`, `submit_indexnow_urls`

---

## 4. Authentication Requirements

Confirmed from `src/server/mcp/api-key-auth.ts`:
- **Headless / Server-to-Server Auth (Recommended for SORA):** OpenSEO personal API key (`oseo_...` prefix) created in OpenSEO **Settings → API keys**, passed server-side via `Authorization: Bearer oseo_<key>` or `x-api-key: oseo_<key>` to `/mcp`.
- **Workspace Binding:** Each `oseo_` key is bound to the active OpenSEO organization/workspace at creation time and re-validates organization membership on every `/mcp` request.

---

## 5. Proposed Dashboard Navigation & 6. UI Design

Add **`SEO Command Centre`** (`/superadmin/seo`) to the Superadmin sidebar, with 9 sub-sections:
1. **Overview** — real GSC clicks/impressions/CTR/position, latest site-audit status & critical issues, saved keyword count, AI visibility status, recent action log. Shows explicit empty/disconnected state when unconfigured—never fake metrics.
2. **Keyword Research** — India-first (`location` / `language`) keyword research (`research_keywords`, `get_suggested_keywords`, `get_keyword_metrics`), clustering, mapping to existing SORA consumer pages, and saving to project.
3. **Site Audits** — `list_site_audits`, `get_audit_issues`, `get_audit_pages`, `get_audit_lighthouse`, and admin-confirmed `run_site_audit`.
4. **Competitor Intelligence** — `get_domain_overview`, `get_ranked_keywords`, `find_serp_competitors`, `get_backlinks_overview` (focused on consumer fertility/women's health domains, separate from clinic CRM).
5. **Rank Tracking** — `get_rank_tracker`, `get_rank_history`, `estimate_rank_tracker_cost` before admin-confirmed `run_rank_tracker`.
6. **Google Search Console** — `get_search_console_performance` (date-range comparisons, declining pages, high-impression/low-CTR queries) and `inspect_urls`.
7. **AI Visibility** — read saved results (`get_ai_visibility_results`, `get_ai_visibility_trend`, `get_ai_visibility_sources`) and cost-previewed checks (`estimate_ai_visibility_cost` before `run_ai_visibility_check`).
8. **Content Planner** — SORA-native human-gated editorial workflow (`planned` → `drafted` → `reviewed` → `published` in `blog_posts`), internal link suggestions, and required medical sources (WHO/ACOG/ASRM/NHS/ESHRE). **Never auto-publishes medical content.**
9. **SEO Settings** — connection health check (`whoami`, `list_projects` reusing `SORA Fertility` / `sorafertility.com`), cache TTL, daily credit guardrails, and per-route `seo_settings` editor.

**Design System:** Warm ivory (`#faf7f2`) background, white (`#ffffff`) cards with `#e6ddd3` borders, muted rose (`#b85d6f`) and botanical sage (`#5e7c6b`) accents, `Playfair Display` headings, `Inter` body/tables, clear loading/empty/error/disconnected states.

---

## 7. Backend Integration Architecture

```
SORA Superadmin UI (/superadmin/seo)
  ↓  (cookie: sora_superadmin)
SORA Authenticated API (/api/superadmin/seo/*)
  ↓  (authorizeSuperadminRequest + Zod/input validation + credit gate + cache)
OpenSEO Server-Side MCP Adapter (src/lib/seo-command/openseo-client.js)
  ↓  (HTTPS Streamable MCP + Authorization: Bearer oseo_...)
OpenSEO MCP Server (OPENSEO_MCP_URL) → DataForSEO / Google Search Console / AI Engines
```

- **Server-side only:** Zero OpenSEO calls or credentials in client components or `NEXT_PUBLIC_*` variables.
- **Resilience:** Request timeouts (`15s`–`30s` depending on tool), deduplication of in-flight identical reads, TTL caching in Supabase/memory for read-only calls, and structured error normalisation without leaking `OPENSEO_API_KEY`.

---

## 8. Environment Configuration Requirements

Server-only environment variables (add privately when moving to Phase B):
- `OPENSEO_CONNECTION_TYPE` — `"mcp"` (verified connection method)
- `OPENSEO_MCP_URL` — e.g. `"https://app.openseo.so/mcp"` (or self-hosted URL)
- `OPENSEO_API_KEY` — personal `oseo_...` API key (never `NEXT_PUBLIC_`)
- `OPENSEO_PROJECT_ID` — existing OpenSEO project ID for **SORA Fertility** (`sorafertility.com`), discovered via `list_projects` rather than creating a duplicate project.

---

## 9. Google Search Console Integration Approach

- Per OpenSEO docs, Google OAuth account connection happens **inside OpenSEO Settings → Integrations** (no new Google OAuth app needed in SORA).
- Once connected in OpenSEO and bound via `set_search_console_site`, SORA calls `get_search_console_performance` (queries, pages, clicks, impressions, CTR, position, date comparisons) and `inspect_urls` (index/canonical status, up to 10 URLs/call).
- Dashboard displays `"Google Search Console not connected in OpenSEO"` until `get_project_context` / `list_search_console_sites` confirms an active binding.

---

## 10. Proposed Database Changes & 11. Security / RLS Design

Existing `seo_settings` and `blog_posts` cover route metadata and published articles, **but cannot** store cached audit snapshots, keyword clusters mapped to SORA URLs, editorial medical-source briefs, or credit/action logs. Proposed minimal schema (to be reviewed/approved before Phase B migration):
1. `seo_integrations` — non-secret config (`provider`, `project_id`, `domain`, `gsc_site_url`, `daily_credit_cap`, `last_health_check_at`). **Never stores plaintext `OPENSEO_API_KEY`.**
2. `seo_audit_history` — cached snapshots of OpenSEO site audits (`audit_id`, `summary_json`, `critical_count`, `created_at`).
3. `seo_keyword_projects` — India-first keyword clusters, intent, metrics, and `target_sora_route` mapping.
4. `seo_content_plans` — human-gated editorial briefs (`topic`, `target_route`, `status` [`planned|drafted|reviewed|published`], `required_medical_sources`, `internal_links`, `approved_by`).
5. `seo_action_log` — audit trail of Superadmin actions, MCP tool called, estimated/actual credit usage, and status (zero secrets).

**RLS:** Enable RLS on all 5 tables with **no `anon` or `authenticated` policies** (accessible exclusively via `service_role` inside `authorizeSuperadminRequest`-protected `/api/superadmin/seo/*` routes).

---

## 12. Cost & Safety Controls

- **Zero automatic recurring credit-spending runs** by default.
- **Explicit confirmation modal** before credit-consuming MCP tools (`research_keywords`, `run_site_audit`, `run_rank_tracker`, `run_ai_visibility_check`, `explore_prompt`), showing `estimate_rank_tracker_cost` / `estimate_ai_visibility_cost` first where supported.
- **Daily/monthly soft cap** stored in `seo_integrations` and enforced in the adapter before calling credit-consuming tools.
- **Read-through caching** on `get_search_console_performance`, `get_audit_*`, `get_rank_history`, and `get_ai_visibility_results`.

---

## 13. Implementation Phases

- **Phase B1 (Adapter & Health Check):** Build `src/lib/seo-command/openseo-client.js` (MCP HTTP JSON-RPC client), `GET/POST /api/superadmin/seo/status`, and `/superadmin/seo` shell + Overview + SEO Settings (read-only `whoami` / `list_projects`).
- **Phase B2 (Database Migration & GSC/Audits):** Apply approved SQL migration for the 5 `seo_*` tables, wire Google Search Console (`get_search_console_performance`, `inspect_urls`) and Site Audits (`list_site_audits`, `get_audit_issues`, confirmed `run_site_audit`).
- **Phase B3 (Keywords, Competitors, Rank Tracking, AI Visibility & Content Planner):** Implement India-first keyword clustering, competitor/backlink views, cost-previewed rank/AI checks, and human-gated Content Planner.
- **Phase B4 (Testing & QA):** Unit tests (mocked MCP responses, auth/CSRF checks, credit-cap enforcement, secret redaction), lint, build, and browser QA.

---

## 14. Risks & Unresolved Questions

1. **OpenSEO Project ID & API Key:** Need `OPENSEO_API_KEY` (`oseo_...`) and confirmation of the existing `SORA Fertility` project ID (`list_projects`) before Phase B1 live testing.
2. **GSC Connection State in OpenSEO:** Need to confirm whether `sorafertility.com` / `www.sorafertility.com` is already linked in OpenSEO **Settings → Integrations**.
3. **MCP Streamable HTTP / SSE Response Format:** OpenSEO uses MCP Streamable HTTP (`POST /mcp` with `Accept: application/json, text/event-stream`); Phase B1 should use `@modelcontextprotocol/sdk` (`StreamableHTTPClientTransport`) rather than hand-rolling JSON-RPC parsing.
4. **India Language Support:** DataForSEO supports India (`location_code: 2356`) and English/Hindi/regional language codes, but Hindi/regional keyword volume coverage varies by query.

---

## 15. Exact Files Expected to Be Created or Modified in Phase B

- **Created:**
  - `landing/supabase/phase5_seo_command_centre.sql` (proposed migration, pending approval)
  - `landing/src/lib/seo-command/openseo-client.js` (server-side MCP adapter)
  - `landing/src/lib/seo-command/guards.js` (cost caps, caching, input validation)
  - `landing/src/app/api/superadmin/seo/command/route.js` (status/overview/GSC/audits)
  - `landing/src/app/api/superadmin/seo/keywords/route.js`
  - `landing/src/app/api/superadmin/seo/content-plans/route.js`
  - `landing/src/app/superadmin/seo/page.js` & `seo.module.css`
  - `landing/tests/seo-command-centre.test.mjs`
- **Modified:**
  - `landing/package.json` (add `@modelcontextprotocol/sdk` in Phase B1)
  - `landing/src/app/superadmin/page.js` (add `SEO Command Centre` sidebar link)
