# SORA Native SEO Command Centre — Stage 3 Report
## Live Website SEO Audit, AEO Optimization & Organic Growth Plan

**Date:** 2026-12-07  
**Live Target Audited:** `https://www.sorafertility.com`  
**Staging Audit Record ID:** `8cfb6db6-9968-488b-884f-44bf9ddd9a39` (`sora-staging` / `ivkxtuoaxbcerrckbwwt.supabase.co`)  
**Google Search Console & GA4:** Disconnected (manual credential setup deferred per Stage 3 instructions)

---

## 1. Actual Live Crawl Statistics (`https://www.sorafertility.com`)

Executed using SORA's native SSRF-protected `cheerio` crawler (`maxPages: 40`, `delayMs: 350`, private routes excluded):
- **Pages Crawled:** `27` (25 HTTP `200`, 2 HTTP `404`)
- **Indexable Pages:** `25`
- **Sitemap Found:** `true` (`12` URLs on live `sitemap.xml`)
- **Robots.txt Found:** `true`
- **Broken Internal Links:** `2` (`https://sorafertility.com/egg-freezing-planner` → `404`, `https://sorafertility.com/ovulation-calculator` → `404`)
- **Missing Canonical Tags:** `27 / 27` crawled URLs
- **Duplicate Titles / Meta Descriptions:** `16` pages sharing fallback title/description
- **Missing H1:** `1` (`/sitemap.xml` queued via internal link — fixed in crawler to skip non-HTML assets)
- **Multiple H1 Tags:** `1` (`/sample-report` with `11` H1 tags)
- **Orphan Pages (in sitemap with 0 discovered internal inlinks):** `1` (`/sample-report`)
- **Thin Content Indicators (< 300 words):** `9`
- **Invalid JSON-LD Pages:** `0`
- **Missing Image Alt Text Pages:** `0`
- **Average AEO Heuristic Score (25 HTTP `200` pages):** `39 / 100` *(editorial heuristic only; does not predict AI citations)*

---

## 2. Pages Inspected & Observed Findings

| Path | Status | In Sitemap | Words | H1 | AEO Score | Observed Live Issues |
|---|---|---|---|---|---|---|
| `/` | 200 | Yes | 355 | 1 | 26/100 | Missing canonical, duplicate title/description/content indicator |
| `/about` | 200 | Yes | 246 | 1 | 26/100 | Missing canonical, thin content (246 words) |
| `/blog` | 200 | Yes | 319 | 1 | 26/100 | Missing canonical, duplicate metadata across category query variants |
| `/blog/what-is-fertility-reproductive-health` | 200 | Yes | 1192 | 1 | **100/100** | Missing canonical |
| `/blog/can-you-get-pregnant-naturally-with-low-amh-what-you-need-to-know` | 200 | No | 1641 | 1 | **90/100** | Missing canonical, not in live sitemap |
| `/blog/can-you-get-pregnant-only-on-ovulation-day` | 200 | No | 1141 | 1 | **90/100** | Missing canonical, not in live sitemap |
| `/contact` | 200 | Yes | 154 | 1 | 26/100 | Missing canonical, skipped heading hierarchy, thin content, fallback title |
| `/fertility-assessment` | 200 | Yes | 442 | 1 | 38/100 | Missing canonical, skipped heading hierarchy |
| `/pcos-assessment` | 200 | Yes | 307 | 1 | 36/100 | Missing canonical, skipped heading hierarchy |
| `/tools` | 200 | Yes | 278 | 1 | 26/100 | Missing canonical, thin content, fallback title/description |
| `/tools/period-calculator` | 200 | No | 444 | 1 | 36/100 | Missing canonical, skipped heading hierarchy, not in live sitemap |
| `/tools/ovulation-calculator` | 200 | No | 98 | 1 | 14/100 | Missing canonical, thin content (98 words), fallback title/description |
| `/tools/due-date-calculator` | 200 | No | 475 | 1 | 54/100 | Missing canonical, title > 65 chars, not in live sitemap |
| `/tools/egg-freezing-planner` | 200 | No | 126 | 1 | 26/100 | Missing canonical, title > 65 chars, skipped headings, thin content |
| `/tools/bmi-calculator` | 200 | No | 377 | 1 | 46/100 | Missing canonical, not in live sitemap |
| `/sample-report` | 200 | Yes | 1138 | 11 | 60/100 | Missing canonical, 11 H1 tags, fallback title, orphan page |
| `/privacy-policy`, `/terms-of-service`, `/cookie-policy` | 200 | Yes | 352–483 | 1 | 26–44/100 | Missing canonical, fallback title/description |
| `/egg-freezing-planner` | **404** | No | 6 | 1 | N/A | Broken internal link missing `/tools/` prefix |
| `/ovulation-calculator` | **404** | No | 6 | 1 | N/A | Broken internal link missing `/tools/` prefix |

**Key Context:** Verification against `D:\SORA\landing\src` confirmed that the two broken `/egg-freezing-planner` and `/ovulation-calculator` links are already fixed in the local `restructure/sora-consumer-platform` branch, and local `sitemap.js` + SEO-optimised Pages 1–7 already exist locally—live production is simply running an older build.

---

## 3. Prioritized SEO & AEO Improvements

- **P0 — Critical Technical & Indexing:**
  1. Deploy local `restructure/sora-consumer-platform` fixes to resolve the 2 live `404` internal links (`/egg-freezing-planner`, `/ovulation-calculator`) and expand live `sitemap.xml` from 12 URLs to all 21+ static routes + published `blog_posts`.
  2. Enforce `https://www.sorafertility.com` canonical tags on all public pages (currently missing on all 27 live URLs) and 301-redirect apex `sorafertility.com` to `www.sorafertility.com`.
- **P1 — High-Impact Metadata & Heading Structure:**
  1. Replace shared fallback titles/descriptions on `/tools`, `/contact`, `/sample-report`, legal pages, and `/tools/ovulation-calculator` with unique route-specific metadata.
  2. Reduce `/sample-report` from 11 `<h1>` tags to 1 `<h1>` (demote section headings to `<h2>`).
  3. Keep `title` under 65 characters on `/tools/due-date-calculator` and `/tools/egg-freezing-planner`.
- **P2 — Internal Linking & Structured Data:**
  1. Link `/sample-report` from `/fertility-assessment` and `/tools` so it is no longer an orphan sitemap URL.
  2. Add `WebPage` + `BreadcrumbList` + `FAQPage` JSON-LD consistently across `/tools/*` and `/blog/*`.
  3. Normalize `/blog?category=...` canonicals to `/blog`.
- **P3 — Content Expansion & AEO Readiness:**
  1. Ship the local educational copy for `/tools/ovulation-calculator` (live: 98 words, AEO `14/100`) and `/tools/egg-freezing-planner` (live: 126 words, AEO `26/100`) so they match SORA's blog AEO benchmark (`90–100/100`).
  2. Add answer-first summaries, question-based H2/H3s, and explicit medical source citations (ASRM, ESHRE, ACOG, WHO, NHS, ICMR) to `/fertility-assessment` and `/pcos-assessment`.

---

## 4. Free Keyword Clusters & 90-Day Editorial Calendar

Seeded `24` real Google Autocomplete (India) keywords into `seo_keyword_projects` (zero fabricated search volume, CPC, KD, or rankings):
- **Clusters:** Egg Freezing & Preservation (`/tools/egg-freezing-planner`), Ovulation & Fertile Window (`/tools/ovulation-calculator`), Menstrual Cycle & Period Tracking (`/tools/period-calculator`), Pregnancy & Due Date (`/tools/due-date-calculator`), PCOS & Hormonal Health (`/pcos-assessment`), BMI & Preconception Health (`/tools/bmi-calculator`), Fertility Readiness & Assessment (`/fertility-assessment`).

Seeded `6` bi-weekly (90-day) human-gated editorial plans into `seo_content_plans` (`status: 'planned'`, zero auto-publishing):
1. *Weeks 1–2:* `amh levels by age chart` → `/blog/amh-levels-by-age-guide` (ASRM, ESHRE, ACOG)
2. *Weeks 3–4:* `egg freezing process india` → `/blog/egg-freezing-process-india-guide` (ASRM, ESHRE, ICMR)
3. *Weeks 5–6:* `pcos vs pcod fertility` → `/blog/pcos-vs-pcod-fertility-guide` (WHO, ASRM, ESHRE, NHS)
4. *Weeks 7–8:* `how to calculate fertile window` → `/blog/how-to-calculate-fertile-window` (ACOG, NHS)
5. *Weeks 9–10:* `causes of irregular periods fertility` → `/blog/irregular-periods-causes-evaluation` (ACOG, NHS, WHO)
6. *Weeks 11–12:* `bmi and fertility impact` → `/blog/bmi-and-fertility-guide` (WHO, ICMR, NICE)

---

## 5. Competitor Review
- `seo_competitors` currently has **`0` configured domains** in `sora-staging`. Per Stage 3 rules, no competitor domains were invented or crawled without approval.

---

## 6. Changes Implemented vs. Awaiting Approval

### Implemented in Stage 3
- [crawler.js](file:///D:/SORA/landing/src/lib/seo-command/crawler.js) & [crawler/route.js](file:///D:/SORA/landing/src/app/api/superadmin/seo/crawler/route.js): Skip non-HTML assets (`.xml`, `.json`, `.pdf`, images) from HTML SEO parsing; compute transparent `seoScore` (`0–100`) with explicit methodology disclaimer.
- [superadmin/seo/page.js](file:///D:/SORA/landing/src/app/superadmin/seo/page.js): Added P0/P1 critical & high-priority issue badges, page-level technical SEO scores (`Tech Score`), keyword & content opportunity counts, and transparent methodology notes.
- Saved real live audit (`8cfb6db6-9968-488b-884f-44bf9ddd9a39`), `24` free keywords, and `6` planned content briefs to `sora-staging`.

### Awaiting User Approval
- Deploying `restructure/sora-consumer-platform` to production to resolve live missing canonicals, stale 12-URL sitemap, duplicate metadata, and the 2 live 404 internal links.
- Approving any competitor domains to add to `seo_competitors` for public-page comparison.
- Human clinical review/approval of the 6 planned 90-day medical articles before drafting/publishing.
- Configuring Google OAuth / Service Account & `GA4_PROPERTY_ID` credentials when ready.

---

## 7. Verification Results (After Final Edit)
- `node --test tests/*.mjs`: **121 / 121 passed** (`0` failed, `0` skipped)
- `npm run build`: **Passed** (`Next.js 16.5.0`, `140/140` static pages generated)
- `npm run lint`: **Completed** (verified in parallel check)
