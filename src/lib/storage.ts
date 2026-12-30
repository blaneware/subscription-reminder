import { ITEM_KINDS, type AlarmItem, type AppState, type PromoKind } from "./types";

const KEY = "trial-alarm-v1";

export function randomCode(length = 8): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

export function emptyState(): AppState {
  return {
    version: 1,
    items: [],
    inviteCode: randomCode(),
    visitorId: randomCode(12),
    friendsHelped: 0,
    visitCount: 0,
    lastOpenDate: null,
    seenBadges: [],
    celebratedMilestones: [],
    celebratedFriends: 0,
    welcomeSeenOn: null,
    installDismissed: false,
    pushEnabled: false,
    shareServiceNames: false,
    perkEmailJoined: false,
  };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const base = emptyState();
    return {
      ...base,
      ...parsed,
      version: 1,
      items: Array.isArray(parsed.items) ? parsed.items.filter(isItem).map(normalizeItem) : [],
      inviteCode: parsed.inviteCode || base.inviteCode,
      visitorId: parsed.visitorId || base.visitorId,
      celebratedFriends: typeof parsed.celebratedFriends === "number" ? parsed.celebratedFriends : 0,
    };
  } catch {
    return emptyState();
  }
}

export function saveState(state: AppState): void {
  localStorage.setItem(KEY, JSON.stringify(state));
}

function isItem(value: unknown): value is AlarmItem {
  if (!value || typeof value !== "object") return false;
  const item = value as AlarmItem;
  return typeof item.id === "string" && typeof item.name === "string" && typeof item.startDate === "string";
}

function normalizeItem(item: AlarmItem): AlarmItem {
  const kind = ITEM_KINDS.includes(item.kind) ? item.kind : ("trial" as PromoKind);
  return {
    ...item,
    kind,
    priceHikeNote: typeof item.priceHikeNote === "string" ? item.priceHikeNote : null,
    bonusAmount: typeof item.bonusAmount === "number" ? item.bonusAmount : null,
    minSpend: typeof item.minSpend === "number" ? item.minSpend : null,
    spentSoFar: typeof item.spentSoFar === "number" ? item.spentSoFar : null,
  };
}

export function exportList(items: AlarmItem[]): string {
  return JSON.stringify({ app: "trial-alarm", version: 1, items }, null, 2);
}

export function importList(raw: string): AlarmItem[] {
  const parsed = JSON.parse(raw) as { items?: unknown };
  if (!parsed || !Array.isArray(parsed.items)) throw new Error("That file is not a Subscription Reminder list.");
  const items = parsed.items.filter(isItem).map(normalizeItem);
  if (items.length === 0) throw new Error("No saved items were found in that file.");
  return items;
}

export function apiBase(): string {
  if (typeof window === "undefined") return "";
  const fromWindow = (window as unknown as { TRIAL_ALARM_API?: string }).TRIAL_ALARM_API;
  return (fromWindow || "").replace(/\/$/, "");
}
