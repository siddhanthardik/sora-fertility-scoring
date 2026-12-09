-- Phase 7: Consumer Profile Email Synchronisation (Additive Migration)
-- Target: Review before running against staging/production. DO NOT execute automatically.
-- Canonical source of truth remains auth.users.email.
-- public.consumer_profiles.email is a synchronised read/display copy for customer management.

-- 1. Add email column to public.consumer_profiles if not present
ALTER TABLE public.consumer_profiles
  ADD COLUMN IF NOT EXISTS email TEXT;

CREATE INDEX IF NOT EXISTS consumer_profiles_email_idx
  ON public.consumer_profiles (LOWER(email));

-- 2. Backfill existing consumer_profiles rows from auth.users (preserving display_name, timezone, locale, consent_accepted_at)
UPDATE public.consumer_profiles AS cp
SET
  email = u.email,
  updated_at = NOW()
FROM auth.users AS u
WHERE cp.user_id = u.id
  AND cp.email IS DISTINCT FROM u.email;

-- Also ensure any existing auth.users without a consumer_profiles row get one safely
INSERT INTO public.consumer_profiles (user_id, email, display_name, created_at, updated_at)
SELECT
  u.id,
  u.email,
  NULLIF(BTRIM(u.raw_user_meta_data->>'display_name'), ''),
  COALESCE(u.created_at, NOW()),
  NOW()
FROM auth.users AS u
ON CONFLICT (user_id) DO UPDATE
SET
  email = EXCLUDED.email,
  display_name = COALESCE(public.consumer_profiles.display_name, EXCLUDED.display_name),
  updated_at = NOW();

-- 3. Trigger function to synchronise email on auth.users INSERT or email/metadata UPDATE
CREATE OR REPLACE FUNCTION public.sync_consumer_profile_from_auth()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.consumer_profiles (
    user_id,
    email,
    display_name,
    created_at,
    updated_at
  )
  VALUES (
    NEW.id,
    NEW.email,
    NULLIF(BTRIM(NEW.raw_user_meta_data->>'display_name'), ''),
    NOW(),
    NOW()
  )
  ON CONFLICT (user_id) DO UPDATE
  SET
    email = EXCLUDED.email,
    display_name = COALESCE(public.consumer_profiles.display_name, EXCLUDED.display_name),
    updated_at = NOW();

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_consumer_profile_from_auth() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_sync_consumer_profile_from_auth ON auth.users;
CREATE TRIGGER trg_sync_consumer_profile_from_auth
  AFTER INSERT OR UPDATE OF email, raw_user_meta_data ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_consumer_profile_from_auth();

-- 4. Prevent authenticated clients from spoofing or overwriting consumer_profiles.email directly
CREATE OR REPLACE FUNCTION public.protect_consumer_profile_email()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  canonical_email TEXT;
BEGIN
  IF current_user = 'authenticated' THEN
    SELECT email INTO canonical_email
    FROM auth.users
    WHERE id = NEW.user_id;

    NEW.email := canonical_email;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_consumer_profile_email() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_protect_consumer_profile_email ON public.consumer_profiles;
CREATE TRIGGER trg_protect_consumer_profile_email
  BEFORE INSERT OR UPDATE ON public.consumer_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_consumer_profile_email();

-- 5. Preserve existing owner-only RLS policies (explicitly re-asserted)
ALTER TABLE public.consumer_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own profile" ON public.consumer_profiles;
CREATE POLICY "Users manage own profile" ON public.consumer_profiles
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

NOTIFY pgrst, 'reload schema';
