-- ============================================================================
-- Phase 10: SORA Care Booking & Clinician Network — Database & Security Foundation
-- Target: Review and execute on STAGING first. DO NOT execute automatically.
-- Additive migration only. Preserves all existing tables, triggers, and APIs:
--   - public.consumer_appointments (manual appointments)
--   - public.clinic_registry (B2B assessment widget licensing)
--   - public.membership_plans, public.user_memberships, public.membership_events
--   - public.consumer_orders, public.consumer_payments, public.consumer_entitlements
--   - public.consumer_profiles, public.health_documents, public.consumer_assessment_results
-- ============================================================================

-- 0. Pre-flight verification of prerequisite tables (safe fail-fast if migrations run out of order)
DO $$
BEGIN
  IF to_regclass('public.clinic_registry') IS NULL THEN
    RAISE EXCEPTION 'Prerequisite missing: public.clinic_registry must exist before running phase10_care_booking_network.sql';
  END IF;
  IF to_regclass('public.consumer_profiles') IS NULL OR to_regclass('public.health_documents') IS NULL OR to_regclass('public.consumer_appointments') IS NULL THEN
    RAISE EXCEPTION 'Prerequisite missing: phase3_consumer_journey.sql must be applied before running phase10_care_booking_network.sql';
  END IF;
  IF to_regclass('public.membership_plans') IS NULL OR to_regclass('public.user_memberships') IS NULL THEN
    RAISE EXCEPTION 'Prerequisite missing: phase4_memberships.sql must be applied before running phase10_care_booking_network.sql';
  END IF;
  IF to_regclass('public.consumer_assessment_results') IS NULL THEN
    RAISE EXCEPTION 'Prerequisite missing: phase9_consumer_assessment_history.sql must be applied before running phase10_care_booking_network.sql';
  END IF;
END $$;

-- 1. Extensions required for UUID + SMALLINT + range GiST exclusion constraints
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'btree_gist') THEN
    IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'extensions') THEN
      CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;
    ELSE
      CREATE EXTENSION IF NOT EXISTS btree_gist;
    END IF;
  END IF;
END $$;

-- Shared updated_at trigger helper for Phase 10 tables
CREATE OR REPLACE FUNCTION public.set_care_network_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_care_network_updated_at() FROM PUBLIC, anon, authenticated;

-- Strict IANA timezone validator (rejects raw numeric/POSIX offset strings and unknown zones)
CREATE OR REPLACE FUNCTION public.assert_valid_iana_timezone(p_tz TEXT)
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_clean TEXT;
BEGIN
  v_clean := btrim(COALESCE(p_tz, ''));
  IF v_clean = '' OR v_clean ~ '^[+-]' OR v_clean ~* '^(UTC|GMT)[+-]' OR v_clean ~* '^POSIX/' THEN
    RAISE EXCEPTION 'invalid_iana_timezone: %', COALESCE(p_tz, '<null>');
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_timezone_names AS tzn
    WHERE tzn.name = v_clean
  ) THEN
    RAISE EXCEPTION 'unknown_iana_timezone: %', v_clean;
  END IF;

  RETURN v_clean;
END;
$$;

REVOKE ALL ON FUNCTION public.assert_valid_iana_timezone(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assert_valid_iana_timezone(TEXT) TO service_role;

-- ============================================================================
-- SECTION A: DIRECTORY & CATALOGUE TABLES
-- ============================================================================

-- A1. Professional Categories (separates medical clinicians from allied/wellness practitioners)
CREATE TABLE IF NOT EXISTS public.professional_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name TEXT NOT NULL CHECK (char_length(btrim(name)) >= 2),
  description TEXT NOT NULL DEFAULT '',
  is_medical BOOLEAN NOT NULL DEFAULT false,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS professional_categories_active_order_idx
  ON public.professional_categories (is_active, display_order ASC);

-- A2. Care Clinics (public-safe consultation locations; optionally linked to clinic_registry.clinic_id TEXT)
CREATE TABLE IF NOT EXISTS public.care_clinics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name TEXT NOT NULL CHECK (char_length(btrim(name)) >= 2),
  legacy_clinic_id TEXT NULL
    REFERENCES public.clinic_registry(clinic_id)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  city TEXT NOT NULL CHECK (char_length(btrim(city)) >= 2),
  state TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT 'IN' CHECK (char_length(country) = 2),
  postal_code TEXT NULL,
  address_line TEXT NOT NULL CHECK (char_length(btrim(address_line)) >= 3),
  map_url TEXT NULL CHECK (map_url IS NULL OR map_url ~ '^https://'),
  checkin_instructions TEXT NOT NULL DEFAULT '',
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata' CHECK (char_length(btrim(timezone)) >= 3),
  verification_status TEXT NOT NULL DEFAULT 'pending_verification' CHECK (
    verification_status IN ('draft', 'pending_verification', 'verified', 'suspended', 'archived')
  ),
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT care_clinics_publish_requires_verified_check CHECK (
    is_published = false OR verification_status = 'verified'
  )
);

CREATE INDEX IF NOT EXISTS care_clinics_published_city_idx
  ON public.care_clinics (is_published, verification_status, city);

CREATE INDEX IF NOT EXISTS care_clinics_legacy_clinic_idx
  ON public.care_clinics (legacy_clinic_id)
  WHERE legacy_clinic_id IS NOT NULL;

-- A3. Clinician Profiles (STRICTLY approved public directory columns ONLY — zero private PII/credentials/notes)
CREATE TABLE IF NOT EXISTS public.clinician_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  display_name TEXT NOT NULL CHECK (char_length(btrim(display_name)) >= 2),
  designation TEXT NOT NULL CHECK (char_length(btrim(designation)) >= 2),
  qualifications TEXT NOT NULL DEFAULT '',
  registration_council TEXT NULL,
  years_experience INTEGER NOT NULL DEFAULT 0 CHECK (years_experience >= 0 AND years_experience <= 70),
  primary_category_id UUID NOT NULL
    REFERENCES public.professional_categories(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  specialisations JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(specialisations) = 'array'),
  expertise_areas JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(expertise_areas) = 'array'),
  languages JSONB NOT NULL DEFAULT '["English"]'::jsonb CHECK (jsonb_typeof(languages) = 'array'),
  bio TEXT NOT NULL DEFAULT '',
  photo_url TEXT NULL CHECK (photo_url IS NULL OR photo_url ~ '^https?://|^/'),
  city TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT '',
  supports_online BOOLEAN NOT NULL DEFAULT true,
  supports_in_person BOOLEAN NOT NULL DEFAULT false,
  default_duration_minutes INTEGER NOT NULL DEFAULT 30 CHECK (
    default_duration_minutes >= 10 AND default_duration_minutes <= 180
  ),
  standard_fee_paise INTEGER NOT NULL CHECK (standard_fee_paise >= 0),
  member_fee_paise INTEGER NOT NULL CHECK (
    member_fee_paise >= 0 AND member_fee_paise <= standard_fee_paise
  ),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency ~ '^[A-Z]{3}$'),
  scheduling_timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata' CHECK (
    char_length(btrim(scheduling_timezone)) >= 3
  ),
  verification_status TEXT NOT NULL DEFAULT 'draft' CHECK (
    verification_status IN ('draft', 'pending_verification', 'verified', 'suspended', 'archived')
  ),
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT clinician_profiles_mode_supported_check CHECK (
    supports_online = true OR supports_in_person = true
  ),
  CONSTRAINT clinician_profiles_publish_requires_verified_check CHECK (
    is_published = false OR verification_status = 'verified'
  )
);

CREATE INDEX IF NOT EXISTS clinician_profiles_directory_idx
  ON public.clinician_profiles (is_published, verification_status, primary_category_id);

CREATE INDEX IF NOT EXISTS clinician_profiles_city_idx
  ON public.clinician_profiles (city)
  WHERE is_published = true AND verification_status = 'verified';

-- A4. Clinician Accounts (STRICTLY PRIVATE; linked to Supabase Auth auth.users — NO password storage)
CREATE TABLE IF NOT EXISTS public.clinician_accounts (
  clinician_id UUID PRIMARY KEY
    REFERENCES public.clinician_profiles(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  auth_user_id UUID UNIQUE NULL
    REFERENCES auth.users(id)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  private_email TEXT UNIQUE NOT NULL CHECK (
    char_length(btrim(private_email)) >= 5 AND position('@' IN private_email) > 1
  ),
  private_phone TEXT NULL,
  account_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    account_status IN ('pending', 'active', 'suspended', 'revoked')
  ),
  onboarding_notes TEXT NULL,
  profile_update_request JSONB NULL CHECK (
    profile_update_request IS NULL OR jsonb_typeof(profile_update_request) = 'object'
  ),
  invited_at TIMESTAMPTZ NULL,
  activated_at TIMESTAMPTZ NULL,
  last_login_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS clinician_accounts_private_email_lower_uidx
  ON public.clinician_accounts (LOWER(btrim(private_email)));

CREATE INDEX IF NOT EXISTS clinician_accounts_auth_user_status_idx
  ON public.clinician_accounts (auth_user_id, account_status)
  WHERE auth_user_id IS NOT NULL;

-- A5. Clinician Verification Documents (STRICTLY PRIVATE credential/KYC storage metadata)
CREATE TABLE IF NOT EXISTS public.clinician_verification_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinician_id UUID NOT NULL
    REFERENCES public.clinician_profiles(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  storage_bucket TEXT NOT NULL DEFAULT 'clinician-verification-docs',
  storage_object_path TEXT UNIQUE NOT NULL,
  document_type TEXT NOT NULL CHECK (
    document_type IN (
      'medical_registration',
      'degree_certificate',
      'government_id',
      'clinic_affiliation',
      'indemnity_insurance',
      'other'
    )
  ),
  registration_number TEXT NULL,
  issuing_authority TEXT NULL,
  valid_until DATE NULL,
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    review_status IN ('pending', 'approved', 'rejected', 'expired')
  ),
  review_notes TEXT NULL,
  reviewed_by TEXT NULL,
  reviewed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS clinician_verification_docs_clinician_status_idx
  ON public.clinician_verification_documents (clinician_id, review_status);

-- A6. Clinician-to-Clinic Associations
CREATE TABLE IF NOT EXISTS public.clinician_clinic_associations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinician_id UUID NOT NULL
    REFERENCES public.clinician_profiles(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  care_clinic_id UUID NOT NULL
    REFERENCES public.care_clinics(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  role_label TEXT NOT NULL DEFAULT 'Consultant',
  is_primary BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT clinician_clinic_associations_unique UNIQUE (clinician_id, care_clinic_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS clinician_clinic_one_primary_uidx
  ON public.clinician_clinic_associations (clinician_id)
  WHERE is_primary = true AND is_active = true;

CREATE INDEX IF NOT EXISTS clinician_clinic_associations_clinic_idx
  ON public.clinician_clinic_associations (care_clinic_id, is_active);

-- A7. Consultation Services Catalogue (consistent snake_case cancellation_window_hours, integer paise)
CREATE TABLE IF NOT EXISTS public.consultation_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name TEXT NOT NULL CHECK (char_length(btrim(name)) >= 2),
  description TEXT NOT NULL DEFAULT '',
  category_id UUID NOT NULL
    REFERENCES public.professional_categories(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  is_medical_consultation BOOLEAN NOT NULL DEFAULT false,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes >= 10 AND duration_minutes <= 180),
  supports_online BOOLEAN NOT NULL DEFAULT true,
  supports_in_person BOOLEAN NOT NULL DEFAULT false,
  default_standard_fee_paise INTEGER NOT NULL CHECK (default_standard_fee_paise >= 0),
  default_member_fee_paise INTEGER NOT NULL CHECK (
    default_member_fee_paise >= 0 AND default_member_fee_paise <= default_standard_fee_paise
  ),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency ~ '^[A-Z]{3}$'),
  credit_eligible BOOLEAN NOT NULL DEFAULT false,
  cancellation_window_hours INTEGER NOT NULL DEFAULT 24 CHECK (
    cancellation_window_hours >= 0 AND cancellation_window_hours <= 720
  ),
  min_notice_hours INTEGER NOT NULL DEFAULT 2 CHECK (
    min_notice_hours >= 0 AND min_notice_hours <= 720
  ),
  buffer_minutes INTEGER NOT NULL DEFAULT 0 CHECK (
    buffer_minutes >= 0 AND buffer_minutes <= 120
  ),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT consultation_services_mode_check CHECK (
    supports_online = true OR supports_in_person = true
  )
);

CREATE INDEX IF NOT EXISTS consultation_services_status_category_idx
  ON public.consultation_services (status, category_id, display_order ASC);

-- A8. Clinician Service Assignments (per-clinician service pricing, mode, duration, credit eligibility)
CREATE TABLE IF NOT EXISTS public.clinician_service_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinician_id UUID NOT NULL
    REFERENCES public.clinician_profiles(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  service_id UUID NOT NULL
    REFERENCES public.consultation_services(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  standard_fee_paise INTEGER NOT NULL CHECK (standard_fee_paise >= 0),
  member_fee_paise INTEGER NOT NULL CHECK (
    member_fee_paise >= 0 AND member_fee_paise <= standard_fee_paise
  ),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency ~ '^[A-Z]{3}$'),
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes >= 10 AND duration_minutes <= 180),
  buffer_minutes INTEGER NOT NULL DEFAULT 0 CHECK (buffer_minutes >= 0 AND buffer_minutes <= 120),
  supports_online BOOLEAN NOT NULL DEFAULT true,
  supports_in_person BOOLEAN NOT NULL DEFAULT false,
  credit_eligible BOOLEAN NOT NULL DEFAULT false,
  cancellation_window_hours INTEGER NULL CHECK (
    cancellation_window_hours IS NULL
    OR (cancellation_window_hours >= 0 AND cancellation_window_hours <= 720)
  ),
  min_notice_hours INTEGER NULL CHECK (
    min_notice_hours IS NULL
    OR (min_notice_hours >= 0 AND min_notice_hours <= 720)
  ),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT clinician_service_assignments_unique UNIQUE (clinician_id, service_id),
  CONSTRAINT clinician_service_assignments_mode_check CHECK (
    supports_online = true OR supports_in_person = true
  )
);

CREATE INDEX IF NOT EXISTS clinician_service_assignments_service_active_idx
  ON public.clinician_service_assignments (service_id, is_active);

-- ============================================================================
-- SECTION B: AVAILABILITY, CONCURRENCY-SAFE BOOKING & CONSENT TABLES
-- ============================================================================

-- B1. Clinician Weekly Availability Rules (evaluated in clinician_profiles.scheduling_timezone)
-- GiST exclusion constraint prevents duplicate or overlapping active schedules on the same weekday.
CREATE TABLE IF NOT EXISTS public.clinician_availability_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinician_id UUID NOT NULL
    REFERENCES public.clinician_profiles(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  care_clinic_id UUID NULL
    REFERENCES public.care_clinics(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  consultation_mode TEXT NOT NULL CHECK (consultation_mode IN ('online', 'in_person', 'both')),
  day_of_week SMALLINT NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
  start_time TIME(0) NOT NULL,
  end_time TIME(0) NOT NULL,
  start_second_of_day INTEGER GENERATED ALWAYS AS (
    (EXTRACT(HOUR FROM start_time)::integer * 3600)
    + (EXTRACT(MINUTE FROM start_time)::integer * 60)
    + EXTRACT(SECOND FROM start_time)::integer
  ) STORED,
  end_second_of_day INTEGER GENERATED ALWAYS AS (
    (EXTRACT(HOUR FROM end_time)::integer * 3600)
    + (EXTRACT(MINUTE FROM end_time)::integer * 60)
    + EXTRACT(SECOND FROM end_time)::integer
  ) STORED,
  slot_duration_minutes INTEGER NOT NULL DEFAULT 30 CHECK (
    slot_duration_minutes >= 10 AND slot_duration_minutes <= 180
  ),
  buffer_minutes INTEGER NOT NULL DEFAULT 0 CHECK (buffer_minutes >= 0 AND buffer_minutes <= 120),
  break_ranges JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(break_ranges) = 'array'),
  advance_booking_days INTEGER NOT NULL DEFAULT 30 CHECK (
    advance_booking_days >= 1 AND advance_booking_days <= 365
  ),
  min_notice_hours INTEGER NOT NULL DEFAULT 2 CHECK (
    min_notice_hours >= 0 AND min_notice_hours <= 720
  ),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT clinician_availability_rules_time_check CHECK (end_time > start_time),
  CONSTRAINT clinician_availability_rules_in_person_clinic_check CHECK (
    consultation_mode = 'online' OR care_clinic_id IS NOT NULL
  ),
  CONSTRAINT clinician_availability_rules_no_overlap_excl
    EXCLUDE USING gist (
      clinician_id WITH =,
      day_of_week WITH =,
      int4range(start_second_of_day, end_second_of_day, '[)') WITH &&
    )
    WHERE (is_active = true)
);

CREATE INDEX IF NOT EXISTS clinician_availability_rules_lookup_idx
  ON public.clinician_availability_rules (clinician_id, is_active, day_of_week);

-- B2. Clinician Blocked Slots / Leave / Holidays (UTC instants; private notes isolated from anon/consumers)
CREATE TABLE IF NOT EXISTS public.clinician_blocked_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinician_id UUID NOT NULL
    REFERENCES public.clinician_profiles(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  reason_type TEXT NOT NULL DEFAULT 'blocked' CHECK (
    reason_type IN ('holiday', 'leave', 'blocked')
  ),
  notes TEXT NULL,
  created_by_actor_type TEXT NOT NULL DEFAULT 'clinician' CHECK (
    created_by_actor_type IN ('clinician', 'superadmin', 'system')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT clinician_blocked_slots_range_check CHECK (ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS clinician_blocked_slots_clinician_range_gist_idx
  ON public.clinician_blocked_slots
  USING gist (clinician_id, tstzrange(starts_at, ends_at, '[)'));

-- B3. Consultation Bookings (PostgreSQL GiST exclusion constraint prevents overlapping active slots)
CREATE TABLE IF NOT EXISTS public.consultation_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_ref TEXT UNIQUE NOT NULL CHECK (char_length(btrim(booking_ref)) >= 6),
  idempotency_key TEXT UNIQUE NOT NULL CHECK (char_length(btrim(idempotency_key)) >= 8),
  user_id UUID NOT NULL
    REFERENCES auth.users(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  clinician_id UUID NOT NULL
    REFERENCES public.clinician_profiles(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  service_id UUID NOT NULL
    REFERENCES public.consultation_services(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  assignment_id UUID NULL
    REFERENCES public.clinician_service_assignments(id)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  care_clinic_id UUID NULL
    REFERENCES public.care_clinics(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  consultation_mode TEXT NOT NULL CHECK (consultation_mode IN ('online', 'in_person')),
  slot_start_at TIMESTAMPTZ NOT NULL,
  slot_end_at TIMESTAMPTZ NOT NULL,
  booked_buffer_minutes INTEGER NOT NULL DEFAULT 0 CHECK (
    booked_buffer_minutes >= 0 AND booked_buffer_minutes <= 120
  ),
  clinician_timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  consumer_timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  status TEXT NOT NULL DEFAULT 'reserved' CHECK (
    status IN ('reserved', 'pending_payment', 'confirmed', 'expired', 'cancelled', 'completed')
  ),
  reservation_expires_at TIMESTAMPTZ NULL,
  confirmed_at TIMESTAMPTZ NULL,
  completed_at TIMESTAMPTZ NULL,
  pricing_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(pricing_snapshot) = 'object'),
  standard_fee_paise INTEGER NOT NULL CHECK (standard_fee_paise >= 0),
  member_fee_paise INTEGER NOT NULL CHECK (
    member_fee_paise >= 0 AND member_fee_paise <= standard_fee_paise
  ),
  applied_base_fee_paise INTEGER NOT NULL CHECK (applied_base_fee_paise >= 0),
  discount_paise INTEGER NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
  credit_applied BOOLEAN NOT NULL DEFAULT false,
  credit_applied_id UUID NULL,
  tax_paise INTEGER NOT NULL DEFAULT 0 CHECK (tax_paise >= 0),
  payable_paise INTEGER NOT NULL CHECK (payable_paise >= 0),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency ~ '^[A-Z]{3}$'),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    payment_status IN ('not_required', 'pending', 'paid', 'failed', 'refunded', 'partially_refunded')
  ),
  patient_reason TEXT NULL,
  patient_questions TEXT NULL,
  consent_shared_records BOOLEAN NOT NULL DEFAULT false,
  shared_document_ids UUID[] NOT NULL DEFAULT '{}'::uuid[],
  shared_assessment_ids UUID[] NOT NULL DEFAULT '{}'::uuid[],
  video_provider TEXT NULL,
  video_join_url_private TEXT NULL,
  checkin_status TEXT NOT NULL DEFAULT 'not_arrived' CHECK (
    checkin_status IN ('not_arrived', 'checked_in', 'no_show', 'completed')
  ),
  cancelled_at TIMESTAMPTZ NULL,
  cancelled_by_actor_type TEXT NULL CHECK (
    cancelled_by_actor_type IS NULL
    OR cancelled_by_actor_type IN ('consumer', 'clinician', 'superadmin', 'system')
  ),
  cancellation_reason TEXT NULL,
  rescheduled_from_booking_id UUID NULL
    REFERENCES public.consultation_bookings(id)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT consultation_bookings_slot_order_check CHECK (slot_end_at > slot_start_at),
  CONSTRAINT consultation_bookings_in_person_clinic_check CHECK (
    consultation_mode = 'online' OR care_clinic_id IS NOT NULL
  ),
  CONSTRAINT consultation_bookings_reservation_expiry_required_check CHECK (
    status NOT IN ('reserved', 'pending_payment') OR reservation_expires_at IS NOT NULL
  ),
  CONSTRAINT consultation_bookings_payable_math_check CHECK (
    payable_paise = GREATEST(0, applied_base_fee_paise - discount_paise) + tax_paise
  ),
  CONSTRAINT consultation_bookings_credit_consistency_check CHECK (
    (credit_applied = false AND credit_applied_id IS NULL)
    OR (credit_applied = true AND credit_applied_id IS NOT NULL AND payable_paise = 0 AND payment_status = 'not_required')
  ),
  CONSTRAINT consultation_bookings_confirmed_payment_guard_check CHECK (
    status NOT IN ('confirmed', 'completed')
    OR (payable_paise = 0 AND payment_status = 'not_required')
    OR (payable_paise > 0 AND payment_status IN ('paid', 'partially_refunded', 'refunded'))
  ),
  CONSTRAINT consultation_bookings_video_url_requires_confirmed_check CHECK (
    video_join_url_private IS NULL OR status IN ('confirmed', 'completed', 'cancelled')
  ),
  CONSTRAINT consultation_bookings_shared_records_require_consent_check CHECK (
    consent_shared_records = true
    OR (cardinality(shared_document_ids) = 0 AND cardinality(shared_assessment_ids) = 0)
  ),
  -- PostgreSQL concurrency authority: half-open [) interval exclusion constraint on active slots
  CONSTRAINT consultation_bookings_no_overlap_excl
    EXCLUDE USING gist (
      clinician_id WITH =,
      tstzrange(slot_start_at, slot_end_at, '[)') WITH &&
    )
    WHERE (status IN ('reserved', 'pending_payment', 'confirmed'))
);

CREATE UNIQUE INDEX IF NOT EXISTS consultation_bookings_active_clinician_start_uidx
  ON public.consultation_bookings (clinician_id, slot_start_at)
  WHERE status IN ('reserved', 'pending_payment', 'confirmed');

CREATE INDEX IF NOT EXISTS consultation_bookings_user_slot_idx
  ON public.consultation_bookings (user_id, slot_start_at DESC);

CREATE INDEX IF NOT EXISTS consultation_bookings_clinician_slot_idx
  ON public.consultation_bookings (clinician_id, slot_start_at ASC);

CREATE INDEX IF NOT EXISTS consultation_bookings_expiring_reservations_idx
  ON public.consultation_bookings (reservation_expires_at ASC)
  WHERE status IN ('reserved', 'pending_payment');

-- B4. Booking Status Transition History (immutable audit log of every state change)
CREATE TABLE IF NOT EXISTS public.booking_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL
    REFERENCES public.consultation_bookings(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  from_status TEXT NULL CHECK (
    from_status IS NULL
    OR from_status IN ('reserved', 'pending_payment', 'confirmed', 'expired', 'cancelled', 'completed')
  ),
  to_status TEXT NOT NULL CHECK (
    to_status IN ('reserved', 'pending_payment', 'confirmed', 'expired', 'cancelled', 'completed')
  ),
  reason TEXT NULL,
  actor_type TEXT NOT NULL CHECK (
    actor_type IN ('consumer', 'clinician', 'superadmin', 'webhook', 'system')
  ),
  actor_id TEXT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS booking_status_history_booking_created_idx
  ON public.booking_status_history (booking_id, created_at ASC);

-- B5. Booking Clinical Notes (STRICTLY SEPARATED from consumer-readable booking rows)
CREATE TABLE IF NOT EXISTS public.booking_clinical_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL
    REFERENCES public.consultation_bookings(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  clinician_id UUID NOT NULL
    REFERENCES public.clinician_profiles(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  note_visibility TEXT NOT NULL DEFAULT 'clinician_private' CHECK (
    note_visibility IN ('clinician_private')
  ),
  clinical_observations TEXT NOT NULL DEFAULT '',
  follow_up_plan TEXT NOT NULL DEFAULT '',
  is_finalised BOOLEAN NOT NULL DEFAULT false,
  finalised_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT booking_clinical_notes_unique_per_booking UNIQUE (booking_id, clinician_id)
);

CREATE INDEX IF NOT EXISTS booking_clinical_notes_clinician_idx
  ON public.booking_clinical_notes (clinician_id, updated_at DESC);

-- B6. Explicit Per-Consultation Shared Health Documents (referential consent join table)
CREATE TABLE IF NOT EXISTS public.booking_shared_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL
    REFERENCES public.consultation_bookings(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  document_id UUID NOT NULL
    REFERENCES public.health_documents(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  shared_by_user_id UUID NOT NULL
    REFERENCES auth.users(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  consented_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT booking_shared_documents_unique UNIQUE (booking_id, document_id)
);

CREATE INDEX IF NOT EXISTS booking_shared_documents_booking_idx
  ON public.booking_shared_documents (booking_id);

-- B7. Explicit Per-Consultation Shared Assessment Results (referential consent join table)
CREATE TABLE IF NOT EXISTS public.booking_shared_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL
    REFERENCES public.consultation_bookings(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  assessment_result_id UUID NOT NULL
    REFERENCES public.consumer_assessment_results(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  shared_by_user_id UUID NOT NULL
    REFERENCES auth.users(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  consented_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT booking_shared_assessments_unique UNIQUE (booking_id, assessment_result_id)
);

CREATE INDEX IF NOT EXISTS booking_shared_assessments_booking_idx
  ON public.booking_shared_assessments (booking_id);

-- ============================================================================
-- SECTION C: SORA+ MEMBERSHIP CREDITS, PAYMENTS, SETTLEMENT & AUDIT TABLES
-- ============================================================================

-- C1. Configurable Membership Consultation Benefit Rules (reuses public.membership_plans)
CREATE TABLE IF NOT EXISTS public.membership_consultation_benefit_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL
    REFERENCES public.membership_plans(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  rule_code TEXT UNIQUE NOT NULL CHECK (rule_code ~ '^[a-z0-9_]+(?:-[a-z0-9_]+)*$'),
  name TEXT NOT NULL CHECK (char_length(btrim(name)) >= 2),
  description TEXT NOT NULL DEFAULT '',
  category_id UUID NULL
    REFERENCES public.professional_categories(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  service_id UUID NULL
    REFERENCES public.consultation_services(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  allowance_count INTEGER NOT NULL DEFAULT 0 CHECK (allowance_count >= 0 AND allowance_count <= 365),
  reset_period TEXT NOT NULL DEFAULT 'membership_term' CHECK (
    reset_period IN ('membership_term', 'monthly', 'quarterly', 'annual')
  ),
  carry_forward BOOLEAN NOT NULL DEFAULT false,
  restore_on_timely_cancel BOOLEAN NOT NULL DEFAULT true,
  restore_on_failed_payment BOOLEAN NOT NULL DEFAULT true,
  member_discount_bps INTEGER NOT NULL DEFAULT 0 CHECK (
    member_discount_bps >= 0 AND member_discount_bps <= 10000
  ),
  max_discount_paise INTEGER NULL CHECK (max_discount_paise IS NULL OR max_discount_paise >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  effective_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  effective_until TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT membership_benefit_rules_dates_check CHECK (
    effective_until IS NULL OR effective_until > effective_from
  )
);

CREATE INDEX IF NOT EXISTS membership_benefit_rules_plan_active_idx
  ON public.membership_consultation_benefit_rules (plan_id, is_active);

-- C2. Auditable Membership Consultation Credit Ledger (consumer read-only; atomic server writes only)
CREATE TABLE IF NOT EXISTS public.membership_consultation_credit_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL
    REFERENCES auth.users(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  membership_id UUID NOT NULL
    REFERENCES public.user_memberships(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  rule_id UUID NOT NULL
    REFERENCES public.membership_consultation_benefit_rules(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  booking_id UUID NULL
    REFERENCES public.consultation_bookings(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  related_ledger_id UUID NULL
    REFERENCES public.membership_consultation_credit_ledger(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  period_key TEXT NOT NULL CHECK (char_length(btrim(period_key)) >= 4),
  entry_type TEXT NOT NULL CHECK (
    entry_type IN ('allocation', 'redemption', 'restoration', 'expiration', 'adjustment')
  ),
  credits_delta INTEGER NOT NULL CHECK (credits_delta <> 0),
  idempotency_key TEXT UNIQUE NOT NULL CHECK (char_length(btrim(idempotency_key)) >= 8),
  expires_at TIMESTAMPTZ NULL,
  notes TEXT NULL,
  actor_type TEXT NOT NULL CHECK (
    actor_type IN ('consumer', 'consumer_booking', 'clinician', 'superadmin', 'webhook', 'system')
  ),
  actor_id TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT credit_ledger_sign_check CHECK (
    (entry_type = 'allocation' AND credits_delta > 0)
    OR (entry_type = 'redemption' AND credits_delta = -1 AND booking_id IS NOT NULL)
    OR (
      entry_type = 'restoration'
      AND credits_delta = 1
      AND booking_id IS NOT NULL
      AND related_ledger_id IS NOT NULL
    )
    OR (entry_type = 'expiration' AND credits_delta < 0)
    OR (entry_type = 'adjustment' AND credits_delta <> 0)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS credit_ledger_one_allocation_per_period_uidx
  ON public.membership_consultation_credit_ledger (membership_id, rule_id, period_key)
  WHERE entry_type = 'allocation';

CREATE UNIQUE INDEX IF NOT EXISTS credit_ledger_one_redemption_per_booking_uidx
  ON public.membership_consultation_credit_ledger (booking_id)
  WHERE entry_type = 'redemption';

CREATE UNIQUE INDEX IF NOT EXISTS credit_ledger_one_restoration_per_redemption_uidx
  ON public.membership_consultation_credit_ledger (related_ledger_id)
  WHERE entry_type = 'restoration';

CREATE UNIQUE INDEX IF NOT EXISTS credit_ledger_one_restoration_per_booking_uidx
  ON public.membership_consultation_credit_ledger (booking_id)
  WHERE entry_type = 'restoration';

CREATE INDEX IF NOT EXISTS credit_ledger_user_membership_rule_idx
  ON public.membership_consultation_credit_ledger (user_id, membership_id, rule_id, created_at DESC);

-- Link consultation_bookings.credit_applied_id -> membership_consultation_credit_ledger(id) idempotently
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'consultation_bookings_credit_applied_id_fkey'
  ) THEN
    ALTER TABLE public.consultation_bookings
      ADD CONSTRAINT consultation_bookings_credit_applied_id_fkey
      FOREIGN KEY (credit_applied_id)
      REFERENCES public.membership_consultation_credit_ledger(id)
      ON DELETE SET NULL
      ON UPDATE CASCADE;
  END IF;
END $$;

-- C3. Consultation Payments (reuses single Razorpay integration; integer paise only)
CREATE TABLE IF NOT EXISTS public.consultation_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL
    REFERENCES public.consultation_bookings(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  user_id UUID NOT NULL
    REFERENCES auth.users(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  provider TEXT NOT NULL DEFAULT 'razorpay' CHECK (provider IN ('razorpay')),
  idempotency_key TEXT UNIQUE NOT NULL CHECK (char_length(btrim(idempotency_key)) >= 8),
  razorpay_order_id TEXT UNIQUE NOT NULL,
  razorpay_payment_id TEXT UNIQUE NULL,
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency ~ '^[A-Z]{3}$'),
  status TEXT NOT NULL DEFAULT 'created' CHECK (
    status IN ('created', 'authorized', 'captured', 'failed', 'refunded', 'partially_refunded')
  ),
  verified_via TEXT NULL CHECK (
    verified_via IS NULL OR verified_via IN ('signature', 'webhook', 'api')
  ),
  captured_at TIMESTAMPTZ NULL,
  failed_at TIMESTAMPTZ NULL,
  failure_reason TEXT NULL,
  raw_summary JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(raw_summary) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT consultation_payments_captured_requires_verification_check CHECK (
    status NOT IN ('captured', 'refunded', 'partially_refunded')
    OR (razorpay_payment_id IS NOT NULL AND verified_via IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS consultation_payments_one_captured_per_booking_uidx
  ON public.consultation_payments (booking_id)
  WHERE status IN ('captured', 'refunded', 'partially_refunded');

CREATE INDEX IF NOT EXISTS consultation_payments_user_created_idx
  ON public.consultation_payments (user_id, created_at DESC);

-- C4. Consultation Refunds (integer paise; idempotent tracking)
CREATE TABLE IF NOT EXISTS public.consultation_refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL
    REFERENCES public.consultation_bookings(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  payment_id UUID NOT NULL
    REFERENCES public.consultation_payments(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  user_id UUID NOT NULL
    REFERENCES auth.users(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  provider TEXT NOT NULL DEFAULT 'razorpay' CHECK (provider IN ('razorpay')),
  idempotency_key TEXT UNIQUE NOT NULL CHECK (char_length(btrim(idempotency_key)) >= 8),
  razorpay_refund_id TEXT UNIQUE NULL,
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency ~ '^[A-Z]{3}$'),
  reason TEXT NOT NULL CHECK (char_length(btrim(reason)) >= 2),
  policy_outcome TEXT NOT NULL DEFAULT 'eligible_window' CHECK (
    policy_outcome IN (
      'eligible_window',
      'clinician_cancelled',
      'admin_override',
      'payment_reversal',
      'duplicate_charge'
    )
  ),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'failed')),
  initiated_by_actor_type TEXT NOT NULL CHECK (
    initiated_by_actor_type IN (
      'consumer_cancel',
      'clinician_cancel',
      'superadmin',
      'webhook',
      'system'
    )
  ),
  initiated_by_actor_id TEXT NULL,
  processed_at TIMESTAMPTZ NULL,
  raw_summary JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(raw_summary) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS consultation_refunds_booking_idx
  ON public.consultation_refunds (booking_id, created_at DESC);

CREATE INDEX IF NOT EXISTS consultation_refunds_user_idx
  ON public.consultation_refunds (user_id, created_at DESC);

-- C5. Clinician Settlement Ledger (STRICTLY operational accounting — no automated payouts)
CREATE TABLE IF NOT EXISTS public.clinician_settlement_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID UNIQUE NOT NULL
    REFERENCES public.consultation_bookings(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  clinician_id UUID NOT NULL
    REFERENCES public.clinician_profiles(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  payment_id UUID NULL
    REFERENCES public.consultation_payments(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  gross_paise INTEGER NOT NULL CHECK (gross_paise >= 0),
  tax_paise INTEGER NOT NULL DEFAULT 0 CHECK (tax_paise >= 0),
  refund_paise INTEGER NOT NULL DEFAULT 0 CHECK (refund_paise >= 0 AND refund_paise <= gross_paise),
  sora_fee_paise INTEGER NOT NULL DEFAULT 0 CHECK (sora_fee_paise >= 0),
  tds_withheld_paise INTEGER NOT NULL DEFAULT 0 CHECK (tds_withheld_paise >= 0),
  net_payable_paise INTEGER NOT NULL CHECK (net_payable_paise >= 0),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency ~ '^[A-Z]{3}$'),
  settlement_mode TEXT NOT NULL DEFAULT 'manual_operational' CHECK (
    settlement_mode IN ('manual_operational')
  ),
  settlement_status TEXT NOT NULL DEFAULT 'operational_pending' CHECK (
    settlement_status IN ('operational_pending', 'on_hold', 'reconciled', 'cancelled')
  ),
  payout_reference TEXT NULL,
  settled_at TIMESTAMPTZ NULL,
  reconciled_by TEXT NULL,
  notes TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT clinician_settlement_net_math_check CHECK (
    net_payable_paise = GREATEST(
      0,
      gross_paise - tax_paise - refund_paise - sora_fee_paise - tds_withheld_paise
    )
  )
);

CREATE INDEX IF NOT EXISTS clinician_settlement_ledger_clinician_status_idx
  ON public.clinician_settlement_ledger (clinician_id, settlement_status, created_at DESC);

-- C6. Consultation Notifications Log (channel-agnostic idempotency for Resend email & future WhatsApp)
CREATE TABLE IF NOT EXISTS public.consultation_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL
    REFERENCES public.consultation_bookings(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  recipient_type TEXT NOT NULL CHECK (
    recipient_type IN ('consumer', 'clinician', 'clinic', 'superadmin')
  ),
  recipient_user_id UUID NULL
    REFERENCES auth.users(id)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('email', 'whatsapp')),
  notification_type TEXT NOT NULL CHECK (
    notification_type IN (
      'booking_confirmed',
      'booking_cancelled',
      'booking_rescheduled',
      'reminder_24h',
      'reminder_1h',
      'refund_processed',
      'clinician_assignment'
    )
  ),
  idempotency_key TEXT UNIQUE NOT NULL CHECK (char_length(btrim(idempotency_key)) >= 8),
  provider_name TEXT NOT NULL DEFAULT 'resend',
  provider_message_id TEXT NULL,
  delivery_status TEXT NOT NULL DEFAULT 'queued' CHECK (
    delivery_status IN ('queued', 'sent', 'failed', 'skipped')
  ),
  sent_at TIMESTAMPTZ NULL,
  error_summary TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS consultation_notifications_booking_idx
  ON public.consultation_notifications (booking_id, created_at DESC);

-- C7. Care Network Audit Log (Superadmin & system compliance audit trail)
CREATE TABLE IF NOT EXISTS public.care_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL CHECK (
    entity_type IN (
      'clinician_profile',
      'clinician_account',
      'verification_document',
      'care_clinic',
      'consultation_service',
      'availability_rule',
      'consultation_booking',
      'benefit_rule',
      'credit_ledger',
      'consultation_payment',
      'consultation_refund',
      'settlement_ledger',
      'shared_record_consent'
    )
  ),
  entity_id UUID NOT NULL,
  action TEXT NOT NULL CHECK (char_length(btrim(action)) >= 2),
  actor_type TEXT NOT NULL CHECK (
    actor_type IN ('consumer', 'clinician', 'superadmin', 'webhook', 'system')
  ),
  actor_id TEXT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(details) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS care_audit_log_entity_created_idx
  ON public.care_audit_log (entity_type, entity_id, created_at DESC);

-- Attach updated_at triggers idempotently
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'professional_categories',
    'care_clinics',
    'clinician_profiles',
    'clinician_accounts',
    'clinician_verification_documents',
    'clinician_clinic_associations',
    'consultation_services',
    'clinician_service_assignments',
    'clinician_availability_rules',
    'clinician_blocked_slots',
    'consultation_bookings',
    'booking_clinical_notes',
    'membership_consultation_benefit_rules',
    'consultation_payments',
    'consultation_refunds',
    'clinician_settlement_ledger',
    'consultation_notifications'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_set_updated_at ON public.%I;', tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_care_network_updated_at();',
      tbl
    );
  END LOOP;
END $$;

-- ============================================================================
-- SECTION D: AVAILABILITY, CONSENT & STATUS TRANSITION ENFORCEMENT TRIGGERS
-- ============================================================================

-- D0. Validate IANA timezones on clinician_profiles and care_clinics, and validate break_ranges on availability rules
CREATE OR REPLACE FUNCTION public.validate_care_timezone_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_TABLE_NAME = 'clinician_profiles' THEN
    NEW.scheduling_timezone := public.assert_valid_iana_timezone(NEW.scheduling_timezone);
  ELSIF TG_TABLE_NAME = 'care_clinics' THEN
    NEW.timezone := public.assert_valid_iana_timezone(NEW.timezone);
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.validate_care_timezone_columns() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_validate_clinician_timezone ON public.clinician_profiles;
CREATE TRIGGER trg_validate_clinician_timezone
  BEFORE INSERT OR UPDATE OF scheduling_timezone ON public.clinician_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_care_timezone_columns();

DROP TRIGGER IF EXISTS trg_validate_care_clinic_timezone ON public.care_clinics;
CREATE TRIGGER trg_validate_care_clinic_timezone
  BEFORE INSERT OR UPDATE OF timezone ON public.care_clinics
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_care_timezone_columns();

CREATE OR REPLACE FUNCTION public.validate_clinician_availability_rule()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_elem JSONB;
  v_b_start TIME;
  v_b_end TIME;
  v_ranges TSRANGE[] := ARRAY[]::TSRANGE[];
  v_cur TSRANGE;
  v_prev TSRANGE;
BEGIN
  IF NEW.break_ranges IS NULL OR jsonb_typeof(NEW.break_ranges) <> 'array' THEN
    RAISE EXCEPTION 'invalid_break_ranges_must_be_array';
  END IF;

  FOR v_elem IN SELECT value FROM jsonb_array_elements(NEW.break_ranges)
  LOOP
    IF jsonb_typeof(v_elem) <> 'object'
       OR (v_elem->>'start') IS NULL
       OR (v_elem->>'end') IS NULL THEN
      RAISE EXCEPTION 'invalid_break_range_entry';
    END IF;

    v_b_start := (v_elem->>'start')::time;
    v_b_end := (v_elem->>'end')::time;

    IF v_b_end <= v_b_start THEN
      RAISE EXCEPTION 'invalid_break_range_order';
    END IF;

    IF v_b_start < NEW.start_time OR v_b_end > NEW.end_time THEN
      RAISE EXCEPTION 'break_range_outside_availability_window';
    END IF;

    v_cur := tsrange(DATE '2000-01-01' + v_b_start, DATE '2000-01-01' + v_b_end, '[)');
    FOREACH v_prev IN ARRAY v_ranges
    LOOP
      IF v_cur && v_prev THEN
        RAISE EXCEPTION 'overlapping_break_ranges_forbidden';
      END IF;
    END LOOP;
    v_ranges := array_append(v_ranges, v_cur);
  END LOOP;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.validate_clinician_availability_rule() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_validate_clinician_availability_rule ON public.clinician_availability_rules;
CREATE TRIGGER trg_validate_clinician_availability_rule
  BEFORE INSERT OR UPDATE ON public.clinician_availability_rules
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_clinician_availability_rule();

-- D1. Prevent illegal booking status transitions at the PostgreSQL trigger boundary
CREATE OR REPLACE FUNCTION public.enforce_consultation_booking_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF OLD.status = NEW.status THEN
    RETURN NEW;
  END IF;

  IF OLD.status IN ('expired', 'cancelled', 'completed') THEN
    RAISE EXCEPTION 'illegal_booking_status_transition: cannot transition from terminal status % to %',
      OLD.status, NEW.status;
  END IF;

  IF OLD.status = 'reserved' AND NEW.status NOT IN ('pending_payment', 'confirmed', 'expired', 'cancelled') THEN
    RAISE EXCEPTION 'illegal_booking_status_transition: reserved -> % is not permitted', NEW.status;
  END IF;

  IF OLD.status = 'pending_payment' AND NEW.status NOT IN ('confirmed', 'expired', 'cancelled') THEN
    RAISE EXCEPTION 'illegal_booking_status_transition: pending_payment -> % is not permitted', NEW.status;
  END IF;

  IF OLD.status = 'confirmed' AND NEW.status NOT IN ('completed', 'cancelled') THEN
    RAISE EXCEPTION 'illegal_booking_status_transition: confirmed -> % is not permitted', NEW.status;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_consultation_booking_transition() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_enforce_consultation_booking_transition ON public.consultation_bookings;
CREATE TRIGGER trg_enforce_consultation_booking_transition
  BEFORE UPDATE OF status ON public.consultation_bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_consultation_booking_transition();

-- D2. Enforce document ownership & explicit consent before sharing a health document on a booking
CREATE OR REPLACE FUNCTION public.validate_booking_shared_document()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_booking_user_id UUID;
  v_consent BOOLEAN;
  v_booking_status TEXT;
  v_doc_user_id UUID;
BEGIN
  SELECT user_id, consent_shared_records, status
    INTO v_booking_user_id, v_consent, v_booking_status
  FROM public.consultation_bookings
  WHERE id = NEW.booking_id;

  IF v_booking_user_id IS NULL THEN
    RAISE EXCEPTION 'booking_not_found';
  END IF;

  IF v_booking_user_id <> NEW.shared_by_user_id THEN
    RAISE EXCEPTION 'shared_record_booking_ownership_mismatch';
  END IF;

  IF v_consent IS NOT TRUE THEN
    RAISE EXCEPTION 'explicit_health_record_consent_required';
  END IF;

  IF v_booking_status IN ('expired', 'cancelled') THEN
    RAISE EXCEPTION 'cannot_share_records_on_inactive_booking';
  END IF;

  SELECT user_id INTO v_doc_user_id
  FROM public.health_documents
  WHERE id = NEW.document_id;

  IF v_doc_user_id IS NULL OR v_doc_user_id <> v_booking_user_id THEN
    RAISE EXCEPTION 'shared_document_ownership_mismatch';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.validate_booking_shared_document() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_validate_booking_shared_document ON public.booking_shared_documents;
CREATE TRIGGER trg_validate_booking_shared_document
  BEFORE INSERT OR UPDATE ON public.booking_shared_documents
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_booking_shared_document();

-- D3. Enforce assessment ownership & explicit consent before sharing an assessment result on a booking
CREATE OR REPLACE FUNCTION public.validate_booking_shared_assessment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_booking_user_id UUID;
  v_consent BOOLEAN;
  v_booking_status TEXT;
  v_assessment_user_id UUID;
BEGIN
  SELECT user_id, consent_shared_records, status
    INTO v_booking_user_id, v_consent, v_booking_status
  FROM public.consultation_bookings
  WHERE id = NEW.booking_id;

  IF v_booking_user_id IS NULL THEN
    RAISE EXCEPTION 'booking_not_found';
  END IF;

  IF v_booking_user_id <> NEW.shared_by_user_id THEN
    RAISE EXCEPTION 'shared_record_booking_ownership_mismatch';
  END IF;

  IF v_consent IS NOT TRUE THEN
    RAISE EXCEPTION 'explicit_health_record_consent_required';
  END IF;

  IF v_booking_status IN ('expired', 'cancelled') THEN
    RAISE EXCEPTION 'cannot_share_records_on_inactive_booking';
  END IF;

  SELECT user_id INTO v_assessment_user_id
  FROM public.consumer_assessment_results
  WHERE id = NEW.assessment_result_id;

  IF v_assessment_user_id IS NULL OR v_assessment_user_id <> v_booking_user_id THEN
    RAISE EXCEPTION 'shared_assessment_ownership_mismatch';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.validate_booking_shared_assessment() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_validate_booking_shared_assessment ON public.booking_shared_assessments;
CREATE TRIGGER trg_validate_booking_shared_assessment
  BEFORE INSERT OR UPDATE ON public.booking_shared_assessments
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_booking_shared_assessment();

-- ============================================================================
-- SECTION E: IDENTITY & TRANSACTIONAL BOOKING / CREDIT / PAYMENT FUNCTIONS
-- ============================================================================

-- E1. Dedicated Clinician Identity Boundary Helper (maps auth.uid() -> active verified clinician_id)
-- Zero parameters: derives caller solely from auth.uid() to prevent horizontal privilege escalation.
CREATE OR REPLACE FUNCTION public.current_verified_clinician_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT ca.clinician_id
  FROM public.clinician_accounts AS ca
  INNER JOIN public.clinician_profiles AS cp
    ON cp.id = ca.clinician_id
  WHERE ca.auth_user_id = auth.uid()
    AND ca.account_status = 'active'
    AND cp.verification_status = 'verified'
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.current_verified_clinician_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_verified_clinician_id() TO authenticated, service_role;

-- E1b. Deterministic Active Membership Resolver (handles multiple user_memberships rows safely)
CREATE OR REPLACE FUNCTION public.resolve_active_user_membership(
  p_user_id UUID,
  p_required_plan_id UUID DEFAULT NULL,
  p_now TIMESTAMPTZ DEFAULT NOW()
)
RETURNS public.user_memberships
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_membership public.user_memberships;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT um.*
    INTO v_membership
  FROM public.user_memberships AS um
  INNER JOIN public.membership_plans AS mp
    ON mp.id = um.plan_id
   AND mp.is_active = true
  WHERE um.user_id = p_user_id
    AND um.status = 'active'
    AND um.revoked_at IS NULL
    AND um.starts_at <= p_now
    AND (um.expires_at IS NULL OR um.expires_at > p_now)
    AND (p_required_plan_id IS NULL OR um.plan_id = p_required_plan_id)
    AND mp.tier_code <> 'free'
  ORDER BY
    CASE WHEN p_required_plan_id IS NOT NULL AND um.plan_id = p_required_plan_id THEN 0 ELSE 1 END ASC,
    CASE WHEN um.expires_at IS NULL THEN 0 ELSE 1 END ASC,
    um.expires_at DESC NULLS FIRST,
    um.starts_at DESC,
    um.created_at DESC,
    um.id ASC
  LIMIT 1
  FOR UPDATE OF um;

  RETURN v_membership;
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_active_user_membership(UUID, UUID, TIMESTAMPTZ)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_active_user_membership(UUID, UUID, TIMESTAMPTZ)
  TO service_role;

-- E2. Atomic SORA+ Consultation Credit Restoration (serialized per user; bounded by original redemption)
CREATE OR REPLACE FUNCTION public.restore_membership_consultation_credit(
  p_booking_id UUID,
  p_restore_reason TEXT,
  p_idempotency_key TEXT,
  p_actor_type TEXT DEFAULT 'system',
  p_actor_id TEXT DEFAULT NULL,
  p_now TIMESTAMPTZ DEFAULT NOW()
)
RETURNS public.membership_consultation_credit_ledger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_existing public.membership_consultation_credit_ledger;
  v_booking public.consultation_bookings;
  v_redemption public.membership_consultation_credit_ledger;
  v_rule public.membership_consultation_benefit_rules;
  v_service public.consultation_services;
  v_assignment public.clinician_service_assignments;
  v_cancel_window_hours INTEGER;
  v_already_restored_sum INTEGER;
  v_restored public.membership_consultation_credit_ledger;
BEGIN
  IF p_booking_id IS NULL OR p_idempotency_key IS NULL OR char_length(btrim(p_idempotency_key)) < 8 THEN
    RAISE EXCEPTION 'invalid_credit_restoration_parameters';
  END IF;

  IF p_restore_reason NOT IN (
    'timely_cancellation',
    'clinician_cancelled',
    'failed_payment',
    'expired_reservation',
    'admin_override'
  ) THEN
    RAISE EXCEPTION 'invalid_credit_restore_reason';
  END IF;

  SELECT * INTO v_booking
  FROM public.consultation_bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF v_booking.id IS NULL THEN
    RAISE EXCEPTION 'booking_not_found';
  END IF;

  -- Serialize all credit mutations for this user to eliminate concurrent race conditions
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('sora_care_credit:' || v_booking.user_id::text, 0)
  );

  -- Idempotent replay check by idempotency_key OR already-restored booking
  SELECT * INTO v_existing
  FROM public.membership_consultation_credit_ledger
  WHERE idempotency_key = btrim(p_idempotency_key)
     OR (booking_id = p_booking_id AND entry_type = 'restoration')
  LIMIT 1;

  IF v_existing.id IS NOT NULL THEN
    IF v_existing.booking_id <> p_booking_id THEN
      RAISE EXCEPTION 'credit_restoration_idempotency_conflict';
    END IF;
    RETURN v_existing;
  END IF;

  -- Enforce strict booking state eligibility before restoring any credit
  IF p_restore_reason IN ('timely_cancellation', 'clinician_cancelled') AND v_booking.status <> 'cancelled' THEN
    RAISE EXCEPTION 'credit_restore_requires_cancelled_booking';
  END IF;

  IF p_restore_reason = 'expired_reservation' AND v_booking.status <> 'expired' THEN
    RAISE EXCEPTION 'credit_restore_requires_expired_booking';
  END IF;

  IF p_restore_reason = 'failed_payment' AND v_booking.status NOT IN ('cancelled', 'expired') THEN
    RAISE EXCEPTION 'credit_restore_requires_inactive_failed_booking';
  END IF;

  -- A credit may never be restored while the consultation is still live (confirmed/completed/held)
  IF p_restore_reason = 'admin_override' AND v_booking.status NOT IN ('cancelled', 'expired') THEN
    RAISE EXCEPTION 'credit_restore_requires_inactive_booking';
  END IF;

  -- Locate and lock original redemption row
  SELECT * INTO v_redemption
  FROM public.membership_consultation_credit_ledger
  WHERE booking_id = p_booking_id
    AND entry_type = 'redemption'
  FOR UPDATE;

  IF v_redemption.id IS NULL THEN
    RETURN NULL;
  END IF;

  -- Guarantee cumulative restorations can NEVER exceed the original redemption delta
  SELECT COALESCE(SUM(credits_delta), 0)::integer
    INTO v_already_restored_sum
  FROM public.membership_consultation_credit_ledger
  WHERE related_ledger_id = v_redemption.id
    AND entry_type = 'restoration';

  IF (v_already_restored_sum + 1) > ABS(v_redemption.credits_delta) THEN
    RAISE EXCEPTION 'restoration_cannot_exceed_original_redemption';
  END IF;

  SELECT * INTO v_rule
  FROM public.membership_consultation_benefit_rules
  WHERE id = v_redemption.rule_id;

  SELECT * INTO v_service
  FROM public.consultation_services
  WHERE id = v_booking.service_id;

  SELECT * INTO v_assignment
  FROM public.clinician_service_assignments
  WHERE clinician_id = v_booking.clinician_id
    AND service_id = v_booking.service_id;

  v_cancel_window_hours := COALESCE(
    v_assignment.cancellation_window_hours,
    v_service.cancellation_window_hours,
    24
  );

  IF p_restore_reason = 'timely_cancellation' THEN
    IF NOT COALESCE(v_rule.restore_on_timely_cancel, false) THEN
      RETURN NULL;
    END IF;
    IF COALESCE(v_booking.cancelled_at, p_now) > (v_booking.slot_start_at - make_interval(hours => v_cancel_window_hours)) THEN
      RETURN NULL;
    END IF;
  ELSIF p_restore_reason IN ('failed_payment', 'expired_reservation') THEN
    IF NOT COALESCE(v_rule.restore_on_failed_payment, true) THEN
      RETURN NULL;
    END IF;
  END IF;

  INSERT INTO public.membership_consultation_credit_ledger (
    user_id,
    membership_id,
    rule_id,
    booking_id,
    related_ledger_id,
    period_key,
    entry_type,
    credits_delta,
    idempotency_key,
    expires_at,
    notes,
    actor_type,
    actor_id,
    created_at
  )
  VALUES (
    v_redemption.user_id,
    v_redemption.membership_id,
    v_redemption.rule_id,
    p_booking_id,
    v_redemption.id,
    v_redemption.period_key,
    'restoration',
    1,
    btrim(p_idempotency_key),
    v_redemption.expires_at,
    format('Credit restored (%s)', p_restore_reason),
    CASE
      WHEN p_actor_type IN ('consumer', 'consumer_booking', 'clinician', 'superadmin', 'webhook', 'system') THEN p_actor_type
      ELSE 'system'
    END,
    p_actor_id,
    p_now
  )
  RETURNING * INTO v_restored;

  INSERT INTO public.care_audit_log (
    entity_type,
    entity_id,
    action,
    actor_type,
    actor_id,
    details,
    created_at
  )
  VALUES (
    'credit_ledger',
    v_restored.id,
    'credit_restored',
    CASE
      WHEN p_actor_type IN ('consumer', 'clinician', 'superadmin', 'webhook', 'system') THEN p_actor_type
      ELSE 'system'
    END,
    p_actor_id,
    jsonb_build_object(
      'booking_id', p_booking_id,
      'redemption_id', v_redemption.id,
      'reason', p_restore_reason
    ),
    p_now
  );

  RETURN v_restored;
END;
$$;

REVOKE ALL ON FUNCTION public.restore_membership_consultation_credit(UUID, TEXT, TEXT, TEXT, TEXT, TIMESTAMPTZ)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.restore_membership_consultation_credit(UUID, TEXT, TEXT, TEXT, TEXT, TIMESTAMPTZ)
  TO service_role;

-- E3. Release Expired Booking Reservations Safely
CREATE OR REPLACE FUNCTION public.release_expired_booking_reservations(
  p_now TIMESTAMPTZ DEFAULT NOW(),
  p_clinician_id UUID DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_rec RECORD;
  v_released_count INTEGER := 0;
BEGIN
  FOR v_rec IN
    SELECT id, status, payment_status, credit_applied, credit_applied_id
    FROM public.consultation_bookings
    WHERE status IN ('reserved', 'pending_payment')
      AND reservation_expires_at IS NOT NULL
      AND reservation_expires_at <= p_now
      AND (p_clinician_id IS NULL OR clinician_id = p_clinician_id)
    ORDER BY reservation_expires_at ASC
    FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.consultation_bookings
    SET
      status = 'expired',
      payment_status = CASE
        WHEN payment_status = 'pending' THEN 'failed'
        ELSE payment_status
      END,
      updated_at = p_now
    WHERE id = v_rec.id;

    INSERT INTO public.booking_status_history (
      booking_id,
      from_status,
      to_status,
      reason,
      actor_type,
      actor_id,
      metadata,
      created_at
    )
    VALUES (
      v_rec.id,
      v_rec.status,
      'expired',
      'reservation_ttl_expired',
      'system',
      NULL,
      jsonb_build_object('expired_at', p_now),
      p_now
    );

    IF v_rec.credit_applied = true AND v_rec.credit_applied_id IS NOT NULL THEN
      PERFORM public.restore_membership_consultation_credit(
        v_rec.id,
        'expired_reservation',
        'restore:expired:' || v_rec.id::text,
        'system',
        NULL,
        p_now
      );
    END IF;

    v_released_count := v_released_count + 1;
  END LOOP;

  RETURN v_released_count;
END;
$$;

REVOKE ALL ON FUNCTION public.release_expired_booking_reservations(TIMESTAMPTZ, UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_expired_booking_reservations(TIMESTAMPTZ, UUID)
  TO service_role;

-- E4. Atomic Slot Reservation with Server-Authoritative Pricing, Symmetric Buffers & DST Safety
-- Never trusts browser-submitted prices, discounts, tax amounts, or membership claims.
CREATE OR REPLACE FUNCTION public.reserve_consultation_slot(
  p_idempotency_key TEXT,
  p_booking_ref TEXT,
  p_user_id UUID,
  p_clinician_id UUID,
  p_service_id UUID,
  p_care_clinic_id UUID,
  p_consultation_mode TEXT,
  p_slot_start_at TIMESTAMPTZ,
  p_slot_end_at TIMESTAMPTZ,
  p_consumer_timezone TEXT,
  p_tax_rate_bps INTEGER DEFAULT 0,
  p_expected_payable_paise INTEGER DEFAULT NULL,
  p_expected_currency TEXT DEFAULT NULL,
  p_pricing_snapshot JSONB DEFAULT NULL,
  p_patient_reason TEXT DEFAULT NULL,
  p_patient_questions TEXT DEFAULT NULL,
  p_reservation_ttl_minutes INTEGER DEFAULT 15,
  p_now TIMESTAMPTZ DEFAULT NOW()
)
RETURNS public.consultation_bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_existing public.consultation_bookings;
  v_clinician public.clinician_profiles;
  v_service public.consultation_services;
  v_assignment public.clinician_service_assignments;
  v_clinic public.care_clinics;
  v_rule public.clinician_availability_rules;
  v_membership public.user_memberships;
  v_discount_rule public.membership_consultation_benefit_rules;
  v_valid_consumer_tz TEXT;
  v_valid_clinician_tz TEXT;
  v_local_start TIMESTAMP;
  v_local_end TIMESTAMP;
  v_dow SMALLINT;
  v_min_notice_hours INTEGER;
  v_buffer_minutes INTEGER;
  v_is_active_member BOOLEAN := false;
  v_applied_base_fee_paise INTEGER;
  v_discount_paise INTEGER := 0;
  v_candidate_discount INTEGER;
  v_tax_paise INTEGER := 0;
  v_payable_paise INTEGER;
  v_authoritative_snapshot JSONB;
  v_initial_status TEXT;
  v_initial_payment_status TEXT;
  v_booking public.consultation_bookings;
BEGIN
  IF p_idempotency_key IS NULL OR char_length(btrim(p_idempotency_key)) < 8 THEN
    RAISE EXCEPTION 'invalid_idempotency_key';
  END IF;
  IF p_user_id IS NULL OR p_clinician_id IS NULL OR p_service_id IS NULL THEN
    RAISE EXCEPTION 'missing_required_booking_identifiers';
  END IF;
  IF p_consultation_mode NOT IN ('online', 'in_person') THEN
    RAISE EXCEPTION 'invalid_consultation_mode';
  END IF;
  IF p_slot_start_at IS NULL OR p_slot_end_at IS NULL OR p_slot_end_at <= p_slot_start_at THEN
    RAISE EXCEPTION 'invalid_slot_interval';
  END IF;
  IF p_reservation_ttl_minutes < 1 OR p_reservation_ttl_minutes > 60 THEN
    RAISE EXCEPTION 'invalid_reservation_ttl';
  END IF;
  IF COALESCE(p_tax_rate_bps, 0) < 0 OR COALESCE(p_tax_rate_bps, 0) > 5000 THEN
    RAISE EXCEPTION 'invalid_tax_rate_bps';
  END IF;

  v_valid_consumer_tz := public.assert_valid_iana_timezone(
    COALESCE(NULLIF(btrim(p_consumer_timezone), ''), 'Asia/Kolkata')
  );

  -- 1. Idempotency check before locking
  SELECT * INTO v_existing
  FROM public.consultation_bookings
  WHERE idempotency_key = btrim(p_idempotency_key);

  IF v_existing.id IS NOT NULL THEN
    IF v_existing.user_id <> p_user_id THEN
      RAISE EXCEPTION 'idempotency_key_conflict';
    END IF;
    RETURN v_existing;
  END IF;

  -- 2. Lock clinician profile row to serialize concurrent reservations for the same clinician
  SELECT * INTO v_clinician
  FROM public.clinician_profiles
  WHERE id = p_clinician_id
  FOR UPDATE;

  IF v_clinician.id IS NULL OR v_clinician.verification_status <> 'verified' OR v_clinician.is_published IS NOT TRUE THEN
    RAISE EXCEPTION 'clinician_not_available';
  END IF;

  v_valid_clinician_tz := public.assert_valid_iana_timezone(v_clinician.scheduling_timezone);

  IF EXISTS (
    SELECT 1
    FROM public.clinician_accounts AS ca
    WHERE ca.clinician_id = p_clinician_id
      AND ca.auth_user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'clinician_self_booking_forbidden';
  END IF;

  -- 3. Sweep expired reservations for this clinician inside the serialized transaction
  PERFORM public.release_expired_booking_reservations(p_now, p_clinician_id);

  SELECT * INTO v_existing
  FROM public.consultation_bookings
  WHERE idempotency_key = btrim(p_idempotency_key);

  IF v_existing.id IS NOT NULL THEN
    IF v_existing.user_id <> p_user_id THEN
      RAISE EXCEPTION 'idempotency_key_conflict';
    END IF;
    RETURN v_existing;
  END IF;

  -- 4. Validate service, clinician assignment, and strict currency alignment
  SELECT * INTO v_service
  FROM public.consultation_services
  WHERE id = p_service_id
    AND status = 'active';

  IF v_service.id IS NULL THEN
    RAISE EXCEPTION 'consultation_service_inactive';
  END IF;

  SELECT * INTO v_assignment
  FROM public.clinician_service_assignments
  WHERE clinician_id = p_clinician_id
    AND service_id = p_service_id
    AND is_active = true;

  IF v_assignment.id IS NULL THEN
    RAISE EXCEPTION 'clinician_service_assignment_inactive';
  END IF;

  IF v_assignment.currency <> v_service.currency OR v_assignment.currency <> v_clinician.currency THEN
    RAISE EXCEPTION 'service_assignment_currency_mismatch';
  END IF;

  IF p_expected_currency IS NOT NULL AND UPPER(btrim(p_expected_currency)) <> v_assignment.currency THEN
    RAISE EXCEPTION 'currency_mismatch';
  END IF;

  IF p_consultation_mode = 'online' THEN
    IF NOT (v_clinician.supports_online AND v_service.supports_online AND v_assignment.supports_online) THEN
      RAISE EXCEPTION 'online_mode_not_supported';
    END IF;
    IF p_care_clinic_id IS NOT NULL THEN
      RAISE EXCEPTION 'online_booking_must_not_bind_clinic_location';
    END IF;
  ELSE
    IF NOT (v_clinician.supports_in_person AND v_service.supports_in_person AND v_assignment.supports_in_person) THEN
      RAISE EXCEPTION 'in_person_mode_not_supported';
    END IF;
    IF p_care_clinic_id IS NULL THEN
      RAISE EXCEPTION 'in_person_booking_requires_care_clinic';
    END IF;

    SELECT * INTO v_clinic
    FROM public.care_clinics
    WHERE id = p_care_clinic_id
      AND verification_status = 'verified'
      AND is_published = true;

    IF v_clinic.id IS NULL THEN
      RAISE EXCEPTION 'care_clinic_not_available';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.clinician_clinic_associations AS cca
      WHERE cca.clinician_id = p_clinician_id
        AND cca.care_clinic_id = p_care_clinic_id
        AND cca.is_active = true
    ) THEN
      RAISE EXCEPTION 'clinician_not_associated_with_clinic';
    END IF;
  END IF;

  -- 5. Validate exact UTC slot duration and minimum notice window
  IF EXTRACT(EPOCH FROM (p_slot_end_at - p_slot_start_at))::integer <> (v_assignment.duration_minutes * 60) THEN
    RAISE EXCEPTION 'slot_duration_mismatch';
  END IF;

  v_min_notice_hours := COALESCE(v_assignment.min_notice_hours, v_service.min_notice_hours, 2);
  IF p_slot_start_at < (p_now + make_interval(hours => v_min_notice_hours)) THEN
    RAISE EXCEPTION 'slot_violates_minimum_notice_period';
  END IF;

  -- 6. Validate clinician local schedule & DST transition safety in clinician's IANA timezone
  v_local_start := p_slot_start_at AT TIME ZONE v_valid_clinician_tz;
  v_local_end := p_slot_end_at AT TIME ZONE v_valid_clinician_tz;

  IF v_local_end <= v_local_start
     OR EXTRACT(EPOCH FROM (v_local_end - v_local_start))::integer <> (v_assignment.duration_minutes * 60) THEN
    RAISE EXCEPTION 'slot_straddles_dst_transition';
  END IF;

  IF v_local_end::date <> v_local_start::date THEN
    RAISE EXCEPTION 'slot_crosses_clinician_local_midnight';
  END IF;

  v_dow := EXTRACT(DOW FROM v_local_start)::smallint;

  SELECT r.* INTO v_rule
  FROM public.clinician_availability_rules AS r
  WHERE r.clinician_id = p_clinician_id
    AND r.is_active = true
    AND r.day_of_week = v_dow
    AND r.consultation_mode IN (p_consultation_mode, 'both')
    AND (p_consultation_mode = 'online' OR r.care_clinic_id = p_care_clinic_id)
    AND v_local_start::time >= r.start_time
    AND v_local_end::time <= r.end_time
    AND p_slot_start_at <= (p_now + make_interval(days => r.advance_booking_days))
    AND p_slot_start_at >= (p_now + make_interval(hours => GREATEST(v_min_notice_hours, r.min_notice_hours)))
    AND NOT EXISTS (
      SELECT 1
      FROM jsonb_array_elements(r.break_ranges) AS br
      WHERE (br->>'start')::time < v_local_end::time
        AND (br->>'end')::time > v_local_start::time
    )
  ORDER BY r.created_at ASC
  LIMIT 1;

  IF v_rule.id IS NULL THEN
    RAISE EXCEPTION 'slot_outside_clinician_availability';
  END IF;

  -- 7. Validate clinician blocked slots and SYMMETRIC inter-appointment buffers
  IF EXISTS (
    SELECT 1
    FROM public.clinician_blocked_slots AS bs
    WHERE bs.clinician_id = p_clinician_id
      AND tstzrange(bs.starts_at, bs.ends_at, '[)') && tstzrange(p_slot_start_at, p_slot_end_at, '[)')
  ) THEN
    RAISE EXCEPTION 'slot_blocked_by_clinician';
  END IF;

  v_buffer_minutes := GREATEST(
    COALESCE(v_assignment.buffer_minutes, 0),
    COALESCE(v_service.buffer_minutes, 0),
    COALESCE(v_rule.buffer_minutes, 0)
  );

  -- Symmetric buffer check: enforces GREATEST(existing.booked_buffer_minutes, new.v_buffer_minutes)
  -- even when v_buffer_minutes = 0 on the incoming service!
  IF EXISTS (
    SELECT 1
    FROM public.consultation_bookings AS cb
    WHERE cb.clinician_id = p_clinician_id
      AND cb.status IN ('reserved', 'pending_payment', 'confirmed')
      AND GREATEST(cb.booked_buffer_minutes, v_buffer_minutes) > 0
      AND tstzrange(
        cb.slot_start_at - make_interval(mins => GREATEST(cb.booked_buffer_minutes, v_buffer_minutes)),
        cb.slot_end_at + make_interval(mins => GREATEST(cb.booked_buffer_minutes, v_buffer_minutes)),
        '[)'
      ) && tstzrange(p_slot_start_at, p_slot_end_at, '[)')
  ) THEN
    RAISE EXCEPTION 'slot_conflicts_with_clinician_buffer';
  END IF;

  -- 8. Compute authoritative server-side pricing from trusted assignment + active membership rules
  v_membership := public.resolve_active_user_membership(p_user_id, NULL, p_now);
  v_is_active_member := (v_membership.id IS NOT NULL);
  v_applied_base_fee_paise := CASE
    WHEN v_is_active_member THEN v_assignment.member_fee_paise
    ELSE v_assignment.standard_fee_paise
  END;

  IF v_is_active_member THEN
    FOR v_discount_rule IN
      SELECT *
      FROM public.membership_consultation_benefit_rules AS br
      WHERE br.plan_id = v_membership.plan_id
        AND br.is_active = true
        AND br.member_discount_bps > 0
        AND br.effective_from <= p_now
        AND (br.effective_until IS NULL OR br.effective_until > p_now)
        AND (br.service_id IS NULL OR br.service_id = p_service_id)
        AND (br.category_id IS NULL OR br.category_id = v_service.category_id)
      ORDER BY br.created_at ASC
    LOOP
      v_candidate_discount := ((v_applied_base_fee_paise::bigint * v_discount_rule.member_discount_bps::bigint) / 10000)::integer;
      IF v_discount_rule.max_discount_paise IS NOT NULL THEN
        v_candidate_discount := LEAST(v_candidate_discount, v_discount_rule.max_discount_paise);
      END IF;
      v_candidate_discount := LEAST(v_candidate_discount, v_applied_base_fee_paise);
      IF v_candidate_discount > v_discount_paise THEN
        v_discount_paise := v_candidate_discount;
      END IF;
    END LOOP;
  END IF;

  v_tax_paise := (
    (GREATEST(0, v_applied_base_fee_paise - v_discount_paise)::bigint * COALESCE(p_tax_rate_bps, 0)::bigint) / 10000
  )::integer;
  v_payable_paise := GREATEST(0, v_applied_base_fee_paise - v_discount_paise) + v_tax_paise;

  -- Reject stale or manipulated client quotes
  IF p_expected_payable_paise IS NOT NULL AND p_expected_payable_paise <> v_payable_paise THEN
    RAISE EXCEPTION 'stale_or_manipulated_pricing_rejected';
  END IF;

  -- Reject manipulated pricing_snapshot payloads if caller provided snapshot assertions
  IF p_pricing_snapshot IS NOT NULL THEN
    IF jsonb_typeof(p_pricing_snapshot) <> 'object' THEN
      RAISE EXCEPTION 'pricing_snapshot_mismatch';
    END IF;
    IF (p_pricing_snapshot ? 'standard_fee_paise' AND (p_pricing_snapshot->>'standard_fee_paise')::integer <> v_assignment.standard_fee_paise)
       OR (p_pricing_snapshot ? 'member_fee_paise' AND (p_pricing_snapshot->>'member_fee_paise')::integer <> v_assignment.member_fee_paise)
       OR (p_pricing_snapshot ? 'applied_base_fee_paise' AND (p_pricing_snapshot->>'applied_base_fee_paise')::integer <> v_applied_base_fee_paise)
       OR (p_pricing_snapshot ? 'discount_paise' AND (p_pricing_snapshot->>'discount_paise')::integer <> v_discount_paise)
       OR (p_pricing_snapshot ? 'tax_paise' AND (p_pricing_snapshot->>'tax_paise')::integer <> v_tax_paise)
       OR (p_pricing_snapshot ? 'payable_paise' AND (p_pricing_snapshot->>'payable_paise')::integer <> v_payable_paise)
       OR (p_pricing_snapshot ? 'currency' AND UPPER(p_pricing_snapshot->>'currency') <> v_assignment.currency) THEN
      RAISE EXCEPTION 'pricing_snapshot_mismatch';
    END IF;
  END IF;

  v_authoritative_snapshot := jsonb_build_object(
    'calculated_at', p_now,
    'currency', v_assignment.currency,
    'standard_fee_paise', v_assignment.standard_fee_paise,
    'member_fee_paise', v_assignment.member_fee_paise,
    'applied_base_fee_paise', v_applied_base_fee_paise,
    'discount_paise', v_discount_paise,
    'tax_rate_bps', COALESCE(p_tax_rate_bps, 0),
    'tax_paise', v_tax_paise,
    'payable_paise', v_payable_paise,
    'is_active_member', v_is_active_member,
    'membership_id', v_membership.id,
    'assignment_id', v_assignment.id
  );

  v_initial_status := CASE WHEN v_payable_paise > 0 THEN 'pending_payment' ELSE 'reserved' END;
  v_initial_payment_status := CASE WHEN v_payable_paise > 0 THEN 'pending' ELSE 'not_required' END;

  -- 9. Insert reservation (protected by PostgreSQL GiST exclusion constraint consultation_bookings_no_overlap_excl)
  INSERT INTO public.consultation_bookings (
    booking_ref,
    idempotency_key,
    user_id,
    clinician_id,
    service_id,
    assignment_id,
    care_clinic_id,
    consultation_mode,
    slot_start_at,
    slot_end_at,
    booked_buffer_minutes,
    clinician_timezone,
    consumer_timezone,
    status,
    reservation_expires_at,
    pricing_snapshot,
    standard_fee_paise,
    member_fee_paise,
    applied_base_fee_paise,
    discount_paise,
    credit_applied,
    tax_paise,
    payable_paise,
    currency,
    payment_status,
    patient_reason,
    patient_questions,
    consent_shared_records,
    shared_document_ids,
    shared_assessment_ids,
    created_at,
    updated_at
  )
  VALUES (
    btrim(p_booking_ref),
    btrim(p_idempotency_key),
    p_user_id,
    p_clinician_id,
    p_service_id,
    v_assignment.id,
    p_care_clinic_id,
    p_consultation_mode,
    p_slot_start_at,
    p_slot_end_at,
    v_buffer_minutes,
    v_valid_clinician_tz,
    v_valid_consumer_tz,
    v_initial_status,
    p_now + make_interval(mins => p_reservation_ttl_minutes),
    v_authoritative_snapshot,
    v_assignment.standard_fee_paise,
    v_assignment.member_fee_paise,
    v_applied_base_fee_paise,
    v_discount_paise,
    false,
    v_tax_paise,
    v_payable_paise,
    v_assignment.currency,
    v_initial_payment_status,
    p_patient_reason,
    p_patient_questions,
    false,
    '{}'::uuid[],
    '{}'::uuid[],
    p_now,
    p_now
  )
  RETURNING * INTO v_booking;

  INSERT INTO public.booking_status_history (
    booking_id,
    from_status,
    to_status,
    reason,
    actor_type,
    actor_id,
    metadata,
    created_at
  )
  VALUES (
    v_booking.id,
    NULL,
    v_initial_status,
    'slot_reserved',
    'consumer',
    p_user_id::text,
    jsonb_build_object(
      'reservation_expires_at', v_booking.reservation_expires_at,
      'payable_paise', v_booking.payable_paise
    ),
    p_now
  );

  RETURN v_booking;
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_consultation_slot(
  TEXT, TEXT, UUID, UUID, UUID, UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT,
  INTEGER, INTEGER, TEXT, JSONB, TEXT, TEXT, INTEGER, TIMESTAMPTZ
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.reserve_consultation_slot(
  TEXT, TEXT, UUID, UUID, UUID, UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT,
  INTEGER, INTEGER, TEXT, JSONB, TEXT, TEXT, INTEGER, TIMESTAMPTZ
) TO service_role;

-- E5. Atomic SORA+ Consultation Credit Redemption (advisory-locked per user; deterministic multi-membership)
CREATE OR REPLACE FUNCTION public.redeem_membership_consultation_credit(
  p_user_id UUID,
  p_booking_id UUID,
  p_rule_id UUID,
  p_explicit_consumer_choice BOOLEAN,
  p_idempotency_key TEXT,
  p_confirm_zero_payable_booking BOOLEAN DEFAULT true,
  p_now TIMESTAMPTZ DEFAULT NOW()
)
RETURNS public.membership_consultation_credit_ledger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_existing public.membership_consultation_credit_ledger;
  v_booking public.consultation_bookings;
  v_membership public.user_memberships;
  v_rule public.membership_consultation_benefit_rules;
  v_service public.consultation_services;
  v_assignment public.clinician_service_assignments;
  v_period_key TEXT;
  v_period_expires_at TIMESTAMPTZ;
  v_available_credits INTEGER;
  v_ledger public.membership_consultation_credit_ledger;
BEGIN
  IF p_explicit_consumer_choice IS NOT TRUE THEN
    RAISE EXCEPTION 'explicit_credit_redemption_choice_required';
  END IF;

  IF p_user_id IS NULL OR p_booking_id IS NULL OR p_rule_id IS NULL
     OR p_idempotency_key IS NULL OR char_length(btrim(p_idempotency_key)) < 8 THEN
    RAISE EXCEPTION 'invalid_credit_redemption_parameters';
  END IF;

  -- Serialize all credit allocations/redemptions/restorations for this user across concurrent requests
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('sora_care_credit:' || p_user_id::text, 0)
  );

  -- 1. Lock booking row
  SELECT * INTO v_booking
  FROM public.consultation_bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF v_booking.id IS NULL OR v_booking.user_id <> p_user_id THEN
    RAISE EXCEPTION 'booking_ownership_mismatch';
  END IF;

  -- Idempotent replay check by idempotency_key
  SELECT * INTO v_existing
  FROM public.membership_consultation_credit_ledger
  WHERE idempotency_key = btrim(p_idempotency_key);

  IF v_existing.id IS NOT NULL THEN
    IF v_existing.user_id <> p_user_id OR v_existing.booking_id <> p_booking_id THEN
      RAISE EXCEPTION 'credit_idempotency_key_conflict';
    END IF;
    RETURN v_existing;
  END IF;

  -- Reject duplicate credit redemption on the same booking even with a different idempotency_key
  IF v_booking.credit_applied = true
     OR v_booking.credit_applied_id IS NOT NULL
     OR EXISTS (
       SELECT 1
       FROM public.membership_consultation_credit_ledger AS l
       WHERE l.booking_id = p_booking_id
         AND l.entry_type = 'redemption'
     ) THEN
    RAISE EXCEPTION 'duplicate_credit_redemption_for_booking';
  END IF;

  IF v_booking.status NOT IN ('reserved', 'pending_payment') THEN
    RAISE EXCEPTION 'booking_not_eligible_for_credit_redemption';
  END IF;

  IF v_booking.reservation_expires_at IS NOT NULL AND v_booking.reservation_expires_at <= p_now THEN
    RAISE EXCEPTION 'booking_reservation_expired';
  END IF;

  -- 2. Load active benefit rule first so multi-membership resolution deterministically matches its plan_id
  SELECT * INTO v_rule
  FROM public.membership_consultation_benefit_rules
  WHERE id = p_rule_id
    AND is_active = true
    AND effective_from <= p_now
    AND (effective_until IS NULL OR effective_until > p_now);

  IF v_rule.id IS NULL OR v_rule.allowance_count <= 0 THEN
    RAISE EXCEPTION 'benefit_rule_not_applicable';
  END IF;

  -- Deterministically resolve and lock the user's active, non-expired, non-revoked membership for v_rule.plan_id
  v_membership := public.resolve_active_user_membership(p_user_id, v_rule.plan_id, p_now);

  IF v_membership.id IS NULL THEN
    RAISE EXCEPTION 'active_qualifying_membership_required';
  END IF;

  -- 3. Verify service & clinician assignment qualification
  SELECT * INTO v_service
  FROM public.consultation_services
  WHERE id = v_booking.service_id
    AND status = 'active';

  SELECT * INTO v_assignment
  FROM public.clinician_service_assignments
  WHERE clinician_id = v_booking.clinician_id
    AND service_id = v_booking.service_id
    AND is_active = true;

  IF v_service.id IS NULL OR v_assignment.id IS NULL THEN
    RAISE EXCEPTION 'service_not_active';
  END IF;

  IF v_service.credit_eligible IS NOT TRUE OR v_assignment.credit_eligible IS NOT TRUE THEN
    RAISE EXCEPTION 'service_not_credit_eligible';
  END IF;

  IF v_rule.service_id IS NOT NULL AND v_rule.service_id <> v_booking.service_id THEN
    RAISE EXCEPTION 'service_excluded_by_benefit_rule';
  END IF;

  IF v_rule.category_id IS NOT NULL AND v_rule.category_id <> v_service.category_id THEN
    RAISE EXCEPTION 'category_excluded_by_benefit_rule';
  END IF;

  -- 4. Resolve reset period key and ensure lazy period allocation exists idempotently
  IF v_rule.reset_period = 'monthly' THEN
    v_period_key := 'monthly:' || to_char(p_now AT TIME ZONE 'UTC', 'YYYY-MM');
    v_period_expires_at := LEAST(
      COALESCE(v_membership.expires_at, 'infinity'::timestamptz),
      (date_trunc('month', p_now AT TIME ZONE 'UTC') + INTERVAL '1 month') AT TIME ZONE 'UTC'
    );
  ELSIF v_rule.reset_period = 'quarterly' THEN
    v_period_key := 'quarterly:' || to_char(p_now AT TIME ZONE 'UTC', 'YYYY') || '-Q' || to_char(p_now AT TIME ZONE 'UTC', 'Q');
    v_period_expires_at := LEAST(
      COALESCE(v_membership.expires_at, 'infinity'::timestamptz),
      (date_trunc('quarter', p_now AT TIME ZONE 'UTC') + INTERVAL '3 months') AT TIME ZONE 'UTC'
    );
  ELSIF v_rule.reset_period = 'annual' THEN
    v_period_key := 'annual:' || to_char(p_now AT TIME ZONE 'UTC', 'YYYY');
    v_period_expires_at := LEAST(
      COALESCE(v_membership.expires_at, 'infinity'::timestamptz),
      (date_trunc('year', p_now AT TIME ZONE 'UTC') + INTERVAL '1 year') AT TIME ZONE 'UTC'
    );
  ELSE
    v_period_key := 'term:' || v_membership.id::text;
    v_period_expires_at := v_membership.expires_at;
  END IF;

  IF v_period_expires_at = 'infinity'::timestamptz THEN
    v_period_expires_at := NULL;
  END IF;

  INSERT INTO public.membership_consultation_credit_ledger (
    user_id,
    membership_id,
    rule_id,
    booking_id,
    period_key,
    entry_type,
    credits_delta,
    idempotency_key,
    expires_at,
    notes,
    actor_type,
    actor_id,
    created_at
  )
  VALUES (
    p_user_id,
    v_membership.id,
    v_rule.id,
    NULL,
    v_period_key,
    'allocation',
    v_rule.allowance_count,
    format('alloc:%s:%s:%s', v_membership.id, v_rule.id, v_period_key),
    v_period_expires_at,
    format('Automatic period allocation (%s)', v_rule.name),
    'system',
    NULL,
    p_now
  )
  ON CONFLICT DO NOTHING;

  -- 5. Compute available credit balance under the user's advisory transaction lock
  SELECT COALESCE(SUM(l.credits_delta), 0)::integer
    INTO v_available_credits
  FROM public.membership_consultation_credit_ledger AS l
  WHERE l.user_id = p_user_id
    AND l.membership_id = v_membership.id
    AND l.rule_id = v_rule.id
    AND (v_rule.carry_forward = true OR l.period_key = v_period_key)
    AND (l.expires_at IS NULL OR l.expires_at > p_now);

  IF v_available_credits < 1 THEN
    RAISE EXCEPTION 'insufficient_consultation_credits';
  END IF;

  -- 6. Deduct 1 credit atomically
  INSERT INTO public.membership_consultation_credit_ledger (
    user_id,
    membership_id,
    rule_id,
    booking_id,
    period_key,
    entry_type,
    credits_delta,
    idempotency_key,
    expires_at,
    notes,
    actor_type,
    actor_id,
    created_at
  )
  VALUES (
    p_user_id,
    v_membership.id,
    v_rule.id,
    p_booking_id,
    v_period_key,
    'redemption',
    -1,
    btrim(p_idempotency_key),
    v_period_expires_at,
    format('Redeemed for booking %s', v_booking.booking_ref),
    'consumer_booking',
    p_user_id::text,
    p_now
  )
  RETURNING * INTO v_ledger;

  -- 7. Update booking pricing snapshot and confirm if fully covered (payable_paise = 0)
  UPDATE public.consultation_bookings
  SET
    credit_applied = true,
    credit_applied_id = v_ledger.id,
    applied_base_fee_paise = v_assignment.member_fee_paise,
    discount_paise = v_assignment.member_fee_paise,
    tax_paise = 0,
    payable_paise = 0,
    payment_status = 'not_required',
    pricing_snapshot = pricing_snapshot || jsonb_build_object(
      'credit_redeemed', true,
      'credit_ledger_id', v_ledger.id,
      'credit_rule_id', v_rule.id,
      'applied_base_fee_paise', v_assignment.member_fee_paise,
      'discount_paise', v_assignment.member_fee_paise,
      'tax_paise', 0,
      'payable_paise', 0
    ),
    status = CASE
      WHEN p_confirm_zero_payable_booking = true THEN 'confirmed'
      ELSE status
    END,
    confirmed_at = CASE
      WHEN p_confirm_zero_payable_booking = true THEN p_now
      ELSE confirmed_at
    END,
    reservation_expires_at = CASE
      WHEN p_confirm_zero_payable_booking = true THEN NULL
      ELSE reservation_expires_at
    END,
    updated_at = p_now
  WHERE id = p_booking_id;

  IF p_confirm_zero_payable_booking = true THEN
    INSERT INTO public.booking_status_history (
      booking_id,
      from_status,
      to_status,
      reason,
      actor_type,
      actor_id,
      metadata,
      created_at
    )
    VALUES (
      p_booking_id,
      v_booking.status,
      'confirmed',
      'confirmed_via_sora_plus_credit',
      'consumer',
      p_user_id::text,
      jsonb_build_object('credit_ledger_id', v_ledger.id, 'rule_id', v_rule.id),
      p_now
    );

    INSERT INTO public.clinician_settlement_ledger (
      booking_id,
      clinician_id,
      payment_id,
      gross_paise,
      tax_paise,
      refund_paise,
      sora_fee_paise,
      tds_withheld_paise,
      net_payable_paise,
      currency,
      settlement_mode,
      settlement_status,
      notes,
      created_at,
      updated_at
    )
    VALUES (
      p_booking_id,
      v_booking.clinician_id,
      NULL,
      v_assignment.member_fee_paise,
      0,
      0,
      0,
      0,
      v_assignment.member_fee_paise,
      v_booking.currency,
      'manual_operational',
      'operational_pending',
      'SORA+ complimentary credit consultation (manual operational settlement)',
      p_now,
      p_now
    )
    ON CONFLICT (booking_id) DO NOTHING;
  END IF;

  INSERT INTO public.care_audit_log (
    entity_type,
    entity_id,
    action,
    actor_type,
    actor_id,
    details,
    created_at
  )
  VALUES (
    'credit_ledger',
    v_ledger.id,
    'credit_redeemed',
    'consumer',
    p_user_id::text,
    jsonb_build_object(
      'booking_id', p_booking_id,
      'membership_id', v_membership.id,
      'rule_id', v_rule.id
    ),
    p_now
  );

  RETURN v_ledger;
END;
$$;

REVOKE ALL ON FUNCTION public.redeem_membership_consultation_credit(UUID, UUID, UUID, BOOLEAN, TEXT, BOOLEAN, TIMESTAMPTZ)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_membership_consultation_credit(UUID, UUID, UUID, BOOLEAN, TEXT, BOOLEAN, TIMESTAMPTZ)
  TO service_role;

-- E6. Server-Verified Payment Confirmation & Operational Settlement Creation
CREATE OR REPLACE FUNCTION public.confirm_consultation_booking_payment(
  p_booking_id UUID,
  p_razorpay_order_id TEXT,
  p_razorpay_payment_id TEXT,
  p_amount_paise INTEGER,
  p_currency TEXT,
  p_verified_via TEXT,
  p_expected_user_id UUID DEFAULT NULL,
  p_raw_summary JSONB DEFAULT '{}'::jsonb,
  p_sora_fee_paise INTEGER DEFAULT 0,
  p_now TIMESTAMPTZ DEFAULT NOW()
)
RETURNS public.consultation_bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_booking public.consultation_bookings;
  v_payment public.consultation_payments;
  v_prev_status TEXT;
  v_net_payable INTEGER;
BEGIN
  IF p_verified_via NOT IN ('signature', 'webhook', 'api') THEN
    RAISE EXCEPTION 'unverified_payment_source_rejected';
  END IF;

  IF COALESCE(p_sora_fee_paise, 0) < 0 THEN
    RAISE EXCEPTION 'invalid_sora_fee_paise';
  END IF;

  IF p_razorpay_order_id IS NULL OR btrim(p_razorpay_order_id) = ''
     OR p_razorpay_payment_id IS NULL OR btrim(p_razorpay_payment_id) = '' THEN
    RAISE EXCEPTION 'missing_razorpay_identifiers';
  END IF;

  SELECT * INTO v_booking
  FROM public.consultation_bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF v_booking.id IS NULL THEN
    RAISE EXCEPTION 'booking_not_found';
  END IF;

  IF p_expected_user_id IS NOT NULL AND v_booking.user_id <> p_expected_user_id THEN
    RAISE EXCEPTION 'booking_ownership_mismatch';
  END IF;

  IF v_booking.payable_paise <= 0 THEN
    RAISE EXCEPTION 'zero_payable_booking_cannot_capture_payment';
  END IF;

  IF p_amount_paise <> v_booking.payable_paise OR UPPER(btrim(COALESCE(p_currency, ''))) <> v_booking.currency THEN
    RAISE EXCEPTION 'payment_amount_or_currency_mismatch';
  END IF;

  SELECT * INTO v_payment
  FROM public.consultation_payments
  WHERE booking_id = p_booking_id
    AND razorpay_order_id = btrim(p_razorpay_order_id)
  FOR UPDATE;

  IF v_payment.id IS NULL THEN
    RAISE EXCEPTION 'payment_order_record_not_found';
  END IF;

  IF v_payment.user_id <> v_booking.user_id THEN
    RAISE EXCEPTION 'payment_user_mismatch';
  END IF;

  IF v_payment.amount_paise <> p_amount_paise OR v_payment.currency <> v_booking.currency THEN
    RAISE EXCEPTION 'payment_order_amount_or_currency_mismatch';
  END IF;

  -- Idempotent replay when already confirmed with the exact same verified Razorpay payment
  IF v_payment.status IN ('captured', 'refunded', 'partially_refunded') THEN
    IF v_payment.razorpay_payment_id = btrim(p_razorpay_payment_id) THEN
      RETURN v_booking;
    END IF;
    RAISE EXCEPTION 'duplicate_payment_capture_conflict';
  END IF;

  IF v_booking.status NOT IN ('pending_payment', 'reserved') THEN
    RAISE EXCEPTION 'booking_not_confirmable_from_status_%', v_booking.status;
  END IF;

  v_prev_status := v_booking.status;

  UPDATE public.consultation_payments
  SET
    razorpay_payment_id = btrim(p_razorpay_payment_id),
    status = 'captured',
    verified_via = p_verified_via,
    captured_at = p_now,
    raw_summary = COALESCE(p_raw_summary, '{}'::jsonb),
    updated_at = p_now
  WHERE id = v_payment.id;

  UPDATE public.consultation_bookings
  SET
    status = 'confirmed',
    payment_status = 'paid',
    confirmed_at = p_now,
    reservation_expires_at = NULL,
    updated_at = p_now
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  INSERT INTO public.booking_status_history (
    booking_id,
    from_status,
    to_status,
    reason,
    actor_type,
    actor_id,
    metadata,
    created_at
  )
  VALUES (
    p_booking_id,
    v_prev_status,
    'confirmed',
    'verified_payment_captured',
    CASE WHEN p_verified_via = 'webhook' THEN 'webhook' ELSE 'system' END,
    btrim(p_razorpay_payment_id),
    jsonb_build_object(
      'razorpay_order_id', btrim(p_razorpay_order_id),
      'razorpay_payment_id', btrim(p_razorpay_payment_id),
      'verified_via', p_verified_via
    ),
    p_now
  );

  v_net_payable := GREATEST(0, v_booking.payable_paise - v_booking.tax_paise - GREATEST(0, p_sora_fee_paise));

  INSERT INTO public.clinician_settlement_ledger (
    booking_id,
    clinician_id,
    payment_id,
    gross_paise,
    tax_paise,
    refund_paise,
    sora_fee_paise,
    tds_withheld_paise,
    net_payable_paise,
    currency,
    settlement_mode,
    settlement_status,
    notes,
    created_at,
    updated_at
  )
  VALUES (
    p_booking_id,
    v_booking.clinician_id,
    v_payment.id,
    v_booking.payable_paise,
    v_booking.tax_paise,
    0,
    GREATEST(0, p_sora_fee_paise),
    0,
    v_net_payable,
    v_booking.currency,
    'manual_operational',
    'operational_pending',
    'Verified Razorpay consultation capture (manual operational settlement)',
    p_now,
    p_now
  )
  ON CONFLICT (booking_id) DO NOTHING;

  RETURN v_booking;
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_consultation_booking_payment(
  UUID, TEXT, TEXT, INTEGER, TEXT, TEXT, UUID, JSONB, INTEGER, TIMESTAMPTZ
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.confirm_consultation_booking_payment(
  UUID, TEXT, TEXT, INTEGER, TEXT, TEXT, UUID, JSONB, INTEGER, TIMESTAMPTZ
) TO service_role;

-- E7. Atomic Failed Payment Handler (never downgrades confirmed/paid bookings; cleanly releases failed holds)
CREATE OR REPLACE FUNCTION public.record_failed_consultation_payment(
  p_booking_id UUID,
  p_razorpay_order_id TEXT,
  p_failure_reason TEXT DEFAULT 'payment_failed',
  p_cancel_reservation BOOLEAN DEFAULT false,
  p_raw_summary JSONB DEFAULT '{}'::jsonb,
  p_now TIMESTAMPTZ DEFAULT NOW()
)
RETURNS public.consultation_bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_booking public.consultation_bookings;
  v_payment public.consultation_payments;
  v_prev_status TEXT;
BEGIN
  SELECT * INTO v_booking
  FROM public.consultation_bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF v_booking.id IS NULL THEN
    RAISE EXCEPTION 'booking_not_found';
  END IF;

  SELECT * INTO v_payment
  FROM public.consultation_payments
  WHERE booking_id = p_booking_id
    AND razorpay_order_id = btrim(COALESCE(p_razorpay_order_id, ''))
  FOR UPDATE;

  IF v_payment.id IS NULL THEN
    RAISE EXCEPTION 'payment_order_record_not_found';
  END IF;

  -- Never downgrade an already captured payment or confirmed/completed booking on out-of-order failure webhooks
  IF v_payment.status IN ('captured', 'refunded', 'partially_refunded')
     OR v_booking.status IN ('confirmed', 'completed')
     OR v_booking.payment_status IN ('paid', 'refunded', 'partially_refunded') THEN
    RETURN v_booking;
  END IF;

  UPDATE public.consultation_payments
  SET
    status = 'failed',
    failed_at = COALESCE(failed_at, p_now),
    failure_reason = COALESCE(NULLIF(btrim(p_failure_reason), ''), 'payment_failed'),
    raw_summary = COALESCE(p_raw_summary, '{}'::jsonb),
    updated_at = p_now
  WHERE id = v_payment.id;

  IF p_cancel_reservation = true AND v_booking.status IN ('reserved', 'pending_payment') THEN
    v_prev_status := v_booking.status;

    UPDATE public.consultation_bookings
    SET
      status = 'cancelled',
      payment_status = 'failed',
      cancelled_at = p_now,
      cancelled_by_actor_type = 'system',
      cancellation_reason = COALESCE(NULLIF(btrim(p_failure_reason), ''), 'payment_failed'),
      updated_at = p_now
    WHERE id = p_booking_id
    RETURNING * INTO v_booking;

    INSERT INTO public.booking_status_history (
      booking_id,
      from_status,
      to_status,
      reason,
      actor_type,
      actor_id,
      metadata,
      created_at
    )
    VALUES (
      p_booking_id,
      v_prev_status,
      'cancelled',
      'payment_failed_reservation_released',
      'webhook',
      btrim(p_razorpay_order_id),
      jsonb_build_object('failure_reason', p_failure_reason),
      p_now
    );

    IF v_booking.credit_applied = true AND v_booking.credit_applied_id IS NOT NULL THEN
      PERFORM public.restore_membership_consultation_credit(
        p_booking_id,
        'failed_payment',
        'restore:payfail:' || p_booking_id::text,
        'webhook',
        btrim(p_razorpay_order_id),
        p_now
      );
    END IF;
  ELSE
    UPDATE public.consultation_bookings
    SET
      payment_status = CASE WHEN payment_status = 'pending' THEN 'failed' ELSE payment_status END,
      updated_at = p_now
    WHERE id = p_booking_id
    RETURNING * INTO v_booking;
  END IF;

  RETURN v_booking;
END;
$$;

REVOKE ALL ON FUNCTION public.record_failed_consultation_payment(UUID, TEXT, TEXT, BOOLEAN, JSONB, TIMESTAMPTZ)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_failed_consultation_payment(UUID, TEXT, TEXT, BOOLEAN, JSONB, TIMESTAMPTZ)
  TO service_role;

-- E8. Atomic Consultation Cancellation (releases slot, restores eligible credit, updates operational settlement)
CREATE OR REPLACE FUNCTION public.cancel_consultation_booking(
  p_booking_id UUID,
  p_actor_type TEXT,
  p_actor_id TEXT DEFAULT NULL,
  p_reason TEXT DEFAULT 'cancelled',
  p_now TIMESTAMPTZ DEFAULT NOW()
)
RETURNS public.consultation_bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_booking public.consultation_bookings;
  v_prev_status TEXT;
  v_restore_reason TEXT;
BEGIN
  IF p_actor_type NOT IN ('consumer', 'clinician', 'superadmin', 'system') THEN
    RAISE EXCEPTION 'invalid_cancellation_actor_type';
  END IF;

  SELECT * INTO v_booking
  FROM public.consultation_bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF v_booking.id IS NULL THEN
    RAISE EXCEPTION 'booking_not_found';
  END IF;

  IF v_booking.status = 'cancelled' THEN
    RETURN v_booking;
  END IF;

  IF v_booking.status IN ('expired', 'completed') THEN
    RAISE EXCEPTION 'cannot_cancel_booking_in_terminal_status_%', v_booking.status;
  END IF;

  v_prev_status := v_booking.status;

  UPDATE public.consultation_bookings
  SET
    status = 'cancelled',
    cancelled_at = p_now,
    cancelled_by_actor_type = p_actor_type,
    cancellation_reason = COALESCE(NULLIF(btrim(p_reason), ''), 'cancelled'),
    reservation_expires_at = NULL,
    updated_at = p_now
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  INSERT INTO public.booking_status_history (
    booking_id,
    from_status,
    to_status,
    reason,
    actor_type,
    actor_id,
    metadata,
    created_at
  )
  VALUES (
    p_booking_id,
    v_prev_status,
    'cancelled',
    COALESCE(NULLIF(btrim(p_reason), ''), 'cancelled'),
    p_actor_type,
    p_actor_id,
    jsonb_build_object('cancelled_at', p_now),
    p_now
  );

  IF v_booking.credit_applied = true AND v_booking.credit_applied_id IS NOT NULL THEN
    v_restore_reason := CASE
      WHEN p_actor_type = 'clinician' THEN 'clinician_cancelled'
      WHEN p_actor_type = 'superadmin' THEN 'admin_override'
      ELSE 'timely_cancellation'
    END;

    PERFORM public.restore_membership_consultation_credit(
      p_booking_id,
      v_restore_reason,
      'restore:cancel:' || p_booking_id::text,
      p_actor_type,
      p_actor_id,
      p_now
    );

    -- Cancel operational settlement on credit-covered booking if not yet reconciled
    UPDATE public.clinician_settlement_ledger
    SET
      settlement_status = CASE
        WHEN settlement_status = 'reconciled' THEN 'on_hold'
        ELSE 'cancelled'
      END,
      net_payable_paise = CASE
        WHEN settlement_status = 'reconciled' THEN net_payable_paise
        ELSE 0
      END,
      gross_paise = CASE
        WHEN settlement_status = 'reconciled' THEN gross_paise
        ELSE 0
      END,
      updated_at = p_now
    WHERE booking_id = p_booking_id;
  END IF;

  RETURN v_booking;
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_consultation_booking(UUID, TEXT, TEXT, TEXT, TIMESTAMPTZ)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_consultation_booking(UUID, TEXT, TEXT, TEXT, TIMESTAMPTZ)
  TO service_role;

-- E9. Atomic Consultation Refund Recorder (idempotent; enforces cumulative refund <= captured amount)
CREATE OR REPLACE FUNCTION public.record_consultation_refund(
  p_booking_id UUID,
  p_payment_id UUID,
  p_idempotency_key TEXT,
  p_razorpay_refund_id TEXT,
  p_amount_paise INTEGER,
  p_currency TEXT,
  p_reason TEXT,
  p_policy_outcome TEXT DEFAULT 'eligible_window',
  p_initiated_by_actor_type TEXT DEFAULT 'system',
  p_initiated_by_actor_id TEXT DEFAULT NULL,
  p_status TEXT DEFAULT 'processed',
  p_raw_summary JSONB DEFAULT '{}'::jsonb,
  p_now TIMESTAMPTZ DEFAULT NOW()
)
RETURNS public.consultation_refunds
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_existing public.consultation_refunds;
  v_booking public.consultation_bookings;
  v_payment public.consultation_payments;
  v_settlement public.clinician_settlement_ledger;
  v_existing_refunded_paise INTEGER;
  v_total_refunded_paise INTEGER;
  v_next_payment_status TEXT;
  v_refund public.consultation_refunds;
BEGIN
  IF p_idempotency_key IS NULL OR char_length(btrim(p_idempotency_key)) < 8 THEN
    RAISE EXCEPTION 'invalid_refund_idempotency_key';
  END IF;
  IF p_amount_paise IS NULL OR p_amount_paise <= 0 THEN
    RAISE EXCEPTION 'invalid_refund_amount_paise';
  END IF;
  IF p_status NOT IN ('pending', 'processed', 'failed') THEN
    RAISE EXCEPTION 'invalid_refund_status';
  END IF;

  SELECT * INTO v_booking
  FROM public.consultation_bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF v_booking.id IS NULL THEN
    RAISE EXCEPTION 'booking_not_found';
  END IF;

  SELECT * INTO v_payment
  FROM public.consultation_payments
  WHERE id = p_payment_id
    AND booking_id = p_booking_id
  FOR UPDATE;

  IF v_payment.id IS NULL THEN
    RAISE EXCEPTION 'payment_record_not_found_for_booking';
  END IF;

  -- Idempotent replay check by idempotency_key OR razorpay_refund_id
  SELECT * INTO v_existing
  FROM public.consultation_refunds
  WHERE idempotency_key = btrim(p_idempotency_key)
     OR (p_razorpay_refund_id IS NOT NULL AND razorpay_refund_id = btrim(p_razorpay_refund_id))
  LIMIT 1;

  IF v_existing.id IS NOT NULL THEN
    IF v_existing.payment_id <> p_payment_id OR v_existing.amount_paise <> p_amount_paise THEN
      RAISE EXCEPTION 'refund_idempotency_conflict';
    END IF;
    RETURN v_existing;
  END IF;

  IF v_payment.status NOT IN ('captured', 'partially_refunded', 'refunded') THEN
    RAISE EXCEPTION 'cannot_refund_uncaptured_payment';
  END IF;

  IF UPPER(btrim(COALESCE(p_currency, ''))) <> v_payment.currency THEN
    RAISE EXCEPTION 'refund_currency_mismatch';
  END IF;

  SELECT COALESCE(SUM(amount_paise), 0)::integer
    INTO v_existing_refunded_paise
  FROM public.consultation_refunds
  WHERE payment_id = p_payment_id
    AND status IN ('pending', 'processed');

  IF (v_existing_refunded_paise + p_amount_paise) > v_payment.amount_paise THEN
    RAISE EXCEPTION 'refund_exceeds_captured_amount';
  END IF;

  INSERT INTO public.consultation_refunds (
    booking_id,
    payment_id,
    user_id,
    provider,
    idempotency_key,
    razorpay_refund_id,
    amount_paise,
    currency,
    reason,
    policy_outcome,
    status,
    initiated_by_actor_type,
    initiated_by_actor_id,
    processed_at,
    raw_summary,
    created_at,
    updated_at
  )
  VALUES (
    p_booking_id,
    p_payment_id,
    v_booking.user_id,
    'razorpay',
    btrim(p_idempotency_key),
    NULLIF(btrim(COALESCE(p_razorpay_refund_id, '')), ''),
    p_amount_paise,
    v_payment.currency,
    btrim(p_reason),
    p_policy_outcome,
    p_status,
    p_initiated_by_actor_type,
    p_initiated_by_actor_id,
    CASE WHEN p_status = 'processed' THEN p_now ELSE NULL END,
    COALESCE(p_raw_summary, '{}'::jsonb),
    p_now,
    p_now
  )
  RETURNING * INTO v_refund;

  IF p_status = 'processed' THEN
    SELECT COALESCE(SUM(amount_paise), 0)::integer
      INTO v_total_refunded_paise
    FROM public.consultation_refunds
    WHERE payment_id = p_payment_id
      AND status = 'processed';

    v_next_payment_status := CASE
      WHEN v_total_refunded_paise >= v_payment.amount_paise THEN 'refunded'
      ELSE 'partially_refunded'
    END;

    UPDATE public.consultation_payments
    SET
      status = v_next_payment_status,
      updated_at = p_now
    WHERE id = p_payment_id;

    UPDATE public.consultation_bookings
    SET
      payment_status = v_next_payment_status,
      updated_at = p_now
    WHERE id = p_booking_id;

    SELECT * INTO v_settlement
    FROM public.clinician_settlement_ledger
    WHERE booking_id = p_booking_id
    FOR UPDATE;

    IF v_settlement.id IS NOT NULL THEN
      UPDATE public.clinician_settlement_ledger
      SET
        refund_paise = LEAST(gross_paise, v_total_refunded_paise),
        net_payable_paise = GREATEST(
          0,
          gross_paise
          - tax_paise
          - LEAST(gross_paise, v_total_refunded_paise)
          - sora_fee_paise
          - tds_withheld_paise
        ),
        settlement_status = CASE
          WHEN settlement_status = 'reconciled' THEN 'on_hold'
          WHEN v_total_refunded_paise >= gross_paise THEN 'cancelled'
          ELSE settlement_status
        END,
        updated_at = p_now
      WHERE id = v_settlement.id;
    END IF;
  END IF;

  INSERT INTO public.care_audit_log (
    entity_type,
    entity_id,
    action,
    actor_type,
    actor_id,
    details,
    created_at
  )
  VALUES (
    'consultation_refund',
    v_refund.id,
    'refund_recorded',
    CASE
      WHEN p_initiated_by_actor_type = 'consumer_cancel' THEN 'consumer'
      WHEN p_initiated_by_actor_type = 'clinician_cancel' THEN 'clinician'
      WHEN p_initiated_by_actor_type IN ('superadmin', 'webhook', 'system') THEN p_initiated_by_actor_type
      ELSE 'system'
    END,
    p_initiated_by_actor_id,
    jsonb_build_object(
      'booking_id', p_booking_id,
      'payment_id', p_payment_id,
      'amount_paise', p_amount_paise,
      'status', p_status
    ),
    p_now
  );

  RETURN v_refund;
END;
$$;

REVOKE ALL ON FUNCTION public.record_consultation_refund(
  UUID, UUID, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TIMESTAMPTZ
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.record_consultation_refund(
  UUID, UUID, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TIMESTAMPTZ
) TO service_role;

-- E10. Short-Lived, Booking-Specific Clinician Shared Document Authorization Guard
CREATE OR REPLACE FUNCTION public.authorize_clinician_shared_document_access(
  p_clinician_id UUID,
  p_booking_id UUID,
  p_document_id UUID,
  p_requested_ttl_seconds INTEGER DEFAULT 120,
  p_now TIMESTAMPTZ DEFAULT NOW()
)
RETURNS TABLE (
  storage_bucket TEXT,
  storage_object_path TEXT,
  approved_ttl_seconds INTEGER,
  expires_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_booking public.consultation_bookings;
  v_clinician public.clinician_profiles;
  v_doc public.health_documents;
BEGIN
  IF p_clinician_id IS NULL OR p_booking_id IS NULL OR p_document_id IS NULL THEN
    RAISE EXCEPTION 'missing_shared_document_authorization_parameters';
  END IF;

  IF p_requested_ttl_seconds IS NULL OR p_requested_ttl_seconds < 1 OR p_requested_ttl_seconds > 300 THEN
    RAISE EXCEPTION 'signed_document_ttl_exceeds_security_bounds';
  END IF;

  SELECT * INTO v_clinician
  FROM public.clinician_profiles
  WHERE id = p_clinician_id
    AND verification_status = 'verified';

  IF v_clinician.id IS NULL THEN
    RAISE EXCEPTION 'clinician_not_verified';
  END IF;

  SELECT * INTO v_booking
  FROM public.consultation_bookings
  WHERE id = p_booking_id;

  IF v_booking.id IS NULL OR v_booking.clinician_id <> p_clinician_id THEN
    RAISE EXCEPTION 'clinician_not_assigned_to_booking';
  END IF;

  IF v_booking.status NOT IN ('confirmed', 'completed') THEN
    RAISE EXCEPTION 'booking_not_in_confirmed_clinical_state';
  END IF;

  IF v_booking.consent_shared_records IS NOT TRUE THEN
    RAISE EXCEPTION 'explicit_health_record_consent_missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.booking_shared_documents AS bsd
    WHERE bsd.booking_id = p_booking_id
      AND bsd.document_id = p_document_id
      AND bsd.shared_by_user_id = v_booking.user_id
  ) THEN
    RAISE EXCEPTION 'document_not_shared_for_this_booking';
  END IF;

  SELECT * INTO v_doc
  FROM public.health_documents
  WHERE id = p_document_id
    AND user_id = v_booking.user_id;

  IF v_doc.id IS NULL THEN
    RAISE EXCEPTION 'shared_document_ownership_invalid';
  END IF;

  INSERT INTO public.care_audit_log (
    entity_type,
    entity_id,
    action,
    actor_type,
    actor_id,
    details,
    created_at
  )
  VALUES (
    'shared_record_consent',
    p_booking_id,
    'clinician_signed_document_authorized',
    'clinician',
    p_clinician_id::text,
    jsonb_build_object(
      'document_id', p_document_id,
      'ttl_seconds', p_requested_ttl_seconds
    ),
    p_now
  );

  RETURN QUERY
  SELECT
    v_doc.storage_bucket,
    v_doc.storage_object_path,
    p_requested_ttl_seconds,
    p_now + make_interval(secs => p_requested_ttl_seconds);
END;
$$;

REVOKE ALL ON FUNCTION public.authorize_clinician_shared_document_access(UUID, UUID, UUID, INTEGER, TIMESTAMPTZ)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.authorize_clinician_shared_document_access(UUID, UUID, UUID, INTEGER, TIMESTAMPTZ)
  TO service_role;

-- ============================================================================
-- SECTION F: ROW LEVEL SECURITY (RLS) & LEAST-PRIVILEGE GRANTS
-- ============================================================================

-- F1. Enable RLS across all 22 Phase 10 tables
ALTER TABLE public.professional_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.care_clinics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinician_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinician_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinician_verification_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinician_clinic_associations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consultation_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinician_service_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinician_availability_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinician_blocked_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consultation_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_clinical_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_shared_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_shared_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membership_consultation_benefit_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membership_consultation_credit_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consultation_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consultation_refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinician_settlement_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consultation_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.care_audit_log ENABLE ROW LEVEL SECURITY;

-- F2. Explicitly REVOKE ALL default privileges from PUBLIC, anon, and authenticated
REVOKE ALL ON
  public.professional_categories,
  public.care_clinics,
  public.clinician_profiles,
  public.clinician_accounts,
  public.clinician_verification_documents,
  public.clinician_clinic_associations,
  public.consultation_services,
  public.clinician_service_assignments,
  public.clinician_availability_rules,
  public.clinician_blocked_slots,
  public.consultation_bookings,
  public.booking_status_history,
  public.booking_clinical_notes,
  public.booking_shared_documents,
  public.booking_shared_assessments,
  public.membership_consultation_benefit_rules,
  public.membership_consultation_credit_ledger,
  public.consultation_payments,
  public.consultation_refunds,
  public.clinician_settlement_ledger,
  public.consultation_notifications,
  public.care_audit_log
FROM PUBLIC, anon, authenticated;

-- F3. Grant full administrative privileges ONLY to service_role (server-only, never exposed to browser)
GRANT ALL ON
  public.professional_categories,
  public.care_clinics,
  public.clinician_profiles,
  public.clinician_accounts,
  public.clinician_verification_documents,
  public.clinician_clinic_associations,
  public.consultation_services,
  public.clinician_service_assignments,
  public.clinician_availability_rules,
  public.clinician_blocked_slots,
  public.consultation_bookings,
  public.booking_status_history,
  public.booking_clinical_notes,
  public.booking_shared_documents,
  public.booking_shared_assessments,
  public.membership_consultation_benefit_rules,
  public.membership_consultation_credit_ledger,
  public.consultation_payments,
  public.consultation_refunds,
  public.clinician_settlement_ledger,
  public.consultation_notifications,
  public.care_audit_log
TO service_role;

-- F4. Anonymous & Authenticated Read-Only Grants on Public Directory / Catalogue Tables ONLY
-- Note: clinician_blocked_slots is NOT granted to anon (contains clinician private leave/holiday notes).
GRANT SELECT ON
  public.professional_categories,
  public.care_clinics,
  public.clinician_profiles,
  public.clinician_clinic_associations,
  public.consultation_services,
  public.clinician_service_assignments,
  public.clinician_availability_rules,
  public.membership_consultation_benefit_rules
TO anon, authenticated;

-- F5. Authenticated Grants (Read-Only on Financial/Booking/Credit Tables; Scoped Clinical/Consent Writes)
-- Note: clinician_accounts, clinician_verification_documents, clinician_settlement_ledger,
-- consultation_notifications, and care_audit_log receive ZERO grants to anon or authenticated.
GRANT SELECT ON
  public.consultation_bookings,
  public.booking_status_history,
  public.membership_consultation_credit_ledger,
  public.consultation_payments,
  public.consultation_refunds
TO authenticated;

-- Verified clinicians can manage their own availability rules and blocked slots via RLS
GRANT INSERT, UPDATE, DELETE ON
  public.clinician_availability_rules
TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.clinician_blocked_slots
TO authenticated;

GRANT SELECT, INSERT, UPDATE ON
  public.booking_clinical_notes
TO authenticated;

-- Consumers can read/attach/revoke their own explicit per-booking shared record links (trigger-validated)
GRANT SELECT, INSERT, DELETE ON
  public.booking_shared_documents,
  public.booking_shared_assessments
TO authenticated;

-- ============================================================================
-- SECTION G: STRICT ROW LEVEL SECURITY POLICIES
-- ============================================================================

-- G1. Public Directory & Catalogue Policies (Approved, Verified, Published rows ONLY)
DROP POLICY IF EXISTS "Public view active professional categories" ON public.professional_categories;
CREATE POLICY "Public view active professional categories"
  ON public.professional_categories
  FOR SELECT TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "Public view verified published care clinics" ON public.care_clinics;
CREATE POLICY "Public view verified published care clinics"
  ON public.care_clinics
  FOR SELECT TO anon, authenticated
  USING (verification_status = 'verified' AND is_published = true);

DROP POLICY IF EXISTS "Public view verified published clinician profiles" ON public.clinician_profiles;
CREATE POLICY "Public view verified published clinician profiles"
  ON public.clinician_profiles
  FOR SELECT TO anon, authenticated
  USING (verification_status = 'verified' AND is_published = true);

DROP POLICY IF EXISTS "Verified clinicians view own profile" ON public.clinician_profiles;
CREATE POLICY "Verified clinicians view own profile"
  ON public.clinician_profiles
  FOR SELECT TO authenticated
  USING (id = public.current_verified_clinician_id());

DROP POLICY IF EXISTS "Public view active clinician clinic associations" ON public.clinician_clinic_associations;
CREATE POLICY "Public view active clinician clinic associations"
  ON public.clinician_clinic_associations
  FOR SELECT TO anon, authenticated
  USING (
    is_active = true
    AND EXISTS (
      SELECT 1 FROM public.clinician_profiles AS cp
      WHERE cp.id = clinician_id
        AND cp.verification_status = 'verified'
        AND cp.is_published = true
    )
    AND EXISTS (
      SELECT 1 FROM public.care_clinics AS cc
      WHERE cc.id = care_clinic_id
        AND cc.verification_status = 'verified'
        AND cc.is_published = true
    )
  );

DROP POLICY IF EXISTS "Public view active consultation services" ON public.consultation_services;
CREATE POLICY "Public view active consultation services"
  ON public.consultation_services
  FOR SELECT TO anon, authenticated
  USING (status = 'active');

DROP POLICY IF EXISTS "Public view active clinician service assignments" ON public.clinician_service_assignments;
CREATE POLICY "Public view active clinician service assignments"
  ON public.clinician_service_assignments
  FOR SELECT TO anon, authenticated
  USING (
    is_active = true
    AND EXISTS (
      SELECT 1 FROM public.clinician_profiles AS cp
      WHERE cp.id = clinician_id
        AND cp.verification_status = 'verified'
        AND cp.is_published = true
    )
    AND EXISTS (
      SELECT 1 FROM public.consultation_services AS cs
      WHERE cs.id = service_id
        AND cs.status = 'active'
    )
  );

DROP POLICY IF EXISTS "Public view active benefit rules" ON public.membership_consultation_benefit_rules;
CREATE POLICY "Public view active benefit rules"
  ON public.membership_consultation_benefit_rules
  FOR SELECT TO anon, authenticated
  USING (is_active = true);

-- G2. Availability & Blocked Slots Policies
-- Blocked slots contain clinician private leave/holiday notes: restricted strictly to the owning verified clinician.
DROP POLICY IF EXISTS "Public view active availability of published clinicians" ON public.clinician_availability_rules;
CREATE POLICY "Public view active availability of published clinicians"
  ON public.clinician_availability_rules
  FOR SELECT TO anon, authenticated
  USING (
    is_active = true
    AND EXISTS (
      SELECT 1 FROM public.clinician_profiles AS cp
      WHERE cp.id = clinician_id
        AND cp.verification_status = 'verified'
        AND cp.is_published = true
    )
  );

DROP POLICY IF EXISTS "Verified clinicians manage own availability rules" ON public.clinician_availability_rules;
CREATE POLICY "Verified clinicians manage own availability rules"
  ON public.clinician_availability_rules
  FOR ALL TO authenticated
  USING (clinician_id = public.current_verified_clinician_id())
  WITH CHECK (clinician_id = public.current_verified_clinician_id());

DROP POLICY IF EXISTS "Public view blocked slots of published clinicians" ON public.clinician_blocked_slots;
DROP POLICY IF EXISTS "Verified clinicians manage own blocked slots" ON public.clinician_blocked_slots;
CREATE POLICY "Verified clinicians manage own blocked slots"
  ON public.clinician_blocked_slots
  FOR ALL TO authenticated
  USING (clinician_id = public.current_verified_clinician_id())
  WITH CHECK (clinician_id = public.current_verified_clinician_id());

-- G3. Consultation Bookings & Status History Policies
DROP POLICY IF EXISTS "Consumers view own consultation bookings" ON public.consultation_bookings;
CREATE POLICY "Consumers view own consultation bookings"
  ON public.consultation_bookings
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Verified clinicians view assigned bookings" ON public.consultation_bookings;
CREATE POLICY "Verified clinicians view assigned bookings"
  ON public.consultation_bookings
  FOR SELECT TO authenticated
  USING (
    clinician_id = public.current_verified_clinician_id()
    AND status IN ('confirmed', 'completed', 'cancelled')
  );

DROP POLICY IF EXISTS "Consumers view own booking status history" ON public.booking_status_history;
CREATE POLICY "Consumers view own booking status history"
  ON public.booking_status_history
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.consultation_bookings AS cb
      WHERE cb.id = booking_id
        AND cb.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Verified clinicians view assigned booking status history" ON public.booking_status_history;
CREATE POLICY "Verified clinicians view assigned booking status history"
  ON public.booking_status_history
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.consultation_bookings AS cb
      WHERE cb.id = booking_id
        AND cb.clinician_id = public.current_verified_clinician_id()
        AND cb.status IN ('confirmed', 'completed', 'cancelled')
    )
  );

-- G4. Private Clinical Notes Policies (Assigned verified clinician ONLY — ZERO consumer access)
DROP POLICY IF EXISTS "Verified clinicians manage own notes on assigned bookings" ON public.booking_clinical_notes;
CREATE POLICY "Verified clinicians manage own notes on assigned bookings"
  ON public.booking_clinical_notes
  FOR ALL TO authenticated
  USING (
    clinician_id = public.current_verified_clinician_id()
    AND EXISTS (
      SELECT 1 FROM public.consultation_bookings AS cb
      WHERE cb.id = booking_id
        AND cb.clinician_id = public.current_verified_clinician_id()
        AND cb.status IN ('confirmed', 'completed')
    )
  )
  WITH CHECK (
    clinician_id = public.current_verified_clinician_id()
    AND EXISTS (
      SELECT 1 FROM public.consultation_bookings AS cb
      WHERE cb.id = booking_id
        AND cb.clinician_id = public.current_verified_clinician_id()
        AND cb.status IN ('confirmed', 'completed')
    )
  );

-- G5. Explicit Health-Record Consent Policies
DROP POLICY IF EXISTS "Consumers manage own booking shared documents" ON public.booking_shared_documents;
CREATE POLICY "Consumers manage own booking shared documents"
  ON public.booking_shared_documents
  FOR ALL TO authenticated
  USING (auth.uid() = shared_by_user_id)
  WITH CHECK (auth.uid() = shared_by_user_id);

DROP POLICY IF EXISTS "Verified clinicians view consented booking shared documents" ON public.booking_shared_documents;
CREATE POLICY "Verified clinicians view consented booking shared documents"
  ON public.booking_shared_documents
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.consultation_bookings AS cb
      WHERE cb.id = booking_id
        AND cb.clinician_id = public.current_verified_clinician_id()
        AND cb.consent_shared_records = true
        AND cb.status IN ('confirmed', 'completed')
    )
  );

DROP POLICY IF EXISTS "Consumers manage own booking shared assessments" ON public.booking_shared_assessments;
CREATE POLICY "Consumers manage own booking shared assessments"
  ON public.booking_shared_assessments
  FOR ALL TO authenticated
  USING (auth.uid() = shared_by_user_id)
  WITH CHECK (auth.uid() = shared_by_user_id);

DROP POLICY IF EXISTS "Verified clinicians view consented booking shared assessments" ON public.booking_shared_assessments;
CREATE POLICY "Verified clinicians view consented booking shared assessments"
  ON public.booking_shared_assessments
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.consultation_bookings AS cb
      WHERE cb.id = booking_id
        AND cb.clinician_id = public.current_verified_clinician_id()
        AND cb.consent_shared_records = true
        AND cb.status IN ('confirmed', 'completed')
    )
  );

-- G6. Read-Only Consumer Financial & Credit Ledger Policies (Zero client write privileges)
DROP POLICY IF EXISTS "Consumers view own consultation credit ledger" ON public.membership_consultation_credit_ledger;
CREATE POLICY "Consumers view own consultation credit ledger"
  ON public.membership_consultation_credit_ledger
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Consumers view own consultation payments" ON public.consultation_payments;
CREATE POLICY "Consumers view own consultation payments"
  ON public.consultation_payments
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Consumers view own consultation refunds" ON public.consultation_refunds;
CREATE POLICY "Consumers view own consultation refunds"
  ON public.consultation_refunds
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- ============================================================================
-- SECTION H: INITIAL SEED CATEGORIES & PRIVATE STORAGE BUCKET
-- ============================================================================
INSERT INTO public.professional_categories (slug, name, description, is_medical, display_order, is_active)
VALUES
  (
    'fertility-specialists',
    'Fertility Specialists & Reproductive Medicine',
    'Board-registered reproductive endocrinologists, IVF specialists, and gynaecologists.',
    true,
    1,
    true
  ),
  (
    'obstetrics-gynaecology',
    'Obstetrics & Gynaecology',
    'Registered gynaecologists supporting cycle health, PCOS management, and preconception care.',
    true,
    2,
    true
  ),
  (
    'fertility-nutrition',
    'Fertility & Hormonal Nutrition',
    'Clinical nutritionists specialising in PCOS, insulin resistance, and preconception nutrition.',
    false,
    3,
    true
  ),
  (
    'fertility-yoga-mindfulness',
    'Fertility Yoga & Stress Support',
    'Certified prenatal, pelvic-health, and fertility yoga professionals.',
    false,
    4,
    true
  ),
  (
    'pelvic-physiotherapy',
    'Pelvic Health Physiotherapy',
    'Physiotherapists focused on pelvic floor rehabilitation and reproductive wellness.',
    false,
    5,
    true
  )
ON CONFLICT (slug) DO NOTHING;

DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public)
    VALUES ('clinician-verification-docs', 'clinician-verification-docs', false)
    ON CONFLICT (id) DO UPDATE SET public = false;
  END IF;
END $$;

-- ============================================================================
-- SECTION I: POST-DDL COMPATIBILITY & SECURITY SELF-VERIFICATION
-- Prevents CREATE TABLE IF NOT EXISTS from silently ignoring pre-existing
-- incompatible table definitions, missing GiST constraints, or disabled RLS.
-- ============================================================================
DO $$
DECLARE
  v_bad_money_col RECORD;
  v_unprotected_table TEXT;
BEGIN
  -- 1. Verify every *_paise column across Phase 10 tables is strictly INTEGER
  SELECT table_name, column_name, data_type
    INTO v_bad_money_col
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name IN (
      'clinician_profiles',
      'consultation_services',
      'clinician_service_assignments',
      'consultation_bookings',
      'membership_consultation_benefit_rules',
      'consultation_payments',
      'consultation_refunds',
      'clinician_settlement_ledger'
    )
    AND column_name LIKE '%\_paise' ESCAPE '\'
    AND data_type <> 'integer'
  LIMIT 1;

  IF v_bad_money_col.table_name IS NOT NULL THEN
    RAISE EXCEPTION 'Incompatible pre-existing column definition: %.% has type % (expected integer)',
      v_bad_money_col.table_name, v_bad_money_col.column_name, v_bad_money_col.data_type;
  END IF;

  -- 2. Verify care_clinics.legacy_clinic_id is TEXT matching clinic_registry.clinic_id
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'care_clinics'
      AND column_name = 'legacy_clinic_id'
      AND data_type = 'text'
  ) THEN
    RAISE EXCEPTION 'Incompatible pre-existing definition on public.care_clinics.legacy_clinic_id (expected text)';
  END IF;

  -- 3. Verify zero password columns exist on clinician_profiles or clinician_accounts
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name IN ('clinician_profiles', 'clinician_accounts')
      AND column_name ILIKE '%password%'
  ) THEN
    RAISE EXCEPTION 'Security violation: password column detected on clinician table';
  END IF;

  -- 4. Verify critical exclusion and integrity constraints by table, contype, AND pg_get_constraintdef()
  -- Never rely solely on constraint name existence!
  DECLARE
    v_rule RECORD;
    v_actual_def TEXT;
  BEGIN
    FOR v_rule IN
      SELECT *
      FROM (VALUES
        ('public.consultation_bookings', 'consultation_bookings_no_overlap_excl', 'x', 'gist'),
        ('public.consultation_bookings', 'consultation_bookings_no_overlap_excl', 'x', 'tstzrange(slot_start_at, slot_end_at'),
        ('public.clinician_availability_rules', 'clinician_availability_rules_no_overlap_excl', 'x', 'int4range(start_second_of_day, end_second_of_day'),
        ('public.consultation_bookings', 'consultation_bookings_confirmed_payment_guard_check', 'c', 'payment_status'),
        ('public.consultation_bookings', 'consultation_bookings_credit_consistency_check', 'c', 'credit_applied_id'),
        ('public.consultation_bookings', 'consultation_bookings_shared_records_require_consent_check', 'c', 'consent_shared_records'),
        ('public.clinician_profiles', 'clinician_profiles_publish_requires_verified_check', 'c', 'verification_status'),
        ('public.care_clinics', 'care_clinics_publish_requires_verified_check', 'c', 'verification_status'),
        ('public.membership_consultation_credit_ledger', 'credit_ledger_sign_check', 'c', 'related_ledger_id'),
        ('public.clinician_settlement_ledger', 'clinician_settlement_net_math_check', 'c', 'net_payable_paise')
      ) AS expected(rel_name, con_name, expected_contype, expected_substr)
    LOOP
      SELECT pg_get_constraintdef(c.oid)
        INTO v_actual_def
      FROM pg_constraint AS c
      WHERE c.conrelid = to_regclass(v_rule.rel_name)
        AND c.conname = v_rule.con_name
        AND c.contype = v_rule.expected_contype;

      IF v_actual_def IS NULL OR position(v_rule.expected_substr IN v_actual_def) = 0 THEN
        RAISE EXCEPTION 'Incompatible pre-existing constraint definition: %.% (contype=%, def=%)',
          v_rule.rel_name, v_rule.con_name, v_rule.expected_contype, COALESCE(v_actual_def, '<missing>');
      END IF;
    END LOOP;
  END;

  -- 5. Verify anon has ZERO privileges on clinician_blocked_slots and private tables
  IF EXISTS (
    SELECT 1
    FROM information_schema.role_table_grants
    WHERE table_schema = 'public'
      AND grantee = 'anon'
      AND table_name IN (
        'clinician_blocked_slots',
        'clinician_accounts',
        'clinician_verification_documents',
        'clinician_settlement_ledger',
        'care_audit_log',
        'consultation_notifications'
      )
  ) THEN
    RAISE EXCEPTION 'Security violation: anon privilege detected on restricted Care Network table';
  END IF;

  -- 6. Verify RLS is enabled on all 22 Phase 10 tables
  SELECT t.tbl
    INTO v_unprotected_table
  FROM unnest(ARRAY[
    'professional_categories', 'care_clinics', 'clinician_profiles',
    'clinician_accounts', 'clinician_verification_documents',
    'clinician_clinic_associations', 'consultation_services',
    'clinician_service_assignments', 'clinician_availability_rules',
    'clinician_blocked_slots', 'consultation_bookings',
    'booking_status_history', 'booking_clinical_notes',
    'booking_shared_documents', 'booking_shared_assessments',
    'membership_consultation_benefit_rules',
    'membership_consultation_credit_ledger', 'consultation_payments',
    'consultation_refunds', 'clinician_settlement_ledger',
    'consultation_notifications', 'care_audit_log'
  ]) AS t(tbl)
  LEFT JOIN pg_tables AS pgt
    ON pgt.schemaname = 'public'
   AND pgt.tablename = t.tbl
  WHERE pgt.rowsecurity IS DISTINCT FROM true
  LIMIT 1;

  IF v_unprotected_table IS NOT NULL THEN
    RAISE EXCEPTION 'RLS verification failed on public.%', v_unprotected_table;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
