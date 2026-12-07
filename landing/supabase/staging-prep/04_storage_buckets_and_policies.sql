-- Phase 8C.1 — Migration D: Storage Buckets & Access Policies (Clinic & Reports)
-- Target: sora-staging (ivkxtuoaxbcerrckbwwt)

-- Public bucket for clinic white-label logos
INSERT INTO storage.buckets (id, name, public)
VALUES ('logos', 'logos', true)
ON CONFLICT (id) DO NOTHING;

-- Private bucket for generated assessment PDF reports (service-role / signed URLs only)
INSERT INTO storage.buckets (id, name, public)
VALUES ('reports', 'reports', false)
ON CONFLICT (id) DO NOTHING;

-- Public read access for clinic logos; uploads/deletes remain service-role only
DROP POLICY IF EXISTS "Public read clinic logos" ON storage.objects;
CREATE POLICY "Public read clinic logos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'logos');

-- No anon/authenticated policies for 'reports' bucket:
-- patient PDF reports are private and accessed only server-side via service role.
