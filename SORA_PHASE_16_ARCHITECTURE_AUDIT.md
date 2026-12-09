# SORA — Phase 16A Read-Only Architecture Audit

**Date:** 2026-12-07  
**Target Environment:** `sora-staging` (`ivkxtuoaxbcerrckbwwt.supabase.co`)  
**Branch:** `restructure/sora-consumer-platform`

---

## 1. Existing Implementation Inventory

| Area | Existing Files / Tables | Current State | Phase 16 Gap |
| --- | --- | --- | --- |
| **Superadmin Navigation** | `src/app/superadmin/page.js`, `src/components/SuperadminShell.js` | Main console has inline tabs (`clinics`, `leads`, `add`, `packages`, `seo`, `blogs`, `analytics`, `subscribers`, `settings`) plus links to `/superadmin/products`, `/superadmin/orders`, `/superadmin/delivery`, `/superadmin/memberships` | Add dedicated routes & navigation links for `/superadmin/customers`, `/superadmin/assessment-analytics`, `/superadmin/leads`, `/superadmin/subscribers`, `/superadmin/growth`, and `/superadmin/audit` |
| **Customer Directory** | `auth.users`, `consumer_profiles`, `consumer_orders`, `consumer_entitlements`, `user_memberships`, `membership_plans` | No unified customer directory exists | Build `/superadmin/customers` + `/api/superadmin/operations/customers` + `[id]` detail view |
| **Assessment Analytics** | `assessments`, `sora_events`, `leads` | `/api/superadmin/analytics` only reads `sora_events` and leaves `crmLeads: 0` mocked | Build `/superadmin/assessment-analytics` + `/api/superadmin/operations/assessments` using real de-identified aggregates with privacy thresholds |
| **Clinic Lead Operations** | `leads`, `clinic_registry`, `src/app/api/superadmin/leads/route.js`, `src/app/api/clinic/leads/route.js` | Superadmin `leads` API only supports unpaginated `GET`; clinic portal enforces `clinic_id` isolation via `getVerifiedClinicId` | Upgrade `/api/superadmin/leads` (search, filters, pagination, `PATCH` assign/transfer/status/notes + audit log) and build `/superadmin/leads` |
| **Subscribers** | `subscribers`, `src/app/api/superadmin/subscribers/route.js` | Only supports unpaginated `GET` | Upgrade `/api/superadmin/subscribers` (search, status/source filters, pagination, safe unsubscribe `PATCH`, CSV export) and build `/superadmin/subscribers` |
| **Growth Intelligence** | `src/app/api/superadmin/analytics/route.js`, `src/app/superadmin/page.js` | `crmLeads: 0` mocked; mixes `sora_events` only without separating digital commerce, memberships, clinics, and consumer growth | Build `/api/superadmin/operations/growth` + `/superadmin/growth` (and update `analytics` summary) using real DB tables with strict revenue separation |
| **Operational Audit History** | `sora_events`, `membership_events`, `consumer_products`, `leads.payload` | `membership_events` logs membership grants/revocations; no unified audit feed | Build `src/lib/operations/audit.js` + `/api/superadmin/operations/audit` + `/superadmin/audit` recording non-sensitive admin actions in `sora_events` (`event_name = 'admin_audit'`) merged with `membership_events` |

---

## 2. Database & Migration Assessment

**Result: NO SQL MIGRATION REQUIRED.**
- All required entities (`consumer_profiles`, `consumer_orders`, `consumer_entitlements`, `user_memberships`, `membership_plans`, `assessments`, `leads`, `clinic_registry`, `subscribers`, `sora_events`, `membership_events`, `consumer_products`) exist in staging.
- Lead assignment history and internal administrative notes can be stored safely in `leads.payload` (`JSONB`) and `sora_events` (`event_name = 'admin_audit'`, `metadata` `JSONB`) without altering any table schema.
- Existing clinic lead isolation (`getVerifiedClinicId` in `src/app/api/clinic/leads/route.js`) and consent-only lead creation remain untouched.
