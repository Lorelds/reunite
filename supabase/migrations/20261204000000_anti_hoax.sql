-- R-21: moderators act on hoax flags and block repeat offenders by account and phone.
alter table hoax_flags add column resolved_at timestamptz;
alter table hoax_flags add column resolution text check (resolution in ('dismissed', 'taken_down'));

alter table reports add column taken_down_as_hoax boolean not null default false;

create type block_kind as enum ('user', 'phone');

create table blocklist (
  id uuid primary key default gen_random_uuid(),
  kind block_kind not null,
  -- user: auth user id; phone: digits starting with 62
  value text not null,
  label text,
  reason text not null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (kind, value)
);

-- Read and written by the server only.
alter table blocklist enable row level security;
