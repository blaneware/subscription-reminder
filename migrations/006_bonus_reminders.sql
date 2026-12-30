alter table reminder_optins add column if not exists reminder_kind text not null default 'charge';
alter table reminder_optins add column if not exists sent_30d_at timestamptz;
alter table reminder_optins add column if not exists sent_14d_at timestamptz;

alter table push_reminders add column if not exists reminder_kind text not null default 'charge';
alter table push_reminders add column if not exists sent_30d_at timestamptz;
alter table push_reminders add column if not exists sent_14d_at timestamptz;
