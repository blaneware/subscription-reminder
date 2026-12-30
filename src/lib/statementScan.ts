import { matchService } from "./serviceMatch";
import type { FoundSubscription } from "./scanTypes";
import type { BillingCycle } from "./types";

export type StatementRow = {
  date: string;
  description: string;
  amount: number;
};

export function parseCsv(text: string): StatementRow[] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return [];
  const header = splitCsvLine(lines[0]).map((cell) => cell.trim().toLowerCase());
  const dateIdx = header.findIndex((cell) => /date|posted/.test(cell));
  const descIdx = header.findIndex((cell) => /desc|merchant|name|memo|payee/.test(cell));
  const amountIdx = header.findIndex((cell) => /amount|debit|withdrawal/.test(cell));
  if (dateIdx < 0 || descIdx < 0 || amountIdx < 0) return [];
  return lines.slice(1).flatMap((line) => {
    const cells = splitCsvLine(line);
    const date = normalizeDate(cells[dateIdx] ?? "");
    const description = (cells[descIdx] ?? "").trim();
    const amount = parseAmount(cells[amountIdx] ?? "");
    if (!date || !description || amount == null || amount === 0) return [];
    return [{ date, description, amount: Math.abs(amount) }];
  });
}

export function rowsFromText(text: string): StatementRow[] {
  const rows: StatementRow[] = [];
  const pattern = /(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4})\s+(.{3,80}?)\s+(-?\$?\s?\d{1,6}\.\d{2})/g;
  for (const match of text.matchAll(pattern)) {
    const date = normalizeDate(match[1]);
    const amount = parseAmount(match[3]);
    if (!date || amount == null) continue;
    rows.push({ date, description: match[2].trim(), amount: Math.abs(amount) });
  }
  return rows;
}

export function findRecurring(rows: StatementRow[]): FoundSubscription[] {
  const groups = new Map<string, StatementRow[]>();
  for (const row of rows) {
    const key = merchantKey(row.description);
    if (!key) continue;
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }
  const found: FoundSubscription[] = [];
  for (const [key, list] of groups) {
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
    if (sorted.length < 2) continue;
    const amounts = sorted.map((row) => row.amount);
    const typical = amounts[amounts.length - 1];
    if (!amounts.every((amount) => similarAmount(amount, typical))) continue;
    const gaps = sorted.slice(1).map((row, index) => dayGap(sorted[index].date, row.date));
    const cycle = cycleFromGaps(gaps);
    if (!cycle) continue;
    const last = sorted[sorted.length - 1];
    const matched = matchService(last.description);
    const stable = gaps.every((gap) => cycle === "monthly" ? gap >= 25 && gap <= 35 : gap >= 350 && gap <= 380);
    found.push({
      id: `statement-${key}`,
      serviceId: matched?.id ?? null,
      name: matched?.name ?? titleCase(key),
      price: typical,
      cycle,
      nextCharge: nextChargeOnOrAfter(last.date, cycle, todayIso()),
      trialEnd: null,
      confidence: matched && sorted.length >= 3 && stable ? "high" : matched || sorted.length >= 3 ? "medium" : "low",
      source: "statement",
    });
  }
  return found.sort((a, b) => a.name.localeCompare(b.name));
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      quoted = !quoted;
      continue;
    }
    if (char === "," && !quoted) {
      cells.push(current);
      current = "";
      continue;
    }
    current += char;
  }
  cells.push(current);
  return cells;
}

function normalizeDate(value: string): string | null {
  const iso = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(iso);
  if (!match) return null;
  const year = match[3].length === 2 ? `20${match[3]}` : match[3];
  return `${year}-${match[1].padStart(2, "0")}-${match[2].padStart(2, "0")}`;
}

function parseAmount(value: string): number | null {
  const cleaned = value.replace(/[$,\s]/g, "");
  if (!cleaned || cleaned === "-") return null;
  const amount = Number(cleaned);
  return Number.isFinite(amount) ? amount : null;
}

function merchantKey(description: string): string {
  return description
    .toUpperCase()
    .replace(/\b(POS|DEBIT|CREDIT|ACH|PURCHASE|PAYMENT|RECURRING|CHECKCARD|VISA|MASTERCARD)\b/g, " ")
    .replace(/[^A-Z+ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);
}

function similarAmount(left: number, right: number): boolean {
  return Math.abs(left - right) <= Math.max(1, right * 0.08);
}

function dayGap(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
}

function cycleFromGaps(gaps: number[]): BillingCycle | null {
  if (gaps.length === 0) return null;
  if (gaps.every((gap) => gap >= 25 && gap <= 35)) return "monthly";
  if (gaps.every((gap) => gap >= 350 && gap <= 380)) return "yearly";
  return null;
}

function addCycle(date: string, cycle: BillingCycle): string {
  const next = new Date(`${date}T00:00:00Z`);
  if (cycle === "yearly") next.setUTCFullYear(next.getUTCFullYear() + 1);
  else if (cycle === "weekly") next.setUTCDate(next.getUTCDate() + 7);
  else next.setUTCMonth(next.getUTCMonth() + 1);
  return next.toISOString().slice(0, 10);
}

function nextChargeOnOrAfter(last: string, cycle: BillingCycle, today: string): string {
  let next = addCycle(last, cycle);
  for (let step = 0; step < 24 && next < today; step += 1) next = addCycle(next, cycle);
  return next;
}

function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function titleCase(value: string): string {
  return value.toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());
}
