alter table reminder_optins add column if not exists phone text;
alter table reminder_optins add column if not exists confirm_token text;
alter table reminder_optins add column if not exists confirmed_at timestamptz;
alter table reminder_optins add column if not exists sms_opt_in_at timestamptz;
alter table reminder_optins add column if not exists sms_stopped_at timestamptz;
alter table reminder_optins add column if not exists sent_3d_at timestamptz;
alter table reminder_optins add column if not exists sent_1d_at timestamptz;

create unique index if not exists reminder_optins_confirm_idx
  on reminder_optins (confirm_token)
  where confirm_token is not null;

create index if not exists reminder_optins_phone_idx on reminder_optins (phone);
