import { sql } from "./db";
import { mailReady, sendMail } from "./mail";
import { oneClickUnsubscribeUrl, reminderText, unsubscribeUrl } from "./reminderCopy";

type DueRow = {
  id: string;
  email: string;
  service_name: string;
  charge_date: string;
  unsubscribe_token: string;
  days: number;
};

export async function dispatchReminders(): Promise<{ email: number }> {
  const today = `(now() at time zone 'America/Chicago')::date`;
  const due = await sql<DueRow>(
    `select id, email, service_name, charge_date::text, unsubscribe_token,
            (charge_date - ${today}) as days
     from reminder_optins
     where confirmed_at is not null
       and unsubscribed_at is null
       and (charge_date - ${today}) in (1, 3)
       and (
         ((charge_date - ${today}) = 3 and sent_3d_at is null) or
         ((charge_date - ${today}) = 1 and sent_1d_at is null)
       )
     limit 40`,
  );
  let email = 0;
  for (const row of due) {
    if (!mailReady()) continue;
    const pageUnsub = unsubscribeUrl(row.unsubscribe_token);
    const headerUnsub = oneClickUnsubscribeUrl(row.unsubscribe_token);
    try {
      await sendMail({
        to: row.email,
        subject: `${row.service_name} charges in ${row.days} day${row.days === 1 ? "" : "s"}`,
        text: reminderText(row.service_name, row.charge_date, row.days, pageUnsub),
        unsubscribeUrl: headerUnsub,
      });
      email += 1;
    } catch {
      continue;
    }
    if (row.days === 3) await sql("update reminder_optins set sent_3d_at = now() where id = $1", [row.id]);
    if (row.days === 1) await sql("update reminder_optins set sent_1d_at = now() where id = $1", [row.id]);
  }
  return { email };
}
