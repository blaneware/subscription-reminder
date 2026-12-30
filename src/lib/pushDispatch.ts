import { sendNotification, setVapidDetails } from "web-push";
import { sql } from "./db";
import { getVapidKeys } from "./push";
import { pushEndpointIsSafe } from "./pushEndpoint";

const VAPID_SUBJECT = "https://blaneware.github.io/subscription-reminder/";

export async function dispatchDue(endpoint?: string): Promise<number> {
  const keys = await getVapidKeys();
  setVapidDetails(VAPID_SUBJECT, keys.publicKey, keys.privateKey);
  const today = `(now() at time zone 'America/Chicago')::date`;
  const due = await sql<{
    id: string;
    service_name: string;
    charge_date: string;
    amount_label: string;
    reminder_kind: string;
    endpoint: string;
    p256dh: string;
    auth: string;
    days: number;
  }>(
    `select r.id, r.service_name, r.charge_date::text, r.amount_label,
            coalesce(r.reminder_kind, 'charge') as reminder_kind,
            s.endpoint, s.p256dh, s.auth,
            (r.charge_date - ${today}) as days
     from push_reminders r
     join push_subscriptions s on s.id = r.subscription_id
     where (
         (
           coalesce(r.reminder_kind, 'charge') = 'bonus'
           and (r.charge_date - ${today}) in (30, 14, 3)
           and (
             ((r.charge_date - ${today}) = 30 and r.sent_30d_at is null) or
             ((r.charge_date - ${today}) = 14 and r.sent_14d_at is null) or
             ((r.charge_date - ${today}) = 3 and r.sent_3d_at is null)
           )
         )
         or
         (
           coalesce(r.reminder_kind, 'charge') <> 'bonus'
           and (r.charge_date - ${today}) in (1, 3)
           and (
             ((r.charge_date - ${today}) = 3 and r.sent_3d_at is null) or
             ((r.charge_date - ${today}) = 1 and r.sent_1d_at is null)
           )
         )
       )
       and ($1::text is null or s.endpoint = $1)
     limit 50`,
    [endpoint ?? null],
  );
  let sent = 0;
  for (const row of due) {
    if (!(await pushEndpointIsSafe(row.endpoint))) continue;
    try {
      await sendNotification(
        { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
        JSON.stringify({
          title: "Subscription Reminder",
          body:
            row.reminder_kind === "bonus"
              ? `${row.service_name} spend deadline in ${row.days} day${row.days === 1 ? "" : "s"} · ${row.amount_label}`
              : `${row.service_name} charges in ${row.days} day${row.days === 1 ? "" : "s"} · ${row.amount_label}`,
        }),
        { TTL: 60 * 60 * 24, urgency: "high" },
      );
      if (row.days === 30) await sql("update push_reminders set sent_30d_at = now() where id = $1", [row.id]);
      if (row.days === 14) await sql("update push_reminders set sent_14d_at = now() where id = $1", [row.id]);
      if (row.days === 3) await sql("update push_reminders set sent_3d_at = now() where id = $1", [row.id]);
      if (row.days === 1) await sql("update push_reminders set sent_1d_at = now() where id = $1", [row.id]);
      sent += 1;
    } catch (error) {
      const status = typeof error === "object" && error && "statusCode" in error ? Number(error.statusCode) : 0;
      if (status === 404 || status === 410) {
        await sql("delete from push_reminders where subscription_id in (select id from push_subscriptions where endpoint = $1)", [row.endpoint]);
        await sql("delete from push_subscriptions where endpoint = $1", [row.endpoint]);
      }
    }
  }
  return sent;
}
