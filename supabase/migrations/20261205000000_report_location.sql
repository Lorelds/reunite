-- R-23: the exact spot, dropped as a pin by the reporter. Public like the address.
alter table reports add column lat double precision check (lat between -90 and 90);
alter table reports add column lng double precision check (lng between -180 and 180);
alter table reports add constraint lat_lng_together check ((lat is null) = (lng is null));

grant select (lat, lng) on table public.reports to anon, authenticated;
