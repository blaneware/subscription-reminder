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
  const amount =
    item.kind === "apr"
      ? `${formatMoney(cost.chargeAmount)} estimated interest`
      : formatMoney(cost.chargeAmount);
  const action =
    item.kind === "apr" || item.kind === "annual_fee"
      ? "Call the number on the back of the card or use the issuer app to pay off, downgrade, or product-change before this posts."
      : `Cancel or manage: ${item.cancelUrl || "Use the official account page, or Apple, Google Play, Roku, or PayPal if they bill you."}`;
  return {
    summary: `${item.name}: ${amount} charge`,
    description: `${item.name} is set to charge ${amount}. ${action}`,
  };
}

function vevent(item: AlarmItem, charge: YMD): string {
  const { summary, description } = eventText(item);
  const end = addDays(charge, 1);
  const uid = `${item.id}@trial-alarm`;
  const lines = [
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${stamp()}`,
    `DTSTART;VALUE=DATE:${ymdCompact(charge)}`,
    `DTEND;VALUE=DATE:${ymdCompact(end)}`,
    `SUMMARY:${escapeText(summary)}`,
    `DESCRIPTION:${escapeText(description)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeText(`3 days left: ${summary}`)}`,
    "TRIGGER:-P3D",
    "END:VALARM",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeText(`Tomorrow: ${summary}`)}`,
    "TRIGGER:-P1D",
    "END:VALARM",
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
