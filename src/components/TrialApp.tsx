"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { HERO_INTRO, PAIN_POINTS, TAGLINE, TAGLINE_SUB } from "../lib/brand";
import { badgeProgress, earnedBadges } from "../lib/badges";
import { encourage, milestoneLine, pickLine, statusBanner } from "../lib/copy";
import { formatLongDate, formatShortDate, parseISODate, todayLocal, toISODate, diffDays } from "../lib/dates";
import { downloadIcs } from "../lib/ics";
import { chargeDateOf, costBreakdown, formatMoney, totals } from "../lib/money";
import { FALLBACKS, LAST_CHECKED, SERVICES, serviceById } from "../lib/services";
import { renderShareCard } from "../lib/shareCard";
import { needsHomeScreenForAlerts } from "../lib/install";
import { withBase } from "../lib/paths";
import { FindSubscriptions, scanDate } from "./FindSubscriptions";
import { ThemeToggle } from "./ThemeToggle";
import { XHandle } from "./XHandle";
import { cancelUrlFor } from "../lib/serviceMatch";
import type { FoundSubscription } from "../lib/scanTypes";
import { appFetch } from "../lib/appClient";
import { apiBase, exportList, importList, loadState, randomCode, saveState } from "../lib/storage";
import { reminderKindOf, type AlarmItem, type AppState, type BillingCycle, type LengthUnit, type PromoKind } from "../lib/types";

type Draft = {
  serviceId: string | null;
  name: string;
  kind: PromoKind;
  startDate: string;
  mode: "length" | "exact";
  lengthValue: string;
  lengthUnit: LengthUnit;
  endDate: string;
  amount: string;
  apr: string;
  balance: string;
  cycle: BillingCycle;
  cancelUrl: string;
  email: string;
  priceHikeNote: string;
  bonusAmount: string;
  minSpend: string;
  spentSoFar: string;
};

const emptyDraft = (): Draft => ({
  serviceId: null,
  name: "",
  kind: "subscription",
  startDate: toISODate(todayLocal()),
  mode: "exact",
  lengthValue: "7",
  lengthUnit: "days",
  endDate: "",
  amount: "",
  apr: "",
  balance: "",
  cycle: "monthly",
  cancelUrl: "",
  email: "",
  priceHikeNote: "",
  bonusAmount: "",
  minSpend: "",
  spentSoFar: "0",
});

function exampleItems(): AlarmItem[] {
  const today = todayLocal();
  const start = toISODate(today);
  return [
    sample("ex-sub", "netflix", "Example streaming plan", "subscription", start, 1, "months", 15.49, "monthly"),
    sample("ex-stream", "spotify", "Example music trial", "trial", start, 14, "days", 12.99, "monthly"),
    sample("ex-gym", "planet", "Example gym intro", "intro", start, 1, "months", 24.99, "monthly"),
    {
      ...sample("ex-apr", null, "Example rewards card", "apr", start, 12, "months", 0, "monthly"),
      balance: 2400,
      apr: 24.99,
      cancelUrl: "",
    },
    {
      ...sample("ex-fee", null, "Example travel card", "annual_fee", start, 12, "months", 95, "yearly"),
      cancelUrl: "",
    },
    {
      ...sample("ex-bonus", null, "Example card bonus", "signup_bonus", start, 90, "days", 200, "monthly"),
      bonusAmount: 200,
      minSpend: 500,
      spentSoFar: 120,
      cancelUrl: "",
    },
  ];
}

function sample(
  id: string,
  serviceId: string | null,
  name: string,
  kind: PromoKind,
  startDate: string,
  lengthValue: number,
  lengthUnit: LengthUnit,
  amount: number,
  cycle: BillingCycle,
): AlarmItem {
  const service = serviceById(serviceId);
  return {
    id,
    serviceId,
    name,
    kind,
    startDate,
    lengthValue,
    lengthUnit,
    endDate: null,
    amount,
    apr: null,
    balance: null,
    cycle,
    cancelUrl: service?.cancelUrl ?? "",
    calendarAdded: false,
    canceledInTime: false,
    canceledAt: null,
    example: true,
    createdAt: startDate,
    priceHikeNote: kind === "subscription" ? "Example note: the plan price may change. Use the price on your own bill." : null,
    bonusAmount: null,
    minSpend: null,
    spentSoFar: null,
  };
}

export default function TrialApp() {
  const [state, setState] = useState<AppState | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [toast, setToast] = useState("");
  const [welcome, setWelcome] = useState("");
  const [modal, setModal] = useState<{ title: string; body: string } | null>(null);
  const [tickerPaused, setTickerPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shownAmount, setShownAmount] = useState(0);
  const [installEvent, setInstallEvent] = useState<Event | null>(null);
  const [homeScreenNeeded, setHomeScreenNeeded] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const modalShown = useRef(false);
  const counted = useRef(false);

  useEffect(() => {
    const loaded = loadState();
    loaded.visitCount += 1;
    const today = toISODate(todayLocal());
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    setState(loaded);
    saveState({ ...loaded, lastOpenDate: today });

    const params = new URLSearchParams(window.location.search);
    const service = params.get("service");
    if (service) {
      const match = serviceById(service);
      if (match) {
        setDraft((current) => ({
          ...current,
          serviceId: match.id,
          name: match.name,
          cancelUrl: match.cancelUrl,
          kind: match.kindHint === "gym" ? "intro" : "subscription",
        }));
      }
    }
    const invite = params.get("invite");
    if (invite && invite !== loaded.inviteCode) {
      void appFetch("/api/invites", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: invite, visitorId: loaded.visitorId }),
      }).catch(() => undefined);
    }
    void appFetch(`/api/invites?code=${encodeURIComponent(loaded.inviteCode)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { helpCount?: number } | null) => {
        if (!data || typeof data.helpCount !== "number") return;
        const helpCount = data.helpCount;
        setState((current) => (current ? { ...current, friendsHelped: helpCount } : current));
      })
      .catch(() => undefined);

    const onInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event);
    };
    window.addEventListener("beforeinstallprompt", onInstall);
    setHomeScreenNeeded(needsHomeScreenForAlerts({
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      maxTouchPoints: navigator.maxTouchPoints,
      displayModeStandalone: window.matchMedia("(display-mode: standalone)").matches,
      navigatorStandalone: Boolean((navigator as Navigator & { standalone?: boolean }).standalone),
    }));
    void vapidPublicKey().catch(() => undefined);
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register(withBase("/sw.js")).catch(() => undefined);
    }
    return () => window.removeEventListener("beforeinstallprompt", onInstall);
  }, []);

  useEffect(() => {
    if (state) saveState(state);
  }, [state]);

  useEffect(() => {
    if (!state?.pushEnabled) return;
    void syncPushReminders(state.items);
  }, [state?.pushEnabled, state?.items]);

  const today = todayLocal();
  const items = state?.items ?? [];
  const sum = useMemo(() => totals(items, today), [items, today.y, today.m, today.d]);
  const badges = earnedBadges({ items, protecting: sum.protecting, saved: sum.saved, friendsHelped: state?.friendsHelped ?? 0 });
  const progress = badgeProgress({ items, protecting: sum.protecting, saved: sum.saved, friendsHelped: state?.friendsHelped ?? 0 });

  useEffect(() => {
    const target = sum.saved;
    if (!state) return;
    if (reduced || counted.current) {
      setShownAmount(target);
      return;
    }
    counted.current = true;
    const began = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - began) / 700);
      setShownAmount(target * t);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [state, sum.saved, reduced]);

  useEffect(() => {
    if (!modal) return;
    const timer = window.setTimeout(() => setModal(null), 1400);
    return () => window.clearTimeout(timer);
  }, [modal]);

  useEffect(() => {
    if (!state) return;
    const todayIso = toISODate(today);
    let nextState = state;
    if (!modalShown.current && state.friendsHelped > state.celebratedFriends) {
      modalShown.current = true;
      const joined = state.friendsHelped - state.celebratedFriends;
      celebrate(joined === 1 ? "A friend joined. Thanks for sharing." : `${joined} friends joined. Thanks for sharing.`);
      nextState = { ...nextState, celebratedFriends: state.friendsHelped };
    } else if (!modalShown.current) {
      const milestone = [1000, 500, 100].find(
        (mark) => sum.saved >= mark && !state.celebratedMilestones.includes(mark),
      );
      if (milestone) {
        modalShown.current = true;
        celebrate(milestoneLine(milestone) || "Nice milestone");
        nextState = {
          ...nextState,
          celebratedMilestones: [...state.celebratedMilestones, milestone],
          seenBadges: badges.map((badge) => badge.id),
        };
      } else if (badges.some((badge) => !state.seenBadges.includes(badge.id))) {
        nextState = { ...nextState, seenBadges: badges.map((badge) => badge.id) };
      }
    }
    if (state.welcomeSeenOn !== todayIso) {
      setWelcome(statusBanner(items, today));
      nextState = { ...nextState, welcomeSeenOn: todayIso };
    } else if (welcome) {
      const nextWelcome = statusBanner(items, today);
      if (nextWelcome !== welcome) setWelcome(nextWelcome);
    }
    if (nextState !== state) setState(nextState);
  }, [state, badges, sum.saved, items, today, welcome]);

  if (!state) return <main className="wrap"><p>Loading your list…</p></main>;

  const openItem = items.find((item) => item.id === openId) ?? null;
  const next = nextCharge(items, today);
  const streak = chargeFreeWeeks(items, today);
  const appUrl = typeof window === "undefined" ? "" : window.location.origin;
  const inviteUrl = `${appUrl}/?invite=${state.inviteCode}`;

  function update(patch: Partial<AppState>) {
    setState((current) => (current ? { ...current, ...patch } : current));
  }

  function saveItems(nextItems: AlarmItem[]) {
    update({ items: nextItems });
  }

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast((current) => (current === message ? "" : current)), 4200);
  }

  function openStart() {
    const find = document.getElementById("find");
    const button = find?.querySelector("button");
    const target = find ?? document.getElementById("add");
    target?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    if (button instanceof HTMLButtonElement) button.click();
  }

  function celebrate(message: string) {
    setModal({ title: "Saved", body: message });
    haptic();
    if (!reduced) burst();
  }

  function trackFinds(finds: FoundSubscription[]) {
    if (!state) return;
    const today = toISODate(todayLocal());
    const added = finds.flatMap((find) => {
      const charge = scanDate(find);
      if (!charge || find.price == null) return [];
      const item: AlarmItem = {
        id: randomCode(10),
        serviceId: find.serviceId,
        name: find.name,
        kind: find.trialEnd ? "trial" : "subscription",
        startDate: today,
        lengthValue: null,
        lengthUnit: null,
        endDate: charge,
        amount: find.price,
        apr: null,
        balance: null,
        cycle: find.cycle ?? "monthly",
        cancelUrl: cancelUrlFor(find.serviceId),
        calendarAdded: false,
        canceledInTime: false,
        canceledAt: null,
        example: false,
        createdAt: today,
        priceHikeNote: null,
        bonusAmount: null,
        minSpend: null,
        spentSoFar: null,
      };
      return [item];
    });
    if (added.length === 0) {
      showToast("Nothing had both a price and a date, so nothing was added.");
      return;
    }
    saveItems([...added, ...state.items.filter((entry) => !entry.example)]);
    const monthly = added.reduce((sum, item) => sum + (item.cycle === "yearly" ? item.amount / 12 : item.cycle === "weekly" ? (item.amount * 52) / 12 : item.amount), 0);
    celebrate(`You are now watching ${formatMoney(monthly)} a month. Nice catch.`);
  }

  function addItem() {
    if (!state) return;
    const amount = Number(draft.amount || 0);
    const item: AlarmItem = {
      id: randomCode(10),
      serviceId: draft.serviceId,
      name: draft.name.trim() || (draft.kind === "signup_bonus" ? "Card bonus" : "Custom item"),
      kind: draft.kind,
      startDate: draft.startDate,
      lengthValue: draft.mode === "length" ? Number(draft.lengthValue) : null,
      lengthUnit: draft.mode === "length" ? draft.lengthUnit : null,
      endDate: draft.mode === "exact" ? draft.endDate : null,
      amount: draft.kind === "apr" ? 0 : draft.kind === "signup_bonus" ? Number(draft.bonusAmount || 0) : amount,
      apr: draft.kind === "apr" ? Number(draft.apr) : null,
      balance: draft.kind === "apr" ? Number(draft.balance) : null,
      cycle: draft.cycle,
      cancelUrl: safeUrl(draft.cancelUrl),
      calendarAdded: false,
      canceledInTime: false,
      canceledAt: null,
      example: false,
      createdAt: toISODate(todayLocal()),
      priceHikeNote: draft.kind === "subscription" ? draft.priceHikeNote.trim() || null : null,
      bonusAmount: draft.kind === "signup_bonus" ? Number(draft.bonusAmount || 0) : null,
      minSpend: draft.kind === "signup_bonus" ? Number(draft.minSpend || 0) : null,
      spentSoFar: draft.kind === "signup_bonus" ? Number(draft.spentSoFar || 0) : null,
    };
    if (draft.kind === "signup_bonus" && (!(item.bonusAmount && item.bonusAmount > 0) || !(item.minSpend && item.minSpend > 0))) {
      showToast("Enter the bonus amount and the minimum spend from your card offer.");
      return;
    }
    if (!chargeDateOf(item)) {
      showToast(draft.kind === "signup_bonus" ? "Add the spend deadline from your card offer." : "Add a start date and a length, or an exact end date.");
      return;
    }
    saveItems([item, ...state.items.filter((entry) => !entry.example)]);
    setDraft(emptyDraft());
    showToast(pickLine("added", state.items.length));
    if (draft.email.trim()) void saveReminder(draft.email.trim(), item);
  }

  async function saveReminder(email: string, item: AlarmItem) {
    const charge = chargeDateOf(item);
    if (!charge) return;
    try {
      const res = await appFetch("/api/reminders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email,
          serviceName: item.name,
          chargeDate: toISODate(charge),
          reminderKind: reminderKindOf(item.kind),
        }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      showToast(data.message || data.error || "Saved. Check your email to confirm the reminder.");
    } catch {
      showToast("Could not save the reminder. Your list is still on this phone.");
    }
  }

  function markCanceled(item: AlarmItem) {
    const cost = costBreakdown(item, today).forgetCost;
    saveItems(
      items.map((entry) =>
        entry.id === item.id
          ? { ...entry, canceledInTime: true, canceledAt: toISODate(today) }
          : entry,
      ),
    );
    const nextSaved = Math.round((sum.saved + cost) * 100) / 100;
    const milestone = [1000, 500, 100].find(
      (mark) => nextSaved >= mark && !(state?.celebratedMilestones ?? []).includes(mark),
    );
    const line = `${pickLine("canceled", items.length, { amount: formatMoney(cost) })}${milestone ? ` ${milestoneLine(milestone)}` : ""}`;
    if (milestone && state) update({ celebratedMilestones: [...state.celebratedMilestones, milestone] });
    if (!modalShown.current) {
      modalShown.current = true;
      celebrate(line);
    } else {
      showToast(line);
      haptic();
    }
  }

  async function shareCard() {
    const blob = await renderShareCard({
      dodged: sum.saved,
      atRisk: sum.atRisk,
      caught: sum.caught,
      badge: badges.at(-1)?.name ?? "First Catch",
      appUrl: appUrl || "Subscription Reminder",
      serviceNames: state?.shareServiceNames ? items.map((item) => item.name) : [],
    });
    const file = new File([blob], "subscription-reminder.png", { type: "image/png" });
    const text =
      sum.saved > 0
        ? `I just dodged ${formatMoney(sum.saved)} in surprise charges this year. Free tool: ${appUrl}`
        : `I'm tracking ${formatMoney(sum.atRisk)} in surprise charges so they don't sneak up. Free tool: ${appUrl}`;
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ text, files: [file], title: "Subscription Reminder" });
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "subscription-reminder.png";
    link.click();
    URL.revokeObjectURL(url);
    setShareOpen(true);
  }

  const dodgedBit = `Dodged so far: ${formatMoney(sum.saved)}`;
  const upcomingBits = items
    .filter((item) => !item.canceledInTime)
    .map((item) => {
      const cost = costBreakdown(item, today);
      const when =
        cost.daysUntil == null
          ? "date needed"
          : cost.daysUntil < 0
            ? "charge date passed"
            : cost.daysUntil === 0
              ? "charges today"
              : `charges in ${cost.daysUntil} day${cost.daysUntil === 1 ? "" : "s"}`;
      return `${item.name} • ${when} • ${formatMoney(cost.chargeAmount)}`;
    });
  const tickerBits = [dodgedBit];
  upcomingBits.forEach((bit, index) => {
    tickerBits.push(bit);
    if ((index + 1) % 3 === 0) tickerBits.push(dodgedBit);
  });
  const club = nextClub(sum.saved);
  const grace = graceCharges(items, today);
  const returning = items.length > 0;
  const ticket = (
      <section className={returning ? "ticket raised" : "ticket"} aria-live="polite">
        <p className="ticket-label">Dodged so far</p>
        <p className="hero-amount">{formatMoney(shownAmount)}</p>
        <p className="encourage">{sum.saved > 0 ? encourage(sum.saved) : sum.atRisk > 0 ? `You're watching ${formatMoney(sum.atRisk)}.` : encourage(0)}</p>
        <p className="risk-line">Still at risk {formatMoney(sum.atRisk)}</p>
        <div className="meter" aria-hidden="true">
          <span style={{ width: `${club ? Math.min(100, (sum.saved / club.goal) * 100) : 100}%` }} />
        </div>
        <p className="club-left">{club ? `${formatMoney(club.left)} to the ${club.label}` : "Every club badge is earned."}</p>
        <div className="tallies">
          <div className="tally saved"><span>Saved · Dodged so far</span><strong>{formatMoney(sum.saved)}</strong></div>
          <div className="tally risk"><span>Upcoming · Still at risk</span><strong>{formatMoney(sum.atRisk)}</strong></div>
        </div>
        <div className="badges">
          {badges.length === 0 ? <span className="muted small">Badges show up as you catch charges.</span> : null}
          {badges.map((badge) => <span className="badge" key={badge.id}>{badge.name}</span>)}
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn yellow" type="button" onClick={() => void shareCard()}>Show it off</button>
          <button className="btn" type="button" onClick={() => setShareOpen(true)}>Share</button>
        </div>
      </section>
  );
  const alarms = (
      <section className="card">
        <h2>3. Your alarms</h2>
        {items.length === 0 ? <p>{pickLine("empty", 1)}</p> : null}
        {items.map((item) => {
          const cost = costBreakdown(item, today);
          return (
            <button key={item.id} type="button" className="item" onClick={() => { setOpenId(item.id); setEditing(false); }}>
              <strong>{item.name}{item.example ? " · example" : ""}</strong>
              <span className={`status ${item.canceledInTime ? "saved" : "soon"}`}>{item.canceledInTime ? "Saved · canceled in time" : "Upcoming · still watching"}</span>
              <span className="muted">
                {cost.chargeDate ? formatShortDate(cost.chargeDate) : "Add a date"} · {item.canceledInTime ? `saved ${formatMoney(cost.forgetCost)}` : `${formatMoney(cost.forgetCost)} this year`}
              </span>
            </button>
          );
        })}
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn" type="button" onClick={() => {
            if (downloadIcs("subscription-reminder.ics", items)) {
              saveItems(items.map((item) => ({ ...item, calendarAdded: true })));
              const line = pickLine("calendar", items.length);
              if (!modalShown.current) {
                modalShown.current = true;
                celebrate(line);
              } else showToast(line);
            }
          }}>Add all to calendar</button>
          <button className="btn" type="button" onClick={() => {
            const blob = new Blob([exportList(items)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "subscription-reminder-list.json";
            link.click();
            URL.revokeObjectURL(url);
          }}>Export list</button>
          <button className="btn" type="button" onClick={() => fileRef.current?.click()}>Import list</button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            try {
              saveItems(importList(await file.text()));
              showToast("List imported. You're set.");
            } catch (error) {
              showToast(error instanceof Error ? error.message : "Could not import that file.");
            }
          }} />
        </div>
      </section>
  );

  return (
    <main className="wrap">
      <div className="ticker-shell">
        <button
          type="button"
          className={`ticker ${tickerPaused ? "paused" : ""} ${reduced ? "static" : ""}`}
          onClick={() => setTickerPaused(true)}
          onFocus={() => setTickerPaused(true)}
          aria-label="Your charges. Focus or tap to pause."
        >
          <div className="ticker-track">
            {(reduced ? tickerBits : [...tickerBits, ...tickerBits]).map((bit, index) => (
              <span key={`${bit}-${index}`} className={`tick ${bit.startsWith("Dodged") ? "saved" : "soon"}`}>
                {bit.startsWith("Dodged") ? "Saved · " : "Upcoming · "}
                {bit}
                {bit.startsWith("Dodged") ? " ▲" : ""}
              </span>
            ))}
          </div>
        </button>
        <ThemeToggle />
        <button
          type="button"
          className="ticker-pause"
          aria-pressed={tickerPaused || reduced}
          onClick={() => setTickerPaused((value) => !value)}
        >
          {tickerPaused || reduced ? "Play" : "Pause"}
        </button>
      </div>

      {welcome ? (
        <div className="banner" role="status">
          {items.every((item) => item.canceledInTime) ? (
            <button type="button" className="banner-go" onClick={openStart}>
              {welcome}
            </button>
          ) : (
            <p>{welcome}</p>
          )}
          <button type="button" onClick={() => setWelcome("")}>Close</button>
        </div>
      ) : null}

      <div className="brand-row">
        <img src={withBase("/icon.svg")} alt="" width="40" height="40" />
        <h1>Subscription Reminder</h1>
      </div>
      <p className="kicker">The Subscription Guy</p>
      <XHandle />
      {returning ? ticket : null}
      <p className={returning ? "tagline compact" : "tagline"}>{TAGLINE}</p>
      <p className="subline">{TAGLINE_SUB}</p>
      {returning ? (
        <p className="pain-line">{PAIN_POINTS.join(" ")}</p>
      ) : (
        <ul className="pain-points">
          {PAIN_POINTS.map((point) => (
            <li key={point}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
                <circle cx="12" cy="12" r="10" fill="#FFD633" />
                <path fill="none" stroke="#166534" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" d="m7.2 12.3 3.1 3.1 6.5-6.6" />
              </svg>
              <strong>{point}</strong>
            </li>
          ))}
        </ul>
      )}
      {returning ? null : <p className="lede">{HERO_INTRO} No account. Your list stays on this phone.</p>}
      {homeScreenNeeded ? <p className="card">Add to Home Screen to get alerts.</p> : null}

      {returning ? null : <FindSubscriptions onTrack={(finds) => trackFinds(finds)} />}

      {returning ? null : ticket}

      {items.length > 0 ? (
        <section className="card week">
          <div className="ring" style={{ ["--p" as string]: `${next ? Math.max(8, 100 - Math.min(100, (next.days / 14) * 100)) : 0}%` }}>
            <span>{next ? `${Math.max(0, next.days)}d` : "—"}</span>
          </div>
          <div>
            <h2>This week</h2>
            <p className="muted">
              {next
                ? `${upcomingThisWeek(items, today).length} charge${upcomingThisWeek(items, today).length === 1 ? "" : "s"} this week. Next: ${next.item.name} in ${Math.max(0, next.days)} day${next.days === 1 ? "" : "s"}.`
                : "Nothing on the clock yet."}
            </p>
            <p><strong>{streak > 0 ? `${streak} week${streak === 1 ? "" : "s"} with no surprise charge` : "Add a charge to start a streak"}</strong></p>
            {grace > 0 ? <p className="muted">Grace period: {grace} charge{grace === 1 ? "" : "s"} can still be marked if you caught {grace === 1 ? "it" : "them"}.</p> : null}
            <div className="bar" aria-label={`Progress to ${progress.label}`}>
              <span style={{ width: `${Math.min(100, (progress.value / progress.max) * 100)}%` }} />
            </div>
            <p className="small muted">Next badge: {progress.label}</p>
          </div>
        </section>
      ) : (
        <section className="card sample-week">
          <h2>This week</h2>
          <p><span className="example-tag">Example</span></p>
          <p>Example: Spotify Premium — $0 for 3 months, then $12.99/mo. Reminder 3 days before.</p>
        </section>
      )}

      {returning ? alarms : null}

      <p className="warn">Deleting an app does not cancel the subscription. Cancel on the official page, or with Apple, Google Play, Roku, or PayPal if they bill you.</p>

      {returning ? <FindSubscriptions onTrack={(finds) => trackFinds(finds)} /> : null}

      <section className="card" id="add">
        <h2>1. Pick a service</h2>
        <div className="grid">
          {SERVICES.map((service) => (
            <button
              key={service.id}
              type="button"
              className="service"
              onClick={() =>
                setDraft({
                  ...draft,
                  serviceId: service.id,
                  name: service.name,
                  cancelUrl: service.cancelUrl,
                  kind: service.kindHint === "gym" ? "intro" : "subscription",
                })
              }
            >
              <span className="mono" style={{ background: service.color, color: service.ink }}>{service.short}</span>
              {service.name}
            </button>
          ))}
        </div>
        <label htmlFor="custom">Or type your own</label>
        <input id="custom" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value, serviceId: null })} placeholder="Service or card name" />

        <h2 style={{ marginTop: 16 }}>2. Add the dates</h2>
        <label htmlFor="kind">What are you tracking?</label>
        <select
          id="kind"
          value={draft.kind}
          onChange={(event) => {
            const kind = event.target.value as PromoKind;
            const exact = kind === "subscription" || kind === "apr" || kind === "annual_fee" || kind === "signup_bonus";
            setDraft({ ...draft, kind, mode: exact ? "exact" : draft.mode });
          }}
        >
          <option value="subscription">Ongoing subscription</option>
          <option value="trial">Free trial</option>
          <option value="intro">Intro price</option>
          <option value="apr">0% APR promo</option>
          <option value="annual_fee">$0 first-year annual fee</option>
          <option value="signup_bonus">Credit card sign-up bonus</option>
        </select>
        {draft.kind === "signup_bonus" ? (
          <>
            <label htmlFor="bonus">Bonus amount</label>
            <input id="bonus" inputMode="decimal" value={draft.bonusAmount} onChange={(event) => setDraft({ ...draft, bonusAmount: event.target.value })} />
            <label htmlFor="min-spend">Minimum spend</label>
            <input id="min-spend" inputMode="decimal" value={draft.minSpend} onChange={(event) => setDraft({ ...draft, minSpend: event.target.value })} />
            <label htmlFor="deadline">Spend deadline</label>
            <input id="deadline" type="date" value={draft.endDate} onChange={(event) => setDraft({ ...draft, mode: "exact", endDate: event.target.value })} />
            <label htmlFor="spent">Amount spent so far</label>
            <input id="spent" inputMode="decimal" value={draft.spentSoFar} onChange={(event) => setDraft({ ...draft, spentSoFar: event.target.value })} />
            <p className="small muted">Enter the bonus, minimum spend, and deadline from your card offer. This app does not look up card terms.</p>
          </>
        ) : (
          <>
            <label htmlFor="start">{draft.kind === "subscription" ? "Next renewal date" : draft.kind === "annual_fee" ? "Fee date" : draft.kind === "apr" ? "Promo end date" : "Start date"}</label>
            {draft.kind === "subscription" || draft.kind === "annual_fee" || draft.kind === "apr" ? (
              <input id="start" type="date" value={draft.endDate} onChange={(event) => setDraft({ ...draft, mode: "exact", endDate: event.target.value, startDate: event.target.value || draft.startDate })} />
            ) : (
              <>
                <input id="start" type="date" value={draft.startDate} onChange={(event) => setDraft({ ...draft, startDate: event.target.value })} />
                <div className="row">
                  <button className={`btn ${draft.mode === "length" ? "primary" : ""}`} type="button" onClick={() => setDraft({ ...draft, mode: "length" })}>Length</button>
                  <button className={`btn ${draft.mode === "exact" ? "primary" : ""}`} type="button" onClick={() => setDraft({ ...draft, mode: "exact" })}>Exact end date</button>
                </div>
                {draft.mode === "length" ? (
                  <div className="row">
                    <input aria-label="Promo length" inputMode="numeric" value={draft.lengthValue} onChange={(event) => setDraft({ ...draft, lengthValue: event.target.value })} />
                    <select aria-label="Days or months" value={draft.lengthUnit} onChange={(event) => setDraft({ ...draft, lengthUnit: event.target.value as LengthUnit })}>
                      <option value="days">Days</option>
                      <option value="months">Months</option>
                    </select>
                  </div>
                ) : (
                  <input aria-label="Exact end date" type="date" value={draft.endDate} onChange={(event) => setDraft({ ...draft, endDate: event.target.value })} />
                )}
              </>
            )}
            {draft.kind === "apr" ? (
              <>
                <label htmlFor="balance">Balance on the promo</label>
                <input id="balance" inputMode="decimal" value={draft.balance} onChange={(event) => setDraft({ ...draft, balance: event.target.value })} />
                <label htmlFor="apr">APR after the promo</label>
                <input id="apr" inputMode="decimal" value={draft.apr} onChange={(event) => setDraft({ ...draft, apr: event.target.value })} />
                <p className="small muted">Enter the end date and the rate after the promo from your card terms. This app does not look up card terms.</p>
              </>
            ) : (
              <>
                <label htmlFor="amount">{draft.kind === "annual_fee" ? "Annual fee amount" : draft.kind === "subscription" ? "Renewal price" : draft.kind === "intro" ? "Price after the intro" : "Price after the trial"}</label>
                <input id="amount" inputMode="decimal" value={draft.amount} onChange={(event) => setDraft({ ...draft, amount: event.target.value })} />
              </>
            )}
            {draft.kind === "subscription" ? (
              <>
                <label htmlFor="hike">Price-hike note (optional)</label>
                <input id="hike" value={draft.priceHikeNote} onChange={(event) => setDraft({ ...draft, priceHikeNote: event.target.value })} placeholder="What the notice said, and when the new price starts" />
              </>
            ) : null}
            {draft.kind === "trial" || draft.kind === "intro" || draft.kind === "subscription" ? (
              <>
                <label htmlFor="cycle">Billing cycle</label>
                <select id="cycle" value={draft.cycle} onChange={(event) => setDraft({ ...draft, cycle: event.target.value as BillingCycle })}>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                  {draft.kind !== "subscription" ? <option value="weekly">Weekly</option> : null}
                </select>
              </>
            ) : null}
          </>
        )}
        <label htmlFor="email">Email me a reminder before each charge (optional)</label>
        <input id="email" type="email" value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.value })} placeholder="you@email.com" />
        <p className="small muted">We email a confirmation first. Reminders start only after you confirm. We store only the email, item name, and charge date. We never sell data, and we never ask for a card number.</p>
        <button className="btn primary wide" type="button" onClick={addItem} style={{ marginTop: 12 }}>Save this alarm</button>
        <button className="btn wide" type="button" style={{ marginTop: 8 }} onClick={() => {
          if (items.some((item) => !item.example)) {
            showToast("Your saved list stays as it is. Delete those items before loading the example list.");
            return;
          }
          saveItems(exampleItems());
        }}>Show an example list</button>
        <p className="small muted">Examples are labeled example. Card amounts in the example list are samples, not real card offers.</p>
      </section>

      {returning ? null : alarms}

      <section className="card">
        <h2>If the company page is not the one billing you</h2>
        {FALLBACKS.map((path) => (
          <p key={path.id}><a href={path.url} target="_blank" rel="noreferrer"><strong>{path.name}.</strong> {path.detail}</a></p>
        ))}
        <p className="small muted">Preloaded cancel links last checked {LAST_CHECKED}.</p>
      </section>

      <section className="card">
        <h2>Invite a friend</h2>
        <p>Friends you've helped: {state.friendsHelped}</p>
        <p className="small muted">Your invite link uses a random code. No account needed.</p>
        <button className="btn yellow" type="button" onClick={async () => {
          await navigator.clipboard.writeText(inviteUrl);
          showToast("Invite link copied. Nice.");
        }}>Copy invite link</button>
      </section>

      <section className="card">
        <h2>Perks are coming</h2>
        <p>Swag, beta access, and partner deals may come later for people who use Subscription Reminder. Nothing is promised yet, and there is no drawing or giveaway.</p>
        <p>Your perk status: {badges.at(-1)?.name ?? "Getting started"} · {state.friendsHelped} invite{state.friendsHelped === 1 ? "" : "s"}</p>
        <PerkForm onJoined={() => update({ perkEmailJoined: true })} joined={state.perkEmailJoined} badges={badges.at(-1)?.name ?? "Getting started"} invites={state.friendsHelped} />
      </section>

      <section className="card">
        <h2>App alerts</h2>
        {homeScreenNeeded ? (
          <p>Add to Home Screen to get alerts. In Safari, tap Share, then Add to Home Screen, then open Subscription Reminder from that icon.</p>
        ) : (
          <p>Turn on alerts to get a notification 3 days and 1 day before a charge, and 30, 14, and 3 days before a card-bonus deadline. Calendar files stay the reliable fallback.</p>
        )}
        <p className="small muted">Your phone or browser can still block alerts, so keep the calendar reminder too.</p>
        {state.visitCount >= 2 && !state.installDismissed && !homeScreenNeeded ? (
          <button className="btn" type="button" onClick={async () => {
            const prompt = installEvent as (Event & { prompt?: () => Promise<void> }) | null;
            if (prompt?.prompt) await prompt.prompt();
            else showToast("Use your browser menu and choose Add to Home Screen.");
            update({ installDismissed: true });
          }}>Add to Home Screen</button>
        ) : null}
        <button className="btn" type="button" onClick={() => void enablePush(state, items, update, showToast, homeScreenNeeded)}>
          {state.pushEnabled ? "App alerts are on" : "Turn on app alerts"}
        </button>
      </section>

      <p className="small"><a href={withBase("/privacy")}>Privacy note</a> · <a href={withBase("/cancel")}>How to cancel before a trial ends</a> · <a href="https://overlap-finder.apps.grok.bot">Find subscriptions you're paying for twice</a></p>
      <footer>
        Made by The Subscription Guy (<a href="https://x.com/MrSubscriptions">@MrSubscriptions</a>). Tag me on X if a cancel page gives you trouble.
      </footer>

      {openItem ? (
        <Snapshot
          item={openItem}
          editing={editing}
          onClose={() => setOpenId(null)}
          onEdit={() => setEditing(true)}
          onSave={(nextItem) => {
            saveItems(items.map((entry) => (entry.id === nextItem.id ? nextItem : entry)));
            setEditing(false);
          }}
          onDelete={() => {
            saveItems(items.filter((entry) => entry.id !== openItem.id));
            setOpenId(null);
          }}
          onCalendar={() => {
            if (downloadIcs(`${openItem.name}.ics`, [openItem])) {
              saveItems(items.map((entry) => (entry.id === openItem.id ? { ...entry, calendarAdded: true } : entry)));
              const line = pickLine("calendar", 2);
              if (!modalShown.current) {
                modalShown.current = true;
                celebrate(line);
              } else showToast(line);
            }
          }}
          onCancel={() => markCanceled(openItem)}
        />
      ) : null}

      {shareOpen ? (
        <div className="modal-back" role="dialog" aria-label="Share">
          <div className="modal">
            <h2>Share Subscription Reminder</h2>
            <label><input type="checkbox" checked={state.shareServiceNames} onChange={(event) => update({ shareServiceNames: event.target.checked })} /> Include service names</label>
            <ShareLinks amount={sum.saved > 0 ? sum.saved : sum.atRisk} saved={sum.saved > 0} url={appUrl} />
            <button className="btn wide" type="button" onClick={() => setShareOpen(false)}>Close</button>
          </div>
        </div>
      ) : null}

      {modal ? (
        <button className="celebrate" type="button" onClick={() => setModal(null)} aria-label="Dismiss celebration">
          <span className="stamp-pop">
            <span className="stamp">SAVED</span>
            <strong style={{ display: "block", marginTop: 10 }}>{modal.body}</strong>
            <span className="muted">Tap to close</span>
          </span>
        </button>
      ) : null}

      {toast ? (
        <div className="toast" role="status">
          <span>{toast}</span>
          <button type="button" className="toast-close" onClick={() => setToast("")} aria-label="Dismiss message">Close</button>
        </div>
      ) : null}
    </main>
  );
}

function Snapshot(props: {
  item: AlarmItem;
  editing: boolean;
  onClose: () => void;
  onEdit: () => void;
  onSave: (item: AlarmItem) => void;
  onDelete: () => void;
  onCalendar: () => void;
  onCancel: () => void;
}) {
  const today = todayLocal();
  const cost = costBreakdown(props.item, today);
  const service = serviceById(props.item.serviceId);
  const [name, setName] = useState(props.item.name);
  const [amount, setAmount] = useState(String(props.item.kind === "apr" ? props.item.balance ?? 0 : props.item.kind === "signup_bonus" ? props.item.bonusAmount ?? props.item.amount : props.item.amount));
  const [apr, setApr] = useState(String(props.item.apr ?? ""));
  const [spent, setSpent] = useState(String(props.item.spentSoFar ?? 0));
  const [hike, setHike] = useState(props.item.priceHikeNote ?? "");
  const bonus = props.item.kind === "signup_bonus";
  const spentNow = Math.max(0, Number(spent) || 0);
  const minSpend = Math.max(0, props.item.minSpend ?? 0);
  return (
    <div className="modal-back" role="dialog" aria-label={`${props.item.name} snapshot`}>
      <div className="modal">
        <div className="mini-ticket">
          <div className="ring" style={{ ["--p" as string]: `${props.item.canceledInTime || cost.daysUntil == null ? 0 : Math.max(8, 100 - Math.min(100, (Math.max(0, cost.daysUntil) / 14) * 100))}%` }}>
            <span>{props.item.canceledInTime ? "0" : cost.daysUntil == null ? "—" : `${Math.max(0, cost.daysUntil)}`}</span>
          </div>
          <div>
            <p className="ticket-label">{props.item.name}</p>
            <p className="hero-amount" style={{ fontSize: "2rem" }}>{formatMoney(props.item.canceledInTime ? 0 : cost.forgetCost)}</p>
            <p className={`status ${props.item.canceledInTime ? "saved" : "soon"}`}>
              {props.item.canceledInTime ? "Saved · caught in time" : cost.daysUntil == null ? "Upcoming · date needed" : cost.daysUntil < 0 ? "Upcoming · charge date passed" : `Upcoming · ${cost.daysUntil} days left`}
            </p>
            <p>{bonus ? "Bonus" : "Charge"}: {formatMoney(cost.chargeAmount)}{cost.chargeDate ? ` on ${formatLongDate(cost.chargeDate)}` : ""}</p>
            {bonus ? (
              <p className="small">Spent {formatMoney(props.item.spentSoFar ?? 0)} of {formatMoney(props.item.minSpend ?? 0)}. {formatMoney(Math.max(0, (props.item.minSpend ?? 0) - (props.item.spentSoFar ?? 0)))} left.</p>
            ) : null}
            {props.item.example ? <p className="small">Example. These figures are samples, not a real offer.</p> : null}
            {props.item.kind === "apr" || props.item.kind === "annual_fee" || bonus ? (
              <p className="small">Call the number on the back of the card, or use the issuer app. Check the offer for the official terms.</p>
            ) : props.item.cancelUrl ? (
              <a href={props.item.cancelUrl} target="_blank" rel="noreferrer">{service?.cancelLabel ?? "Open the cancel page"}</a>
            ) : (
              <p className="small">Cancel on the official page, or with Apple, Google Play, Roku, or PayPal.</p>
            )}
          </div>
        </div>
        <p className="encourage">{props.item.canceledInTime ? "Canceled in time. Way to go." : encourage(cost.forgetCost)}</p>
        <p className="small">{cost.math}</p>
        <div className="bar"><span style={{ width: !props.item.canceledInTime && cost.forgetCost > 0 ? "100%" : "0%" }} /></div>
        <p className="small muted">{props.item.canceledInTime ? `Saved: ${formatMoney(cost.forgetCost)}.` : bonus ? ((props.item.minSpend ?? 0) > 0 && (props.item.spentSoFar ?? 0) >= (props.item.minSpend ?? 0) ? `Spend is met. Mark the bonus earned when it posts: ${formatMoney(cost.forgetCost)}.` : `Bonus at risk: ${formatMoney(cost.forgetCost)}.`) : `If you forget: ${formatMoney(cost.forgetCost)}. If you cancel in time: $0.00.`}</p>
        {bonus && !props.item.canceledInTime ? (
          <div>
            <label htmlFor="spent-now">Amount spent so far</label>
            <input id="spent-now" inputMode="decimal" value={spent} onChange={(event) => setSpent(event.target.value)} />
            <button className="btn wide" type="button" style={{ marginTop: 8 }} onClick={() => props.onSave({ ...props.item, spentSoFar: spentNow })}>Update spend</button>
            <p className="small muted">{minSpend > 0 && spentNow >= minSpend ? "Spend is met, based on the amount you entered." : `${formatMoney(Math.max(0, minSpend - spentNow))} left to reach the minimum spend you entered.`}</p>
          </div>
        ) : null}
        <p>Calendar reminder: {props.item.calendarAdded ? "added" : "not added yet"}</p>
        {service ? <p className="small muted">{service.note} Last checked {LAST_CHECKED}.</p> : null}
        {props.item.kind === "apr" || props.item.kind === "annual_fee" || bonus ? (
          <p>Call the number on the back of the card, or use the issuer app, before the promo ends, the fee posts, or the spend deadline.</p>
        ) : props.item.cancelUrl ? (
          <a className="btn primary wide" href={props.item.cancelUrl} target="_blank" rel="noreferrer">Kill it</a>
        ) : (
          <p>Use the official account page, or Apple, Google Play, Roku, or PayPal if they bill you.</p>
        )}
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn" type="button" onClick={props.onCalendar}>Add to calendar</button>
          {!props.item.canceledInTime ? <button className="btn good" type="button" onClick={props.onCancel}>{bonus ? "Bonus earned" : "Canceled in time"}</button> : null}
          <button className="btn" type="button" onClick={props.onEdit}>Edit</button>
          <button className="btn" type="button" onClick={props.onDelete}>Delete</button>
        </div>
        {props.editing ? (
          <div>
            <label htmlFor="edit-name">Name</label>
            <input id="edit-name" value={name} onChange={(event) => setName(event.target.value)} />
            <label htmlFor="edit-amount">{props.item.kind === "apr" ? "Balance" : bonus ? "Bonus amount" : "Amount"}</label>
            <input id="edit-amount" value={amount} onChange={(event) => setAmount(event.target.value)} />
            {props.item.kind === "apr" ? (
              <>
                <label htmlFor="edit-apr">APR after the promo</label>
                <input id="edit-apr" value={apr} onChange={(event) => setApr(event.target.value)} />
              </>
            ) : null}
            {props.item.kind === "subscription" ? (
              <>
                <label htmlFor="edit-hike">Price-hike note</label>
                <input id="edit-hike" value={hike} onChange={(event) => setHike(event.target.value)} />
              </>
            ) : null}
            {bonus ? (
              <>
                <label htmlFor="edit-spent">Amount spent so far</label>
                <input id="edit-spent" value={spent} onChange={(event) => setSpent(event.target.value)} />
              </>
            ) : null}
            <button className="btn primary wide" type="button" onClick={() => props.onSave({
              ...props.item,
              name,
              amount: props.item.kind === "apr" ? props.item.amount : Number(amount),
              balance: props.item.kind === "apr" ? Number(amount) : props.item.balance,
              apr: props.item.kind === "apr" ? Number(apr) : props.item.apr,
              bonusAmount: bonus ? Number(amount) : props.item.bonusAmount,
              spentSoFar: bonus ? spentNow : props.item.spentSoFar,
              priceHikeNote: props.item.kind === "subscription" ? hike.trim() || null : props.item.priceHikeNote,
            })}>Save changes</button>
          </div>
        ) : null}
        <div className="modal-close">
          <button className="btn wide" type="button" onClick={props.onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

function PerkForm(props: { joined: boolean; onJoined: () => void; badges: string; invites: number }) {
  const [email, setEmail] = useState("");
  if (props.joined) return <p>You're on the list. We'll only write if perks actually launch.</p>;
  return (
    <form onSubmit={async (event) => {
      event.preventDefault();
      await appFetch("/api/perks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, badgeLevel: props.badges, inviteCount: props.invites }),
      }).catch(() => undefined);
      props.onJoined();
    }}>
      <label htmlFor="perk-email">Optional email for perk news</label>
      <input id="perk-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
      <button className="btn wide" type="submit" style={{ marginTop: 8 }}>Join the perk waitlist</button>
    </form>
  );
}

function ShareLinks({ amount, saved, url }: { amount: number; saved: boolean; url: string }) {
  const text = saved
    ? `I just dodged ${formatMoney(amount)} in surprise charges this year. Free tool:`
    : `I'm tracking ${formatMoney(amount)} in surprise charges so they don't sneak up. Free tool:`;
  const encoded = encodeURIComponent(`${text} ${url}`);
  return (
    <div className="row" style={{ margin: "12px 0" }}>
      <a className="btn" href={`https://twitter.com/intent/tweet?text=${encoded}`}>X</a>
      <a className="btn" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}>Facebook</a>
      <a className="btn" href={`https://wa.me/?text=${encoded}`}>WhatsApp</a>
      <a className="btn" href={`sms:?&body=${encoded}`}>SMS</a>
      <button className="btn" type="button" onClick={() => void navigator.clipboard.writeText(`${text} ${url}`)}>Copy link</button>
    </div>
  );
}

function upcomingThisWeek(items: AlarmItem[], today: ReturnType<typeof todayLocal>) {
  return items.filter((item) => {
    if (item.canceledInTime) return false;
    const charge = chargeDateOf(item);
    if (!charge) return false;
    const days = diffDays(today, charge);
    return days >= 0 && days <= 7;
  });
}

function nextCharge(items: AlarmItem[], today: ReturnType<typeof todayLocal>) {
  const upcoming = items
    .filter((item) => !item.canceledInTime)
    .map((item) => {
      const charge = chargeDateOf(item);
      return charge ? { item, days: diffDays(today, charge) } : null;
    })
    .filter((entry): entry is { item: AlarmItem; days: number } => Boolean(entry) && entry!.days >= 0)
    .sort((a, b) => a.days - b.days);
  return upcoming[0] ?? null;
}

function chargeFreeWeeks(items: AlarmItem[], today: ReturnType<typeof todayLocal>): number {
  const starts = items.map((item) => item.createdAt).filter(Boolean).sort();
  const first = starts[0];
  if (!first) return 0;
  let weeks = 0;
  for (let week = 0; week < 52; week += 1) {
    const end = addDaysSafe(today, -7 * week);
    const start = addDaysSafe(today, -7 * (week + 1) + 1);
    if (toISODate(end) < first) break;
    const missed = items.some((item) => {
      const charge = chargeDateOf(item);
      if (!charge || item.canceledInTime) return false;
      const iso = toISODate(charge);
      const daysAgo = diffDays(charge, today);
      return iso >= toISODate(start) && iso <= toISODate(end) && daysAgo > 3;
    });
    if (missed) break;
    weeks += 1;
  }
  return weeks;
}

function graceCharges(items: AlarmItem[], today: ReturnType<typeof todayLocal>): number {
  return items.filter((item) => {
    if (item.canceledInTime) return false;
    const charge = chargeDateOf(item);
    if (!charge) return false;
    const daysAgo = diffDays(charge, today);
    return daysAgo > 0 && daysAgo <= 3;
  }).length;
}

function nextClub(saved: number): { goal: number; left: number; label: string } | null {
  if (saved < 100) return { goal: 100, left: Math.round((100 - saved) * 100) / 100, label: "$100 Club" };
  if (saved < 500) return { goal: 500, left: Math.round((500 - saved) * 100) / 100, label: "$500 Club" };
  if (saved < 1000) return { goal: 1000, left: Math.round((1000 - saved) * 100) / 100, label: "$1,000 Club" };
  return null;
}

function haptic() {
  if (typeof navigator === "undefined") return;
  if (!/Android/i.test(navigator.userAgent)) return;
  navigator.vibrate?.(18);
}

function addDaysSafe(date: ReturnType<typeof todayLocal>, days: number) {
  const parsed = parseISODate(toISODate(date));
  if (!parsed) return date;
  const utc = new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d + days));
  return { y: utc.getUTCFullYear(), m: utc.getUTCMonth() + 1, d: utc.getUTCDate() };
}

function safeUrl(value: string): string {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

function burst() {
  const canvas = document.createElement("canvas");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  canvas.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:30";
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const bits = Array.from({ length: 28 }, () => ({
    x: canvas.width / 2,
    y: canvas.height / 3,
    vx: (Math.random() - 0.5) * 8,
    vy: Math.random() * -6 - 2,
    color: Math.random() > 0.5 ? "#ffd633" : (window.matchMedia("(prefers-color-scheme: dark)").matches ? "#4ade80" : "#166534"),
  }));
  let frame = 0;
  const draw = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const bit of bits) {
      bit.x += bit.vx;
      bit.y += bit.vy;
      bit.vy += 0.18;
      ctx.fillStyle = bit.color;
      ctx.fillRect(bit.x, bit.y, 6, 6);
    }
    frame += 1;
    if (frame < 28) requestAnimationFrame(draw);
    else canvas.remove();
  };
  draw();
}

let cachedVapidKey = "";

async function vapidPublicKey(): Promise<string> {
  if (cachedVapidKey) return cachedVapidKey;
  const keyRes = await fetch(`${apiBase()}/api/push/key`);
  const { publicKey } = (await keyRes.json()) as { publicKey?: string };
  if (!publicKey) throw new Error("missing key");
  cachedVapidKey = publicKey;
  return publicKey;
}

async function enablePush(
  state: AppState,
  items: AlarmItem[],
  update: (patch: Partial<AppState>) => void,
  showToast: (message: string) => void,
  homeScreenNeeded: boolean,
) {
  if (homeScreenNeeded) {
    showToast("Add to Home Screen to get alerts.");
    return;
  }
  if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    showToast("This browser cannot do app alerts. Use Add to calendar.");
    return;
  }
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    showToast("No problem. Calendar reminders still work.");
    return;
  }
  try {
    const publicKey = cachedVapidKey || await vapidPublicKey();
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
    await postPushSubscription(sub, items);
    update({ pushEnabled: true });
    void appFetch("/api/push/dispatch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ endpoint: sub.endpoint, keys: sub.toJSON().keys }),
    }).catch(() => undefined);
    showToast("App alerts are on. Calendar is still the backup.");
  } catch {
    showToast("App alerts could not start. Use Add to calendar.");
  }
}

async function syncPushReminders(items: AlarmItem[]) {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;
    await postPushSubscription(sub, items);
    await appFetch("/api/push/dispatch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ endpoint: sub.endpoint, keys: sub.toJSON().keys }),
    });
  } catch {
    // Calendar reminders remain the fallback.
  }
}

async function postPushSubscription(sub: PushSubscription, items: AlarmItem[]) {
  await appFetch("/api/push/subscribe", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      subscription: sub.toJSON(),
      items: items.filter((item) => !item.canceledInTime).slice(0, 40).map((item) => ({
        serviceName: item.name,
        chargeDate: chargeDateOf(item) ? toISODate(chargeDateOf(item)!) : "",
        amountLabel: formatMoney(costBreakdown(item, todayLocal()).chargeAmount),
        reminderKind: reminderKindOf(item.kind),
      })),
    }),
  });
}

function urlBase64ToUint8Array(base64: string): BufferSource {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}
