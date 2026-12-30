import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { canonicalUrl, withBase } from "../../../lib/paths";
import { LAST_CHECKED, SERVICES, serviceById } from "../../../lib/services";

export function generateStaticParams() {
  return SERVICES.map((service) => ({ slug: service.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const service = serviceById(slug);
  return {
    title: service ? `How to cancel ${service.name} before your free trial ends` : "Subscription Reminder",
    alternates: { canonical: canonicalUrl(`/cancel/${slug}`) },
  };
}

export default async function CancelServicePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const service = serviceById(slug);
  if (!service) notFound();
  return (
    <main className="wrap">
      <p className="kicker">Subscription Reminder</p>
      <h1>How to cancel {service.name} before your free trial ends</h1>
      <div className="card">
        <p>{service.verifiedFact}</p>
        <p>{service.note}</p>
        <p>This page does not guess the trial length, the end date, or the price after the promo. Confirm those on your signup screen.</p>
        <p>
          <a className="btn primary" href={service.cancelUrl} target="_blank" rel="noreferrer">
            {service.cancelLabel}
          </a>
        </p>
        <p>
          <a className="btn yellow" href={`${withBase("/")}?service=${service.id}`}>Set a reminder</a>
        </p>
        <p className="small muted">Last checked: {LAST_CHECKED}</p>
        <p className="small">If Apple, Google Play, Roku, or PayPal bills you, cancel with them. Deleting the app does not cancel the charge.</p>
      </div>
      <p><a href={withBase("/cancel")}>All cancel pages</a> · <a href={withBase("/")}>Subscription Reminder</a></p>
    </main>
  );
}
