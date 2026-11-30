-- R-20: when the family confirms a reunion and names the finder, the bounty becomes a
-- claim the finder completes with bank details; an admin transfers it and marks it paid.
create type claim_status as enum ('awaiting_details', 'submitted', 'paid', 'cancelled');

create table reward_claims (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null unique references reports (id) on delete cascade,
  finder_id uuid not null references auth.users (id) on delete cascade,
  sighting_id uuid references sightings (id) on delete set null,
  amount_idr bigint not null check (amount_idr > 0),
  status claim_status not null default 'awaiting_details',
  bank_name text,
  account_number text,
  account_name text,
  created_at timestamptz not null default now(),
  submitted_at timestamptz,
  paid_at timestamptz
);

alter table reward_claims enable row level security;
-- Bank details are written and read on the server only; finders may see their own claims.
create policy "finders see their own claims" on reward_claims
  for select to authenticated using (finder_id = auth.uid());
