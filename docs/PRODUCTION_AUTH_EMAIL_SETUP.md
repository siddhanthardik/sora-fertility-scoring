# SORA Fertility — Production Authentication & Custom SMTP Setup Guide

This guide documents how to configure **Resend** as the custom SMTP provider for **Supabase Auth** using `auth.sorafertility.com`, install SORA's branded authentication templates, verify DNS records (SPF, DKIM, DMARC), and test end-to-end delivery.

> **Important:** Editing HTML files in `landing/emails/auth/` does **not** automatically update Supabase's live hosted email templates. You must paste each template into the Supabase Dashboard (Section 8). Never commit SMTP passwords or API keys to Git.

---

## 1. Create / Access Your Resend Account

1. Sign in to [Resend](https://resend.com) (or create an organization account for SORA Fertility).
2. Keep transactional authentication emails separate from marketing campaigns:
   - Use a dedicated subdomain: **`auth.sorafertility.com`**.
   - Disable **Click Tracking** and **Open Tracking** (link rewriting) in Resend domain settings so Supabase authentication links (`{{ .ConfirmationURL }}`) are never rewritten and remain trustworthy in email clients.

---

## 2. Add `auth.sorafertility.com` as a Sending Domain

1. In Resend Dashboard → **Domains** → **Add Domain**.
2. Enter: **`auth.sorafertility.com`**.
3. Select the region closest to your Supabase project (e.g., `ap-south-1` / Mumbai or `us-east-1`).
4. Resend will generate the exact DNS records for your domain. **Do not invent or reuse records from another domain** — copy only the exact values shown in your Resend Dashboard.

---

## 3. Exact DNS Record Types & Where to Enter Them

In your DNS provider (Cloudflare / Route53 / GoDaddy / Namecheap) for `sorafertility.com`:

| Purpose | Record Type | Host / Name (in DNS) | Value |
|---|---|---|---|
| **DKIM** | `TXT` (or `CNAME`, as shown by Resend) | Exact DKIM host provided by Resend (e.g. `resend._domainkey.auth`) | Exact DKIM public key string provided by Resend |
| **SPF (Return-Path / Bounce)** | `MX` & `TXT` | Exact bounce subdomain host provided by Resend (e.g. `send.auth`) | Exact `MX` server & `v=spf1 include:... ~all` value provided by Resend |
| **DMARC** | `TXT` | `_dmarc.auth` | `v=DMARC1; p=quarantine; rua=mailto:support@sorafertility.com; adkim=s; aspf=s` (start with `p=none` during initial testing, then move to `p=quarantine` or `p=reject`) |

> Note: If your DNS provider automatically appends `.sorafertility.com`, enter `send.auth` / `_dmarc.auth` rather than `send.auth.sorafertility.com`.

---

## 4. Verify SPF, DKIM, and DMARC

1. After saving DNS records, click **Verify DNS Records** in Resend.
2. Wait for all three checks (**DKIM**, **SPF**, **DMARC**) to show **Verified**.
3. Optionally verify propagation from a terminal:
   - `nslookup -type=TXT _dmarc.auth.sorafertility.com`
   - `nslookup -type=TXT resend._domainkey.auth.sorafertility.com`
4. In Resend Domain Settings for `auth.sorafertility.com`, confirm **Click Tracking = OFF** and **Open Tracking = OFF**.

---

## 5. Create an SMTP API Key & Configure Supabase Authentication

1. In Resend → **API Keys** → **Create API Key** (permission: **Sending access**, domain: `auth.sorafertility.com`). Copy the key (`re_...`) into your password manager.
2. In **Supabase Dashboard** → **Authentication** → **SMTP Settings**:
   - Enable **Custom SMTP**.
   - **Host:** `smtp.resend.com`
   - **Port:** `465` (SSL/TLS) or `587` (STARTTLS)
   - **Username:** `resend`
   - **Password:** `<Your Resend API Key>` (stored only in Supabase Dashboard, never in Git)
   - **Minimum interval per user:** `60` seconds (recommended)

---

## 6. Configure Sender Email & Sender Name

In **Supabase Dashboard** → **Authentication** → **SMTP Settings**:

- **Sender email:** `no-reply@auth.sorafertility.com`
- **Sender name:** `SORA Fertility`

For application-sent security notifications (`password-changed`, `email-changed`) via `src/lib/email/auth-notifications.js`, set in `.env.local` / server environment (never in Git):

- `RESEND_API_KEY=<Your Resend API Key>`
- `RESEND_AUTH_FROM_EMAIL="SORA Fertility <no-reply@auth.sorafertility.com>"`

---

## 7. Configure Site URL & Allowed Redirect URLs

In **Supabase Dashboard** → **Authentication** → **URL Configuration**:

- **Site URL:** `https://www.sorafertility.com`
- **Additional Redirect URLs:**
  - `https://www.sorafertility.com/my-account/confirm`
  - `https://www.sorafertility.com/my-account/confirm?*`
  - `https://www.sorafertility.com/my-account/reset-password`
  - `https://www.sorafertility.com/reset-password`
  - `https://sorafertility.com/my-account/confirm`
  - `https://sorafertility.com/my-account/reset-password`
  - *(For staging/local only, add your staging URL and `http://localhost:3000/my-account/**`)*

---

## 8. Install SORA Branded Templates in Supabase

In **Supabase Dashboard** → **Authentication** → **Email Templates**, copy the exact HTML from `landing/emails/auth/` into each corresponding template:

| Supabase Template | Source File in Repo | Subject Line |
|---|---|---|
| **Confirm signup** | `landing/emails/auth/confirmation.html` | `Welcome to SORA Fertility — Confirm your email` |
| **Reset password** | `landing/emails/auth/recovery.html` | `Reset your SORA Fertility password` |
| **Magic Link** | `landing/emails/auth/magic-link.html` | `Your secure sign-in link for SORA Fertility` |
| **Change Email Address** | `landing/emails/auth/email-change.html` | `Confirm your new SORA Fertility email address` |
| **Invite user** | `landing/emails/auth/invite.html` | `You're invited to SORA Fertility` |
| **Reauthentication** | `landing/emails/auth/reauthentication.html` | `Verify your identity — SORA Fertility` |

*(Plain-text versions are stored alongside each `.html` file as `.txt`, and `password-changed.html` / `email-changed.html` are sent by the SORA application via `src/lib/email/auth-notifications.js`.)*

---

## 9. Test Delivery & Spam-Folder Placement

1. Create a test user in **Staging** via `/my-account/register` with a real Gmail, Outlook, and Apple Mail inbox.
2. Check **Resend → Logs** to verify:
   - Status is **Delivered** (not merely HTTP 200 from the app).
   - `From` header is `SORA Fertility <no-reply@auth.sorafertility.com>`.
   - Click tracking is **disabled** (links point directly to Supabase/SORA URLs).
3. Inspect the received email's **Show Original / Authentication-Results** headers in Gmail to verify `SPF: PASS`, `DKIM: PASS`, and `DMARC: PASS`.
4. Click **Confirm My Email**, verify landing on `/my-account/confirm` → `/my-journey` (or `/my-journey/library`), and test **Forgot Password** (`/forgot-password`) → **Reset Password** (`/reset-password`).

---

## 10. Safe Cutover from Testing to Production

1. Verify `auth.sorafertility.com` DNS (SPF, DKIM, DMARC) is **Verified** in Resend.
2. Install all 6 Supabase Auth templates and Custom SMTP settings on the **Production** Supabase project.
3. Confirm **Enable email confirmations** is **ON** in Production Supabase Auth settings.
4. Confirm `NEXT_PUBLIC_SITE_URL=https://www.sorafertility.com` and `RESEND_AUTH_FROM_EMAIL="SORA Fertility <no-reply@auth.sorafertility.com>"` are set in production environment variables.
5. Run one live end-to-end smoke test: purchase a ₹1 test guide → create account on `/order/success` → confirm email → verify guide appears in `/my-journey/library` → test password reset.
