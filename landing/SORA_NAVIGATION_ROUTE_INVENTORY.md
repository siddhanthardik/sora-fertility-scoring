# SORA Fertility — Complete Navigation Route Inventory

**Branch:** `restructure/sora-consumer-platform`  
**Application:** `landing/src/app/`  
**Total Discovered Pages:** **53**  
**Date:** 2026-12-05  

---

## A. Public Website Pages (12)

| URL | Title / Heading | Purpose | Access | In Main Nav | Linked Elsewhere | Status |
|---|---|---|---|---|---|---|
| `/` | SORA Fertility | Consumer homepage & hub | Public | Logo | Footer | Implemented |
| `/about` | About SORA / Empathy-First Clarity | Company mission & values | Public | No | Footer | Implemented |
| `/blog` | SORA Learning Hub | Educational articles index | Public | Yes (`Learn`) | Homepage, Footer | Implemented |
| `/blog/[slug]` | Dynamic Article Title | Individual educational article | Public | No (dynamic) | `/blog`, Homepage | Implemented |
| `/book-appointment` | Priority Consultation | Appointment inquiry form | Public | No | Sample report / tools | Implemented |
| `/contact` | Let's talk about the future of your clinic | Contact form (B2B/support) | Public | No | Footer | Implemented |
| `/cookie-policy` | Cookie Policy | Legal cookie disclosure | Public | No | Footer | Implemented |
| `/privacy-policy` | Privacy Policy | Legal privacy policy | Public | No | Footer, Register | Implemented |
| `/terms-of-service` | Terms of Service | Legal terms | Public | No | Footer, Register | Implemented |
| `/ivf-clinics` | IVF Clinics SaaS Page | B2B clinic platform sales page | Public | No | Footer / B2B | Implemented |
| `/crm` | SORA CRM Page | Legacy/B2B CRM overview | Public | No | B2B | Implemented |
| `/widget` | Clinic Assessment Widget | Embeddable clinic iframe widget | Public | No | `/clinic/widget` | Implemented |

---

## B. Fertility Tools, Assessments & Reports (10)

| URL | Title / Heading | Purpose | Access | In Main Nav | Linked Elsewhere | Status |
|---|---|---|---|---|---|---|
| `/tools` | Free Fertility Tools | Tools directory hub | Public | Yes (`Free Tools`) | Homepage, Footer | Implemented |
| `/fertility-assessment` | Fertility Assessment | Multi-step awareness check | Public | Yes (`Fertility Journey` -> `Fertility Assessment`) | Homepage, `/tools`, Footer | Implemented |
| `/sample-report` | Sample Fertility Report | Interactive sample report | Public | Yes (`Fertility Journey` -> `Sample Fertility Report`) | Footer | Implemented |
| `/pcos-assessment` | PCOS Risk Assessment | PCOS awareness questionnaire | Public | Yes (`PCOS` -> `PCOS Assessment`) | Homepage, `/tools`, Footer | Implemented |
| `/pcos-assessment/sample` | Sample PCOS Report | Sample PCOS report preview | Public | Yes (`PCOS` -> `Sample PCOS Report`) | `/pcos-assessment` | Implemented |
| `/tools/egg-freezing-planner` | Egg Freezing Planner | Preservation planner + PDF | Public | Yes (`Fertility Planning` + dropdown) | `/tools`, Homepage, Footer | Implemented |
| `/tools/period-calculator` | Period Calculator | Cycle window predictor | Public | Yes (`Fertility Planning` dropdown) | `/tools`, Homepage | Implemented |
| `/tools/ovulation-calculator` | Ovulation Calculator | Fertile window estimator | Public | Yes (`Fertility Planning` dropdown) | `/tools`, Homepage | Implemented |
| `/tools/due-date-calculator` | SORA Pregnancy Due Date Calculator | Natural/IUI/IVF due date | Public | Yes (`Fertility Planning` dropdown) | `/tools`, Homepage | Implemented |
| `/tools/bmi-calculator` | BMI Fertility Calculator | BMI & hormonal context | Public | Yes (`Fertility Planning` dropdown) | `/tools`, Homepage | Implemented |

---

## C. Consumer Authentication Pages (5)

| URL | Title / Heading | Purpose | Access | In Main Nav | Linked Elsewhere | Status |
|---|---|---|---|---|---|---|
| `/my-account/login` | Sign in to My Journey | Consumer sign-in | Public (noindex) | Via `/my-journey` redirect | Register, Forgot PW | Implemented |
| `/my-account/register` | Create Your SORA Account | Consumer signup + consent | Public (noindex) | No | Login, `/membership` | Implemented |
| `/my-account/forgot-password` | Reset Your Password | Recovery email request | Public (noindex) | No | Login | Implemented |
| `/my-account/reset-password` | Choose a New Password | Recovery password update | Public (noindex) | No | Email link | Implemented |
| `/my-account/confirm` | Confirming Your Account | Email confirmation callback | Public (noindex) | No | Email link | Implemented |

---

## D. Authenticated My Journey Workspace (9)

| URL | Title / Heading | Purpose | Access | In Main Nav | Linked Elsewhere | Status |
|---|---|---|---|---|---|---|
| `/my-journey` | Welcome back, ... | Personal journey overview | Consumer Auth | Yes (`My Journey` CTA + `Fertility Journey` dropdown) | Footer, `JourneyShell` | Implemented |
| `/my-journey/cycle` | Cycle Records | Period logs & calendar | Consumer Auth | No | `JourneyShell` | Implemented |
| `/my-journey/journal` | Daily Health Journal | Symptoms, mood, energy logs | Consumer Auth | No | `JourneyShell` | Implemented |
| `/my-journey/medications` | Medication Records | Personal medication log | Consumer Auth | No | `JourneyShell` | Implemented |
| `/my-journey/reports` | Private Document Vault | Private lab/scan storage | Consumer Auth | No | `JourneyShell` | Implemented |
| `/my-journey/appointments` | Appointment Records | Visit & provider notes | Consumer Auth | No | `JourneyShell` | Implemented |
| `/my-journey/timeline` | Personal Journey Timeline | Chronological history | Consumer Auth | No | `JourneyShell` | Implemented |
| `/my-journey/membership` | Membership & Member Insights | Plan status, insights & guides | Consumer Auth | No | `JourneyShell`, `/membership` | Implemented |
| `/my-journey/settings` | Account & Privacy Settings | Profile, export & deletion | Consumer Auth | No | `JourneyShell` | Implemented |

---

## E. Membership & Consumer Commerce (7)

| URL | Title / Heading | Purpose | Access | In Main Nav | Linked Elsewhere | Status |
|---|---|---|---|---|---|---|
| `/membership` | SORA Membership | Membership tiers overview | Public | Yes (`Membership`) | Footer, Homepage | Implemented |
| `/membership/plans` | Compare SORA Membership Tiers | Detailed plan & access matrix | Public | No | `/membership`, `/my-journey/membership` | Implemented |
| `/products` | Digital Guides | Digital guides catalog | Public | Yes (`Digital Guides`) | Footer | Implemented (`0` published products -> `In Preparation` state) |
| `/products/[slug]` | Dynamic Product Detail | Individual guide detail | Public | No (dynamic) | `/products` | Implemented |
| `/checkout` | Checkout | Order checkout | Public/Auth | No | `/products/[slug]` | Implemented |
| `/order/success` | Order Confirmation | Fulfillment & download | Order token | No | Checkout | Implemented |
| `/order/failed` | Order Failed | Payment failure state | Public | No | Checkout | Implemented |

---

## F. Administration & B2B Clinic Portal (10)

| URL | Title / Heading | Purpose | Access | In Main Nav | Linked Elsewhere | Status |
|---|---|---|---|---|---|---|
| `/superadmin` | Network / Leads Dashboard | Platform superadmin console | Superadmin Auth | No | Direct URL | Implemented |
| `/superadmin/memberships` | Superadmin: Consumer Memberships | Plan & grant management | Superadmin Auth | No | `/superadmin` | Implemented |
| `/clinic` | Clinic Dashboard | B2B clinic portal | Clinic Auth | No | `/clinic/login` | Implemented |
| `/clinic/billing` | Upgrade Your Plan | B2B clinic billing | Clinic Auth | No | Clinic nav | Implemented |
| `/clinic/settings` | Clinic Settings | B2B clinic settings | Clinic Auth | No | Clinic nav | Implemented |
| `/clinic/widget` | Widget Embed Center | B2B widget embed | Clinic Auth | No | Clinic nav | Implemented |
| `/clinic/login`, `register`, `forgot-password`, `reset-password` | Clinic Auth Pages | B2B clinic authentication | Public | No | `/ivf-clinics` | Implemented |
