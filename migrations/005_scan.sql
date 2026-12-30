create table if not exists scan_sessions (
  id text primary key,
  kind text not null,
  secret text,
  created_at timestamptz not null default now()
);

create table if not exists scan_finds (
  id text primary key,
  session_id text not null,
  service_id text,
  name text not null,
  price numeric,
  cycle text,
  next_charge date,
  trial_end date,
  confidence text not null,
  source text not null,
  created_at timestamptz not null default now()
);
