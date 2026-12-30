create table if not exists scan_hits (
  id bigserial primary key,
  hit_key text not null,
  created_at timestamptz not null default now()
);

create index if not exists scan_hits_key_idx on scan_hits (hit_key, created_at);

alter table reminder_optins add column if not exists client_key text;
create index if not exists reminder_optins_client_idx on reminder_optins (client_key, created_at);

alter table perk_waitlist add column if not exists client_key text;
create index if not exists perk_waitlist_client_idx on perk_waitlist (client_key, created_at);
