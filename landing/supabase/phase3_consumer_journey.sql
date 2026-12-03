-- Phase 3: Consumer Accounts & Private Digital Fertility Journey Schema
-- Target: sora-staging (DO NOT execute against production without explicit approval)
-- Completely isolated from clinic_registry, assessments, leads, and sora_packages.

-- 1. Consumer Profiles (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.consumer_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  locale TEXT NOT NULL DEFAULT 'en-IN',
  consent_accepted_at TIMESTAMPTZ,
  deletion_requested_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Cycle Records
CREATE TABLE IF NOT EXISTS public.cycle_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period_start DATE NOT NULL,
  period_end DATE,
  flow_intensity TEXT CHECK (flow_intensity IS NULL OR flow_intensity IN ('light', 'moderate', 'heavy', 'spotting')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT cycle_records_dates_check CHECK (period_end IS NULL OR period_end >= period_start)
);

CREATE INDEX IF NOT EXISTS cycle_records_user_start_idx ON public.cycle_records(user_id, period_start DESC);

-- 3. Daily Journal Entries
CREATE TABLE IF NOT EXISTS public.daily_journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_date DATE NOT NULL,
  symptoms JSONB NOT NULL DEFAULT '[]'::jsonb,
  mood TEXT,
  energy_level INTEGER CHECK (energy_level IS NULL OR (energy_level >= 1 AND energy_level <= 5)),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, entry_date)
);

CREATE INDEX IF NOT EXISTS daily_journal_user_date_idx ON public.daily_journal_entries(user_id, entry_date DESC);

-- 4. Medication Records (user-entered personal log only; not a prescription)
CREATE TABLE IF NOT EXISTS public.medication_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  medication_name TEXT NOT NULL,
  dosage_text TEXT,
  schedule_notes TEXT,
  start_date DATE NOT NULL,
  end_date DATE,
  reminder_enabled BOOLEAN NOT NULL DEFAULT false,
  reminder_time TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT medication_records_dates_check CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS medication_records_user_status_idx ON public.medication_records(user_id, status, start_date DESC);

-- 5. Health Documents (Private Document Vault metadata)
CREATE TABLE IF NOT EXISTS public.health_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_bucket TEXT NOT NULL DEFAULT 'consumer-health-docs',
  storage_object_path TEXT UNIQUE NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 10485760),
  document_type TEXT NOT NULL DEFAULT 'lab_report' CHECK (
    document_type IN ('lab_report', 'ultrasound', 'prescription', 'consultation_note', 'other')
  ),
  document_date DATE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS health_documents_user_created_idx ON public.health_documents(user_id, created_at DESC);

-- 6. Consumer Appointments
CREATE TABLE IF NOT EXISTS public.consumer_appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  appointment_at TIMESTAMPTZ NOT NULL,
  doctor_or_clinic TEXT NOT NULL,
  location_or_link TEXT,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS consumer_appointments_user_at_idx ON public.consumer_appointments(user_id, appointment_at DESC);

-- 7. Link nullable Phase 2 commerce user_id columns to auth.users(id) safely
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'consumer_orders'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'consumer_orders_user_id_fkey'
  ) THEN
    ALTER TABLE public.consumer_orders
      ADD CONSTRAINT consumer_orders_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'consumer_entitlements'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'consumer_entitlements_user_id_fkey'
  ) THEN
    ALTER TABLE public.consumer_entitlements
      ADD CONSTRAINT consumer_entitlements_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 8. Enable Row Level Security & Restrict Privileges
ALTER TABLE public.consumer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cycle_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medication_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.health_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consumer_appointments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.consumer_profiles, public.cycle_records,
  public.daily_journal_entries, public.medication_records,
  public.health_documents, public.consumer_appointments
  FROM PUBLIC, anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.consumer_profiles, public.cycle_records,
  public.daily_journal_entries, public.medication_records,
  public.health_documents, public.consumer_appointments
  TO authenticated;

GRANT ALL ON public.consumer_profiles, public.cycle_records,
  public.daily_journal_entries, public.medication_records,
  public.health_documents, public.consumer_appointments
  TO service_role;

-- 9. Strict Owner-Only RLS Policies (auth.uid() = user_id)
DROP POLICY IF EXISTS "Users manage own profile" ON public.consumer_profiles;
CREATE POLICY "Users manage own profile" ON public.consumer_profiles
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own cycle records" ON public.cycle_records;
CREATE POLICY "Users manage own cycle records" ON public.cycle_records
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own journal entries" ON public.daily_journal_entries;
CREATE POLICY "Users manage own journal entries" ON public.daily_journal_entries
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own medication records" ON public.medication_records;
CREATE POLICY "Users manage own medication records" ON public.medication_records
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own health documents" ON public.health_documents;
CREATE POLICY "Users manage own health documents" ON public.health_documents
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own appointments" ON public.consumer_appointments;
CREATE POLICY "Users manage own appointments" ON public.consumer_appointments
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 10. Private Storage Bucket for Consumer Health Documents
INSERT INTO storage.buckets (id, name, public)
VALUES ('consumer-health-docs', 'consumer-health-docs', false)
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS "Users view own health doc objects" ON storage.objects;
CREATE POLICY "Users view own health doc objects" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'consumer-health-docs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users upload own health doc objects" ON storage.objects;
CREATE POLICY "Users upload own health doc objects" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'consumer-health-docs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users delete own health doc objects" ON storage.objects;
CREATE POLICY "Users delete own health doc objects" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'consumer-health-docs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

NOTIFY pgrst, 'reload schema';
