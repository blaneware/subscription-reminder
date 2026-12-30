create table if not exists reminder_optins (
  id text primary key,
  email text not null,
  service_name text not null,
  charge_date date not null,
  unsubscribe_token text not null unique,
  created_at timestamptz not null default now(),
  unsubscribed_at timestamptz,
  reminder_sent_at timestamptz
);

create index if not exists reminder_optins_email_idx on reminder_optins (email);
create index if not exists reminder_optins_charge_idx on reminder_optins (charge_date);

create table if not exists invite_codes (
  code text primary key,
  help_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists invite_visits (
  code text not null,
  visitor_id text not null,
  created_at timestamptz not null default now(),
  primary key (code, visitor_id)
);

create table if not exists perk_waitlist (
  id text primary key,
  email text,
  badge_level text,
  invite_count integer not null default 0,
  created_at timestamptz not null default now()
);
