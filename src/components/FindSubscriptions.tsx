"use client";

import { useEffect, useMemo, useState } from "react";
import { formatShortDate, parseISODate } from "../lib/dates";
import { formatMoney } from "../lib/money";
import { pdfText } from "../lib/pdfText";
import { findRecurring, parseCsv, rowsFromText } from "../lib/statementScan";
import { appFetch } from "../lib/appClient";
import { apiBase } from "../lib/storage";
import type { FoundSubscription, ScanStatus } from "../lib/scanTypes";

const FULL_APP = "https://subscription-reminder.apps.grok.bot";

export function FindSubscriptions({ onTrack }: { onTrack: (finds: FoundSubscription[]) => void }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<ScanStatus>({ plaid: false, gmail: false, plaidMode: null });
  const [finds, setFinds] = useState<FoundSubscription[] | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState("");
  const staticCopy = apiBase() !== "";

  useEffect(() => {
    void fetch(`${apiBase()}/api/scan/status`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ScanStatus | null) => {
        if (data) setStatus({
          plaid: Boolean(data.plaid),
          gmail: Boolean(data.gmail),
          plaidMode: data.plaidMode === "sandbox" || data.plaidMode === "production" ? data.plaidMode : null,
        });
      })
      .catch(() => undefined);
    if (staticCopy) return;
    const scan = new URLSearchParams(window.location.search).get("scan");
    if (!scan || scan === "soon" || scan === "error") {
      if (scan === "error" || scan === "soon") {
        setOpen(true);
        setNote(scan === "soon"
          ? "Gmail is coming soon. Upload a statement now. The file stays on this device."
          : "Gmail scan did not finish. You can upload a statement instead.");
      }
      return;
    }
    void fetch(`${apiBase()}/api/scan/gmail/result?scan=${encodeURIComponent(scan)}`, { credentials: "same-origin" })
      .then((res) => res.json())
      .then((data: { finds?: FoundSubscription[] }) => showFinds(data.finds ?? []))
      .catch(() => {
        setOpen(true);
        setNote("Could not load the Gmail results.");
      });
  }, [staticCopy]);

  const selected = useMemo(
    () => (finds ?? []).filter((find) => checked[find.id] !== false),
    [finds, checked],
  );
  const monthly = selected.reduce((sum, find) => sum + monthlyPrice(find), 0);

  function showFinds(next: FoundSubscription[]) {
    setFinds(next);
    setChecked(Object.fromEntries(next.map((find) => [find.id, true])));
    setOpen(true);
    setNote(next.length ? "" : "No repeating subscriptions showed up in that file.");
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setNote("Reading the statement on this device…");
    try {
      const text = file.name.toLowerCase().endsWith(".pdf") ? await pdfText(file) : await file.text();
      const rows = file.name.toLowerCase().endsWith(".pdf") ? rowsFromText(text) : parseCsv(text);
      showFinds(findRecurring(rows));
    } catch {
      setNote("That file could not be read. Try a CSV or PDF statement.");
    }
  }

  async function connectBank() {
    setNote("Opening the bank connection…");
    try {
      const res = await appFetch("/api/scan/plaid/link", { method: "POST" });
      const data = (await res.json()) as { linkToken?: string; error?: string };
      if (!data.linkToken) throw new Error(data.error || "Coming soon");
      await loadPlaid();
      const plaid = (window as unknown as { Plaid?: { create: (config: Record<string, unknown>) => { open: () => void } } }).Plaid;
      if (!plaid) throw new Error("Bank connection could not open.");
      plaid.create({
        token: data.linkToken,
        onSuccess: async (publicToken: string) => {
          const scan = await appFetch("/api/scan/plaid/exchange", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ publicToken }),
          });
          const result = (await scan.json()) as { finds?: FoundSubscription[]; disconnected?: boolean; error?: string };
          if (!scan.ok) throw new Error(result.error || "Bank scan failed");
          showFinds(result.finds ?? []);
          setNote(result.disconnected ? "Bank disconnected after the scan." : "The bank scan finished, but the bank link may still be connected.");
        },
      }).open();
      setNote("");
    } catch {
      setNote("Bank connection is not available yet. Upload a statement instead.");
    }
  }

  return (
    <section className="card" id="find">
      <button className="btn yellow wide" type="button" onClick={() => { setOpen(true); setFinds(null); setNote(""); }}>
        Find my subscriptions
      </button>
      {open ? (
        <div className="scan-panel">
          {finds ? (
            <>
              <h2>Here is what turned up</h2>
              <p className="muted">Track all is already checked. Uncheck anything you do not want.</p>
              {finds.map((find) => (
                <label className="scan-row" key={find.id}>
                  <input
                    type="checkbox"
                    checked={checked[find.id] !== false}
                    onChange={(event) => setChecked({ ...checked, [find.id]: event.target.checked })}
                  />
                  <span>
                    <strong>{find.name}</strong>
                    <span className="small muted">
                      {find.price == null ? "Price was not in the data" : formatMoney(find.price)}
                      {find.cycle ? ` · ${find.cycle}` : ""}
                      {find.trialEnd ? ` · trial ends ${showDate(find.trialEnd)}` : ""}
                      {find.nextCharge ? ` · next charge ${showDate(find.nextCharge)}` : ""}
                      {` · ${find.confidence} confidence`}
                    </span>
                  </span>
                </label>
              ))}
              {monthly > 0 ? <p className="encourage">That is about {formatMoney(monthly)} a month you can keep an eye on.</p> : null}
              <button className="btn primary wide" type="button" onClick={() => { onTrack(selected); setOpen(false); }}>
                Track all
              </button>
              <button className="btn wide" type="button" onClick={() => {
                const scan = new URLSearchParams(window.location.search).get("scan");
                if (scan) void fetch(`${apiBase()}/api/scan/gmail/result`, { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ scan }) });
                setFinds(null);
                setOpen(false);
              }}>
                Disconnect and delete
              </button>
            </>
          ) : (
            <>
              <h2>Find my subscriptions</h2>
              <p className="muted">One tap. No passwords typed into Subscription Reminder.</p>
              {!staticCopy && !status.plaid && !status.gmail ? (
                <p className="small muted">Bank and Gmail are coming soon. Upload a statement now. The file stays on this device.</p>
              ) : null}
              {!staticCopy && status.plaid && status.plaidMode === "sandbox" ? (
                <p className="small muted">Bank scan is in test mode. Real banks cannot connect yet.</p>
              ) : null}
              {status.gmail ? (
                <p className="small muted">Gmail is in Testing mode. Only approved test users can connect until Google verifies the app.</p>
              ) : null}
              {!staticCopy && status.plaid && !status.gmail ? (
                <p className="small muted">Gmail is coming soon. Upload a statement now. The file stays on this device.</p>
              ) : null}
              {staticCopy ? (
                <p><a className="btn wide" href={FULL_APP}>Open the full app for bank and Gmail</a></p>
              ) : (
                <>
                  <button className="btn wide" type="button" disabled={!status.plaid} onClick={() => void connectBank()}>
                    {status.plaid ? (status.plaidMode === "sandbox" ? "Connect bank · Test mode" : "Connect bank") : "Connect bank · Coming soon"}
                  </button>
                  {status.gmail ? (
                    <a className="btn wide" href={`${apiBase()}/api/scan/gmail/start`}>Connect Gmail · Test access</a>
                  ) : (
                    <button className="btn wide" type="button" disabled>Connect Gmail · Coming soon</button>
                  )}
                </>
              )}
              <label className="btn wide scan-upload">
                Upload a statement
                <input type="file" accept=".csv,.pdf,text/csv,application/pdf" onChange={(event) => void onFile(event.target.files?.[0])} />
              </label>
              <p className="small muted">This file never leaves your device. Subscription Reminder reads it in this browser only.</p>
              {note ? <p className="small" role="status">{note}</p> : null}
              <button className="btn wide" type="button" onClick={() => setOpen(false)}>Close</button>
            </>
          )}
          {finds && note ? <p className="small" role="status">{note}</p> : null}
        </div>
      ) : null}
    </section>
  );
}

async function loadPlaid(): Promise<void> {
  if ((window as unknown as { Plaid?: unknown }).Plaid) return;
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.plaid.com/link/v2/stable/link-initialize.js";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Plaid Link failed"));
    document.body.appendChild(script);
  });
}

export function scanDate(find: FoundSubscription): string | null {
  return find.trialEnd || find.nextCharge;
}

function showDate(value: string): string {
  const parsed = parseISODate(value);
  return parsed ? formatShortDate(parsed) : value;
}

function monthlyPrice(find: FoundSubscription): number {
  if (find.price == null) return 0;
  if (find.cycle === "yearly") return find.price / 12;
  if (find.cycle === "weekly") return (find.price * 52) / 12;
  return find.price;
}
