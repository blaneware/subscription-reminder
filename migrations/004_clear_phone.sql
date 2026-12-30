update reminder_optins
set phone = null,
    sms_opt_in_at = null,
    sms_stopped_at = null
where phone is not null
   or sms_opt_in_at is not null
   or sms_stopped_at is not null;
