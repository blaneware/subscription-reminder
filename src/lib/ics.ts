import { addDays, parseISODate, toISODate, type YMD } from "./dates";
import { chargeDateOf, formatMoney, costBreakdown } from "./money";
import type { AlarmItem } from "./types";
import { todayLocal } from "./dates";

function stamp(date = new Date()): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function fold(line: string): string {
  if (line.length <= 74) return line;
  const parts = [line.slice(0, 74)];
  let rest = line.slice(74);
  while (rest.length > 0) {
    parts.push(` ${rest.slice(0, 73)}`);
    rest = rest.slice(73);
  }
  return parts.join("\r\n");
}

function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function ymdCompact(date: YMD): string {
  return toISODate(date).replace(/-/g, "");
}

export function eventText(item: AlarmItem): { summary: string; description: string } {
  const cost = costBreakdown(item, todayLocal());
  if (item.kind === "signup_bonus") {
    const bonus = formatMoney(cost.chargeAmount);
    const left = Math.max(0, (item.minSpend ?? 0) - (item.spentSoFar ?? 0));
    return {
      summary: `${item.name}: ${bonus} bonus deadline`,
      description: `${item.name} spend deadline. Bonus ${bonus}. ${formatMoney(left)} left to spend, based on the amounts you entered. Check the issuer for the official terms.`,
    };
  }
  const amount =
    item.kind === "apr"
      ? `${formatMoney(cost.chargeAmount)} estimated interest`
      : formatMoney(cost.chargeAmount);
  const action =
    item.kind === "apr" || item.kind === "annual_fee"
      ? "Call the number on the back of the card or use the issuer app to pay off, downgrade, or product-change before this posts."
      : `Cancel or manage: ${item.cancelUrl || "Use the official account page, or Apple, Google Play, Roku, or PayPal if they bill you."}`;
  const verb = item.kind === "subscription" ? "renew" : "charge";
  return {
    summary: `${item.name}: ${amount} ${verb}`,
    description: `${item.name} is set to ${verb} ${amount}. ${action}`,
  };
}

function alarmLines(summary: string, days: number[]): string[] {
  return days.flatMap((day) => [
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeText(`${day} day${day === 1 ? "" : "s"} left: ${summary}`)}`,
    `TRIGGER:-P${day}D`,
    "END:VALARM",
  ]);
}

function vevent(item: AlarmItem, charge: YMD): string {
  const { summary, description } = eventText(item);
  const end = addDays(charge, 1);
  const uid = `${item.id}@trial-alarm`;
  const days = item.kind === "signup_bonus" ? [30, 14, 3] : [3, 1];
  const lines = [
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${stamp()}`,
    `DTSTART;VALUE=DATE:${ymdCompact(charge)}`,
    `DTEND;VALUE=DATE:${ymdCompact(end)}`,
    `SUMMARY:${escapeText(summary)}`,
    `DESCRIPTION:${escapeText(description)}`,
    ...alarmLines(summary, days),
    "END:VEVENT",
  ];
  return lines.map(fold).join("\r\n");
}

export function buildIcs(items: AlarmItem[]): string {
  const events = items
    .filter((item) => !item.canceledInTime)
    .map((item) => {
      const charge = chargeDateOf(item);
      return charge ? vevent(item, charge) : null;
    })
    .filter((event): event is string => Boolean(event));

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Subscription Reminder//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...events,
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export function downloadIcs(filename: string, items: AlarmItem[]): boolean {
  const dated = items.filter((item) => chargeDateOf(item) && parseISODate(item.startDate));
  if (dated.length === 0) return false;
  const blob = new Blob([buildIcs(dated)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return true;
}
