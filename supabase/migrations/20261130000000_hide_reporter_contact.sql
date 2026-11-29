-- R-11: the reporter's phone number and KTP file path must never reach browsers.
-- Row level security filters rows, not columns, so a published report exposed
-- contact_phone and ktp_path to anyone holding the public anon key.
-- Browsers keep SELECT on every other column; the server reads these two
-- with the service role (admin queue, "Laporan Saya"), which grants do not limit.

revoke select on table public.reports from anon, authenticated;

grant select (
  id, case_code, kind, status, reporter_id, full_name, age, age_range, gender,
  nationality, event_at, city, address, features, height_weight, hair, clothing,
  chronology, condition, shelter_name, shelter_address, reporter_name,
  reporter_relation, photo_url, face_blur, consent_at, reject_reason,
  created_at, published_at, archived_at
) on table public.reports to anon, authenticated;
