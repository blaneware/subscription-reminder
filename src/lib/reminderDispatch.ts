import { sql } from "./db";
import { mailReady, sendMail } from "./mail";
import { oneClickUnsubscribeUrl, reminderText, unsubscribeUrl } from "./reminderCopy";

type DueRow = {
  id: string;
  email: string;
  service_name: string;
  charge_date: string;
  unsubscribe_token: string;
  reminder_kind: string;
  days: number;
};

export async function dispatchReminders(): Promise<{ email: number }> {
  const today = `(now() at time zone 'America/Chicago')::date`;
  const due = await sql<DueRow>(
    `select id, email, service_name, charge_date::text, unsubscribe_token,
            coalesce(reminder_kind, 'charge') as reminder_kind,
            (charge_date - ${today}) as days
     from reminder_optins
     where confirmed_at is not null
       and unsubscribed_at is null
       and (
         (
           coalesce(reminder_kind, 'charge') = 'bonus'
           and (charge_date - ${today}) in (30, 14, 3)
           and (
             ((charge_date - ${today}) = 30 and sent_30d_at is null) or
             ((charge_date - ${today}) = 14 and sent_14d_at is null) or
             ((charge_date - ${today}) = 3 and sent_3d_at is null)
           )
         )
         or
         (
           coalesce(reminder_kind, 'charge') <> 'bonus'
           and (charge_date - ${today}) in (1, 3)
           and (
             ((charge_date - ${today}) = 3 and sent_3d_at is null) or
             ((charge_date - ${today}) = 1 and sent_1d_at is null)
           )
         )
       )
     limit 40`,
  );
  let email = 0;
  for (const row of due) {
    if (!mailReady()) continue;
    const pageUnsub = unsubscribeUrl(row.unsubscribe_token);
    const headerUnsub = oneClickUnsubscribeUrl(row.unsubscribe_token);
    const bonus = row.reminder_kind === "bonus";
    try {
      await sendMail({
        to: row.email,
        subject: bonus
          ? `${row.service_name} spend deadline in ${row.days} day${row.days === 1 ? "" : "s"}`
          : `${row.service_name} charges in ${row.days} day${row.days === 1 ? "" : "s"}`,
        text: reminderText(row.service_name, row.charge_date, row.days, pageUnsub, bonus ? "bonus" : "charge"),
        unsubscribeUrl: headerUnsub,
      });
      email += 1;
    } catch {
      continue;
    }
    if (row.days === 30) await sql("update reminder_optins set sent_30d_at = now() where id = $1", [row.id]);
    if (row.days === 14) await sql("update reminder_optins set sent_14d_at = now() where id = $1", [row.id]);
    if (row.days === 3) await sql("update reminder_optins set sent_3d_at = now() where id = $1", [row.id]);
    if (row.days === 1) await sql("update reminder_optins set sent_1d_at = now() where id = $1", [row.id]);
  }
  return { email };
}
