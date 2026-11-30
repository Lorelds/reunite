-- R-19: a family closes a case. Closed cases (resolved or archived) leave the public
-- directory entirely, and the photo moves from the public bucket to a private one.

drop policy "published reports are public" on reports;
create policy "published reports are public" on reports
  for select using (status = 'published');

alter table reports add column resolved_at timestamptz;
-- Path inside the private report-originals bucket. Never granted to browsers.
alter table reports add column photo_private_path text;

insert into storage.buckets (id, name, public) values ('report-originals', 'report-originals', false)
  on conflict (id) do nothing;
