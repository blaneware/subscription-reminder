import type { Metadata } from "next";
import { canonicalUrl, withBase } from "../../lib/paths";

export const metadata: Metadata = {
  alternates: { canonical: canonicalUrl("/cancel") },
};
import { LAST_CHECKED, SERVICES } from "../../lib/services";

export default function CancelIndexPage() {
  return (
    <main className="wrap">
      <p className="kicker">Subscription Reminder</p>
      <h1>Cancel before the trial ends</h1>
      <p className="lede">Official cancel and manage pages, checked {LAST_CHECKED}. Trial lengths change, so confirm the date on your signup screen.</p>
      <div className="card">
        {SERVICES.map((service) => (
          <p key={service.id}>
            <a href={withBase(`/cancel/${service.id}`)}>How to cancel {service.name} before your free trial ends</a>
          </p>
        ))}
      </div>
      <p><a href={withBase("/")}>Back to Subscription Reminder</a></p>
    </main>
  );
}
