import type { Metadata } from "next";
import { canonicalUrl, withBase } from "../../lib/paths";

export const metadata: Metadata = {
  alternates: { canonical: canonicalUrl("/privacy") },
};

export default function PrivacyPage() {
  return (
    <main className="wrap">
      <p className="kicker">Subscription Reminder</p>
      <h1>Privacy note</h1>
      <div className="card">
        <p>Your list stays in this browser. There is no Subscription Reminder account.</p>
        <p>If you ask for an email reminder, we store only the email, item name, charge or deadline date, and whether the reminder is for a charge or a card-bonus deadline. We also keep a confirmation token and an unsubscribe token so the reminder can be confirmed and stopped. Charge reminders go out 3 days and 1 day before the charge. Card-bonus reminders go out 30 days, 14 days, and 3 days before the spend deadline. Every email includes an unsubscribe link. Reminders start only after you confirm the email.</p>
        <p>If you turn on app alerts, we store the browser push subscription plus the service name, charge or deadline date, amount label, and reminder type needed to send that alert. Charge alerts go out 3 days and 1 day before the charge. Card-bonus alerts go out 30 days, 14 days, and 3 days before the spend deadline. On iPhone, alerts work only after Subscription Reminder is added to the Home Screen. Calendar files stay on your phone and do not need this.</p>
        <p>Find my subscriptions can read a statement in this browser only. That file is not uploaded. Bank login stays with Plaid, and Gmail login stays with Google. We never ask for those passwords. A scan keeps only the service, price, billing cycle, next charge date, and trial end, and you can disconnect and delete that scan.</p>
        <p>Invite counts use a random code. We do not ask for card numbers, bank logins, or passwords. We do not sell data.</p>
        <p>You can export or delete your list from the app. Clearing this browser's storage removes the list from this phone.</p>
        <p><a href={withBase("/")}>Back to Subscription Reminder</a></p>
      </div>
    </main>
  );
}
