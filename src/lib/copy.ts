import { diffDays, type YMD } from "./dates";
import { chargeDateOf, formatMoney } from "./money";
import type { AlarmItem } from "./types";

const LINES = {
  added: [
    "You got this. Reminder's on its way.",
    "Nice catch. Future you is covered.",
    "Locked in. We'll keep an eye on that date.",
  ],
  calendar: [
    "Nice, future you says thanks.",
    "Calendar's set. You're ahead of this one.",
    "Two reminders saved. Way to go.",
  ],
  canceled: [
    "Way to go! {amount} stays in your pocket.",
    "Caught in time. {amount} stays with you.",
    "Nice. {amount} does not get to sneak up.",
  ],
  empty: [
    "Let's catch your first one.",
    "Add a subscription, trial, promo, or card bonus and we'll watch the date with you.",
    "Start with one. You've got this.",
  ],
  welcome: [
    "Welcome back. {detail}",
    "Good to see you. {detail}",
    "You're on it. {detail}",
  ],
  share: [
    "Show it off. You earned this.",
    "Nice work. Share the win if you want.",
  ],
} as const;

export function pickLine(
  key: keyof typeof LINES,
  seed: number,
  vars: Record<string, string> = {},
): string {
  const list = LINES[key];
  let text: string = list[Math.abs(seed) % list.length];
  for (const [name, value] of Object.entries(vars)) {
    text = text.replaceAll(`{${name}}`, value);
  }
  return text;
}

export function statusBanner(items: AlarmItem[], today: YMD): string {
  const tracked = items.filter((item) => !item.canceledInTime);
  if (tracked.length === 0) return "Add your first subscription and I'll watch it for you.";
  const due = tracked
    .map((item) => {
      const charge = chargeDateOf(item);
      return charge ? { item, days: diffDays(today, charge) } : null;
    })
    .filter((entry): entry is { item: AlarmItem; days: number } => Boolean(entry) && entry!.days >= 0 && entry!.days <= 7)
    .sort((a, b) => a.days - b.days || a.item.name.localeCompare(b.item.name));
  if (due.length === 0) return "Nice work 💪 Nothing renews this week, so your money stays put.";
  const soonest = due[0];
  const when = soonest.days === 0 ? "today" : soonest.days === 1 ? "tomorrow" : `in ${soonest.days} days`;
  const extra = due.length > 1 ? ` +${due.length - 1} more` : "";
  return `Heads up: ${soonest.item.name} renews ${when}. Cancel or keep, your call.${extra}`;
}

export function encourage(amount: number): string {
  if (amount <= 0) return "Let's catch your first one.";
  if (amount < 25) return "Nice start.";
  if (amount < 75) return "You're on a roll.";
  if (amount < 250) return "That's a solid save.";
  if (amount < 500) return "That's a car payment.";
  if (amount < 800) return "That's a weekend trip.";
  if (amount < 1500) return "That's a real cushion.";
  return "That's a big win for your household.";
}

export function milestoneLine(milestone: number, saved: number): string | null {
  if (milestone >= 1000) return "Congrats, $1,000 club!";
  if (milestone >= 500) return "Congrats, $500 club!";
  if (milestone >= 100) return `Congrats, you just dodged ${formatMoney(saved)}!`;
  return null;
}
