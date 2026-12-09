# SORA Phase 3 — Staging Integration Test Plan

**Project:** `D:\SORA`  
**Branch:** `restructure/sora-consumer-platform`  
**Target Supabase Project:** `sora-staging` (`ivkxtuoaxbcerrckbwwt`, `https://ivkxtuoaxbcerrckbwwt.supabase.co`)  
**Date:** 2026-12-04  

---

## Recommendation

**`READY FOR STAGING TESTING`**

> All Phase 3 routes, auth cookie helpers, RLS-scoped API handlers, private Storage handlers, and `start-staging.ps1` environment isolation checks are verified in code. Live execution requires creating/confirming two disposable staging test users in `sora-staging` and ensuring `http://localhost:3000/my-account/reset-password` is allowlisted in `sora-staging` Auth Redirect URLs (if testing password recovery).

---

## 1. Environment & Launcher Verification

Inspected [`landing/scripts/start-staging.ps1`](scripts/start-staging.ps1) and verified variable presence in `landing/.env.staging.local` (without exposing values):

- **Process Isolation:** `start-staging.ps1` clears 17 sensitive keys (`NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `SMTP_*`, `NEXT_PUBLIC_GTM_ID`, `NEXT_PUBLIC_META_PIXEL_ID`) in the PowerShell process before loading `landing/.env.staging.local`.
- **Hard Staging Guard:** Aborts immediately if `NEXT_PUBLIC_SUPABASE_URL` or `SUPABASE_URL` does not exactly match `https://ivkxtuoaxbcerrckbwwt.supabase.co`, or if any `rzp_live_*` Razorpay key is detected.
- **Confirmed `.env.staging.local` Keys:** `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_URL` both point to `https://ivkxtuoaxbcerrckbwwt.supabase.co`; `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are populated; `SMTP_*`, `NEXT_PUBLIC_GTM_ID`, and `NEXT_PUBLIC_META_PIXEL_ID` are empty (`len=0`).

---

## 2. Required Test Accounts & Configuration Prerequisites

1. **Launch Command:** Run `powershell -ExecutionPolicy Bypass -File landing/scripts/start-staging.ps1 -Port 3000`.
2. **Test Accounts (Disposable Staging Accounts Only):**
   - **User A (Primary):** e.g. `sora.staging.usera@example.com` (used for full CRUD, export, and cross-user isolation checks).
   - **User B (Isolation Peer):** e.g. `sora.staging.userb@example.com` (used to verify User A cannot read, update, download, or delete User B's rows/files).
   - **User C (Account Deletion Target):** e.g. `sora.staging.delete@example.com` (so destructive account deletion testing does not remove User A/B before isolation checks complete).
3. **Supabase Auth (`sora-staging`) Prerequisites:**
   - **Email Confirmation:** If *Confirm email* is enabled under **Authentication -> Providers -> Email**, `POST /api/my-account/register` returns `requiresEmailConfirmation: true` without setting session cookies; either confirm the test users in **Authentication -> Users** or use real inboxes / temporarily disable email confirmation in `sora-staging` for test runs.
   - **Redirect URL Allowlist:** For `forgot-password` -> `reset-password` testing, add `http://localhost:3000/my-account/reset-password` under **Authentication -> URL Configuration -> Redirect URLs** in `sora-staging`.
   - **Built-in Mailer Limits:** `SMTP_*` in `.env.staging.local` is intentionally empty (`len=0`), which only affects app-level clinic SMTP. Consumer signup/reset emails use **Supabase Auth's mailer** in `sora-staging`, which has strict rate limits unless custom staging SMTP is configured in the Supabase dashboard.
4. **Sample Files for Document Vault Testing:**
   - Valid sample PDF (`<= 10 MB`) and PNG/JPEG (`<= 10 MB`).
   - Invalid test file: `.txt` or `.exe`, and/or a file `> 10 MB` (10,485,760 bytes).

---

## 3. Staging Integration Test Cases

### Suite A — Unauthenticated Access Rejection
| ID | Target | Action | Expected Result |
|---|---|---|---|
| **A1** | `GET /my-journey` (and `/my-journey/cycle`, `/reports`, `/settings`) | Request without `sora_consumer_at` / `sora_consumer_rt` cookies | `307` redirect to `/my-account/login?next=...` via [`src/proxy.js`](src/proxy.js); server layout in `my-journey/layout.js` also enforces `getConsumerSession()`. |
| **A2** | `GET /api/my-journey/overview` | Request without auth cookies | `401` `{ success: false, message: "Authentication required." }`. |
| **A3** | `POST /api/my-journey/cycle`, `journal`, `medications`, `appointments`, `documents`, `PATCH /profile`, `GET /export`, `DELETE /account` | Request each without auth cookies | `401` `{ success: false, message: "Authentication required." }` on every endpoint. |
| **A4** | `/my-account/login`, `/register`, `/forgot-password`, `/reset-password`, `/my-journey/*` | Inspect HTML `<head>` / network scripts | Zero Google AdSense (`pagead2.googlesyndication.com`), GTM, or Meta Pixel scripts; `<meta name="robots" content="noindex, nofollow">`. |

### Suite B — Consumer Authentication Flows (`/api/my-account/*`)
| ID | Flow | Action | Expected Result |
|---|---|---|---|
| **B1** | Registration validation | `POST /api/my-account/register` with invalid email, weak password (`"short"` or no digit), or `consentAccepted: false` | `400` with validation error; no Supabase user created. |
| **B2** | Valid registration | `POST /api/my-account/register` with valid email, strong password (`>= 8` chars, letter + number), `displayName`, `consentAccepted: true` | `200` `{ success: true }`. If email confirmation disabled: `requiresEmailConfirmation: false`, `sora_consumer_at` & `sora_consumer_rt` `httpOnly` `SameSite=Lax` cookies set, `consumer_profiles` row upserted with `consent_accepted_at`. If enabled: `requiresEmailConfirmation: true`. |
| **B3** | Login (invalid & valid) | `POST /api/my-account/login` with wrong password, then User A's valid credentials | Wrong password -> `401` `"Invalid email or password."`. Valid -> `200`, `sora_consumer_at` & `sora_consumer_rt` `httpOnly` cookies set, `consumer_profiles` row ensured. |
| **B4** | Token refresh & per-request client | Expire/omit `sora_consumer_at` while keeping valid `sora_consumer_rt`, call `GET /api/my-journey/overview` | `getConsumerSession()` refreshes via `anonClient.auth.refreshSession`, `applyCookies` updates cookies, returns `200` with User A's data. |
| **B5** | Forgot & reset password | `POST /api/my-account/forgot-password` for registered & unregistered emails; follow recovery `code` to `/my-account/reset-password` -> `POST /api/my-account/reset-password` | `forgot-password` returns non-enumerating `200` in both cases. `reset-password` exchanges `code` via `exchangeCodeForSession`, updates password via `authed.auth.updateUser`, sets cookies, and subsequent login with new password succeeds. |
| **B6** | Logout | `POST /api/my-account/logout` | `200` `{ success: true }`, both cookies cleared (`Max-Age=0`), subsequent `GET /api/my-journey/overview` returns `401`. |

### Suite C — Profile & Journey CRUD (`/api/my-journey/*` as User A)
| ID | Resource | Action | Expected Result |
|---|---|---|---|
| **C1** | Profile (`/api/my-journey/profile`) | `GET`, then `PATCH` (`display_name`, `timezone`, `locale`), then `GET` | `200` with persisted values in `consumer_profiles`. |
| **C2** | Cycle (`/api/my-journey/cycle`) | `POST` (`period_start`, `period_end`, `flow_intensity`, `notes`), `POST` invalid (`period_end < period_start`), `GET`, `DELETE ?id=...` | Valid `POST` -> `201`; invalid date range -> `400`; `GET` lists record; `DELETE` removes record. |
| **C3** | Daily Journal (`/api/my-journey/journal`) | `POST` (`entry_date`, `symptoms`, `mood`, `energy_level` `1..5`, `notes`), `POST` same `entry_date` with updated notes, `GET`, `DELETE ?id=...` | Upserts cleanly on `(user_id, entry_date)` without duplicate row; invalid `energy_level` (`6`) -> `400`. |
| **C4** | Medications (`/api/my-journey/medications`) | `POST`, `PATCH` (`status: "completed"`), `GET`, `DELETE ?id=...` | `201` on create, `200` status update, `200` on delete. |
| **C5** | Appointments (`/api/my-journey/appointments`) | `POST` (`appointment_at`, `doctor_or_clinic`, `location_or_link`), `PATCH` (`status: "completed"` or `"cancelled"`), `GET`, `DELETE ?id=...` | `201` create, `200` status update, `200` delete. |
| **C6** | Overview & Timeline (`/api/my-journey/overview`) | Create 1 record of each type, call `GET /api/my-journey/overview` | `200` returning `user`, `profile`, `cycles`, `journal`, `medications`, `documents`, `appointments`, and sorted `timeline`. |

### Suite D — Private Health Document Vault (`/api/my-journey/documents*`)
| ID | Action | Expected Result |
|---|---|---|
| **D1** | Upload invalid file type (`.txt`) or `> 10 MB` via `POST /api/my-journey/documents` | `400` rejection; nothing written to `consumer-health-docs` or `health_documents`. |
| **D2** | Upload valid PDF/PNG (`<= 10 MB`) via `POST /api/my-journey/documents` | `201` with document metadata; object stored in private bucket `consumer-health-docs` at `<userA_id>/<docId>_<safeName>`. |
| **D3** | List documents via `GET /api/my-journey/documents` | `200` returning User A's document metadata (no `storage_object_path` leaked in list projection). |
| **D4** | Request signed URL via `GET /api/my-journey/documents/[id]/download` | `200` `{ success: true, signedUrl, fileName }`; fetching `signedUrl` returns the uploaded file bytes; direct unauthenticated public URL to `consumer-health-docs` fails (`400`/`404`). |
| **D5** | Delete document via `DELETE /api/my-journey/documents?id=<id>` | `200`; removes object from `consumer-health-docs` and row from `health_documents`; subsequent download returns `404`. |

### Suite E — Two-User Cross-Account Isolation (User A vs User B)
| ID | Setup | Cross-User Attack Attempt (Authenticated as User A) | Expected Result |
|---|---|---|---|
| **E1** | User B creates cycle, journal, medication, appointment, and uploads a document (`docB_id`). | User A calls `GET /api/my-journey/overview`, `/cycle`, `/journal`, `/medications`, `/appointments`, `/documents`, `/export`. | Zero records or documents belonging to User B appear in any response. |
| **E2** | User B's record IDs (`medB_id`, `apptB_id`, `cycleB_id`, `journalB_id`, `docB_id`) | User A calls `PATCH /api/my-journey/medications` with `id: medB_id`, `PATCH /api/my-journey/appointments` with `id: apptB_id`, and `DELETE` on `cycleB_id`, `journalB_id`, `medB_id`, `apptB_id`, `docB_id`. | RLS + `.eq("user_id", ctx.user.id)` blocks all mutations (`400`/`404` or 0 rows affected); User B verifies all records and files remain intact. |
| **E3** | User B's `docB_id` | User A calls `GET /api/my-journey/documents/${docB_id}/download`. | `404` `"Document not found."`; no signed URL generated. |
| **E4** | User B's Storage path (`<userB_id>/<file>`) | Using User A's JWT (`createConsumerAuthedClient`), attempt direct Supabase Storage `.download()` / `.remove()` on User B's folder path. | Denied by `storage.objects` RLS policy (`(storage.foldername(name))[1] = auth.uid()::text`). |

### Suite F — Data Export & Permanent Account Deletion (User C)
| ID | Action | Expected Result |
|---|---|---|
| **F1** | `GET /api/my-journey/export` as User C (with records & document metadata) | `200` `application/json` attachment (`Cache-Control: no-store`) containing only User C's `account`, `profile`, `cycle_records`, `daily_journal_entries`, `medication_records`, `health_documents`, `appointments`. |
| **F2** | `DELETE /api/my-journey/account` with wrong confirmation text (`"delete"`) | `400` rejection; account and records remain intact. |
| **F3** | `DELETE /api/my-journey/account` with `{ "confirmationText": "DELETE MY ACCOUNT" }` | `200`; Storage files in `consumer-health-docs/<userC_id>/*` removed, `auth.users` row deleted (`ON DELETE CASCADE` removes all 6 `consumer_*` tables), auth cookies cleared, and subsequent login with User C fails (`401`). |

---

## 4. Known Limitations & Blockers

- **No Code Blockers:** All routes, RLS policies, and staging safeguards are in place.
- **Known Limitations for Live Staging Runs:**
  1. **Email Delivery Rate Limit:** `sora-staging` relies on Supabase's built-in auth mailer unless custom SMTP is configured in the Supabase dashboard. Rapid repeated `register` or `forgot-password` tests may hit Supabase's hourly email limit.
  2. **Storage Cleanup Error Handling on Account Delete:** In `landing/src/app/api/my-journey/account/route.js`, `supabaseAdmin.storage.from("consumer-health-docs").remove(paths)` does not abort if Storage removal fails before `deleteUser()`. No cross-user exposure occurs, but a transient Storage error could leave an unreachable orphaned file in `consumer-health-docs`.
  3. **Clinic CRM & Razorpay Out of Scope:** Clinic CRM/superadmin routes and Razorpay payment/membership flows are intentionally isolated and excluded from this Phase 3 test plan.
