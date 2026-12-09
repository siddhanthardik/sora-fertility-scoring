# SORA Fertility — Wave 3, Batch D Route Inventory (Admin & Superadmin)

**Source of Truth:** Verified directly against `landing/src/app/` (`superadmin/page.js`, `superadmin/memberships/page.js`, `components/SuperadminLeads.js`, `components/RichTextEditor.js`, `components/LeadDetailsModal.js`) and `SORA_WAVE3_ROUTE_INVENTORY.md`.  
**Note:** No separate `/admin` route exists in `landing/src/app/`; all platform administration lives under `/superadmin` and `/superadmin/memberships`.

---

## 1. Route & Screen Matrix

| # | Route | Page Name | User / Role | Desktop & Mobile Screens |
|---|---|---|---|---|
| 1 | `/superadmin` | Superadmin Auth Gate & Network Console | Superadmin (password-gated session via `/api/superadmin/session`) | `01-superadmin-auth-desktop.png`, `02-superadmin-auth-mobile.png`, `03-superadmin-clinics-desktop.png`, `04-superadmin-clinics-mobile.png`, `05-superadmin-leads-desktop.png`, `06-superadmin-leads-mobile.png` |
| 2 | `/superadmin/memberships` | Superadmin Consumer Memberships & Grants | Superadmin (shared `/api/superadmin/session`) | `07-superadmin-memberships-desktop.png`, `08-superadmin-memberships-mobile.png` |

---

## 2. Detailed Route Specifications

### Route 1: `/superadmin` (`src/app/superadmin/page.js`)
- **Purpose:** Central platform operations console for managing SaaS clinic tenants, cross-network leads, subscription packages, SEO metadata, blog CMS, analytics, newsletter subscribers, and platform settings.
- **Components & Dependencies:**
  - `RichTextEditor` (`src/app/components/RichTextEditor.js`)
  - `SuperadminLeads` (`src/app/components/SuperadminLeads.js`) + `LeadDetailsModal` (`src/app/components/LeadDetailsModal.js`)
  - APIs: `/api/superadmin/session` (`GET`/`POST`/`DELETE`), `/api/superadmin/clinics` (`GET`/`POST`), `/api/superadmin/clinics/update` (`POST`), `/api/superadmin/leads` (`GET`), `/api/superadmin/plan-limits`, `/api/superadmin/packages`, `/api/superadmin/seo`, `/api/superadmin/blogs`, `/api/superadmin/analytics`, `/api/superadmin/subscribers`, `/api/superadmin/settings`, `/api/superadmin/upload`.
- **Existing Tabs (Sidebar Navigation):**
  1. `Registered Clinics` (`clinics`): 4 summary metrics (`Total Clinics`, `Active`, `Pending Auth`, `Assessments`), search (`name`, `ownerName`, `ownerEmail`, `clinicId`), 10-item pagination, inline `plan` (`starter`/`growth`/`enterprise`), `status` (`active`/`trial`/`paused`/`blocked`), `verificationStatus` (`verified`/`pending`), `Setup` modal (white-label/report type), and `Code` embed copy.
  2. `Leads Management` (`leads`): `SuperadminLeads` table (`Name`, `Contact`, `Clinic`, `Triage Tier`, `Captured Date`), search, refresh, and `LeadDetailsModal`.
  3. `Add New Clinic` (`add`): Tenant onboarding form (`name`, `ownerName`, `ownerEmail`, `notificationEmail`, `allowedDomains`, `plan`, `status`).
  4. `Package Manager` (`packages`): Edit package pricing/features (`/api/superadmin/packages/[id]`).
  5. `SEO Management` (`seo`): Edit meta title, description, and keywords per public route.
  6. `Blog Management` (`blogs`): Create/edit/publish articles with `RichTextEditor` and image upload.
  7. `Growth Intelligence` (`analytics`): Date-range filter (`all`, etc.) and platform usage summary.
  8. `Newsletter Subscribers` (`subscribers`): Subscriber list and CSV export (`exportSubscribersCsv`).
  9. `Platform Settings` (`settings`): Superadmin password update, widget host URL, and plan limits.
- **Important States:**
  - Unauthenticated password gate (`Enter access code...`, `Authenticate`, invalid password error).
  - Loading state while checking session or fetching tenants/leads.
  - Empty search / empty table states (`No clinics found matching your search.`).
  - Modal open states (Clinic Report Settings modal, Lead Details modal).
  - Success/error feedback banners.
- **Security-Sensitive Actions:**
  - Superadmin password authentication & sign out (`DELETE /api/superadmin/session`).
  - Blocking/pausing clinic tenants (`status: blocked`) and changing verification status (`verified`/`pending`).
  - Updating superadmin access password (`/api/superadmin/settings`).
  - Viewing patient lead details across clinics (must never expose real PHI in design samples).

---

### Route 2: `/superadmin/memberships` (`src/app/superadmin/memberships/page.js`)
- **Purpose:** Server-enforced consumer `SORA+` membership plan management, manual email-based access grants, active membership revocation, and audit history.
- **Components & Dependencies:**
  - Standalone client page sharing `/api/superadmin/session` auth.
  - APIs: `/api/superadmin/memberships/plans` (`GET`/`POST`/`PATCH`), `/api/superadmin/memberships/grants` (`GET`/`POST`/`PATCH`).
  - Link back to `/superadmin`.
- **Existing Sections:**
  1. **Unauthenticated Gate:** Superadmin password login form (`Sign In`).
  2. **Grant Membership to Consumer:** Email lookup (`Search consumer email...` + `Find User`), matched user list, grant form (`User UUID`, `Plan` select, `Optional expiry date`, `Notes (optional)`, `Grant Membership` button).
  3. **Membership Plans:** Active/inactive plan list with `Activate` / `Deactivate` toggle, plus inline create/save plan form (`Slug`, `Plan name`, `Tier code`, `Description`, `Save Plan`).
  4. **User Memberships:** List of granted/active memberships (`user_id`, `plan slug`, `status`, `expires_at`) with `Revoke` action for active memberships.
  5. **Recent Membership Audit Events:** Chronological audit log (`event_type`, `user_id`, `actor_type`, `created_at`).
- **Important States:**
  - Session checking (`Checking superadmin session...`), unauthenticated gate, auth error.
  - Status success banner (`Membership granted and entitlements recorded.`, `Membership and entitlements revoked.`) and error banner.
  - Empty memberships state (`No user memberships recorded yet.`).
  - Destructive confirmation state for `Revoke` (and plan deactivation) in UI design.
- **Security-Sensitive Actions:**
  - Manual entitlement grant by User UUID (`POST /api/superadmin/memberships/grants`).
  - Revoking active consumer membership (`PATCH /api/superadmin/memberships/grants` with audit reason).
  - Deactivating membership plans (`PATCH /api/superadmin/memberships/plans`).
