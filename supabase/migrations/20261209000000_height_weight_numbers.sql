-- Height and weight as numbers instead of one free-text field ("170 cm / ± 68 kg").
-- The old column stays until the copied values have been checked; a later migration drops it.
alter table reports add column height_cm smallint check (height_cm between 30 and 250);
alter table reports add column weight_kg smallint check (weight_kg between 2 and 300);

-- Copy what can be read from the old text; anything unclear or out of range stays empty.
with parsed as (
  select id,
    substring(height_weight from '(\d{2,3})\s*cm')::int as h,
    substring(height_weight from '(\d{1,3})\s*kg')::int as w
  from reports
  where height_weight is not null
)
update reports r set
  height_cm = case when p.h between 30 and 250 then p.h end,
  weight_kg = case when p.w between 2 and 300 then p.w end
from parsed p
where p.id = r.id;

-- Public columns are granted one by one (R-11).
grant select (height_cm, weight_kg) on reports to anon, authenticated;
