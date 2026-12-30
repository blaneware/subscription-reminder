import type { AlarmItem } from "./types";

export type Badge = {
  id: string;
  name: string;
  detail: string;
};

export const BADGES: Badge[] = [
  { id: "first", name: "First Catch", detail: "Added your first trial or promo." },
  { id: "slayer", name: "Trial Slayer", detail: "Caught 5 trials or promos." },
  { id: "club100", name: "$100 Club", detail: "Dodged $100." },
  { id: "club500", name: "$500 Club", detail: "Dodged $500." },
  { id: "club1000", name: "$1,000 Club", detail: "Dodged $1,000." },
  { id: "fee", name: "Card Fee Dodger", detail: "Tracked a $0 first-year fee." },
  { id: "apr", name: "0% APR Pro", detail: "Tracked a 0% APR promo." },
  { id: "helper", name: "Helper", detail: "A friend opened your invite." },
  { id: "ambassador", name: "Ambassador", detail: "Five friends opened your invite." },
];

export function earnedBadges(input: {
  items: AlarmItem[];
  protecting: number;
  saved: number;
  friendsHelped: number;
}): Badge[] {
  const earned: Badge[] = [];
  if (input.items.length >= 1) earned.push(BADGES[0]);
  if (input.items.length >= 5) earned.push(BADGES[1]);
  if (input.saved >= 100) earned.push(BADGES[2]);
  if (input.saved >= 500) earned.push(BADGES[3]);
  if (input.saved >= 1000) earned.push(BADGES[4]);
  if (input.items.some((item) => item.kind === "annual_fee")) earned.push(BADGES[5]);
  if (input.items.some((item) => item.kind === "apr")) earned.push(BADGES[6]);
  if (input.friendsHelped >= 1) earned.push(BADGES[7]);
  if (input.friendsHelped >= 5) earned.push(BADGES[8]);
  return earned;
}

export function nextBadge(earned: Badge[]): { badge: Badge; label: string } | null {
  const have = new Set(earned.map((badge) => badge.id));
  const next = BADGES.find((badge) => !have.has(badge.id));
  if (!next) return null;
  return { badge: next, label: next.name };
}

export function badgeProgress(input: {
  items: AlarmItem[];
  protecting: number;
  saved: number;
  friendsHelped: number;
}): { label: string; value: number; max: number } {
  if (input.items.length < 1) return { label: "First Catch", value: 0, max: 1 };
  if (input.items.length < 5) return { label: "Trial Slayer", value: input.items.length, max: 5 };
  if (input.saved < 100) return { label: "$100 Club", value: input.saved, max: 100 };
  if (input.saved < 500) return { label: "$500 Club", value: input.saved, max: 500 };
  if (input.saved < 1000) return { label: "$1,000 Club", value: input.saved, max: 1000 };
  if (input.friendsHelped < 1) return { label: "Helper", value: 0, max: 1 };
  if (input.friendsHelped < 5) return { label: "Ambassador", value: input.friendsHelped, max: 5 };
  return { label: "All badges earned", value: 1, max: 1 };
}
