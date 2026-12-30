create table if not exists push_keys (
  id text primary key,
  public_key text not null,
  private_key text not null,
  created_at timestamptz not null default now()
);

create table if not exists push_subscriptions (
  id text primary key,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create table if not exists push_reminders (
  id text primary key,
  subscription_id text not null,
  service_name text not null,
  charge_date date not null,
  amount_label text not null,
  sent_3d_at timestamptz,
  sent_1d_at timestamptz,
  created_at timestamptz not null default now()
);
