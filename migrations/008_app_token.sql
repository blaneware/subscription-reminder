create table if not exists app_keys (
  id text primary key,
  secret text not null,
  created_at timestamptz not null default now()
);

create table if not exists app_challenges (
  nonce text primary key,
  used_at timestamptz not null default now()
);
