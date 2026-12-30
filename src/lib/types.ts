export type PromoKind = "trial" | "intro" | "apr" | "annual_fee";
export type BillingCycle = "weekly" | "monthly" | "yearly";
export type LengthUnit = "days" | "months";

export type AlarmItem = {
  id: string;
  serviceId: string | null;
  name: string;
  kind: PromoKind;
  startDate: string;
  lengthValue: number | null;
  lengthUnit: LengthUnit | null;
  endDate: string | null;
  amount: number;
  apr: number | null;
  balance: number | null;
  cycle: BillingCycle;
  cancelUrl: string;
  calendarAdded: boolean;
  canceledInTime: boolean;
  canceledAt: string | null;
  example: boolean;
  createdAt: string;
};

export type AppState = {
  version: 1;
  items: AlarmItem[];
  inviteCode: string;
  visitorId: string;
  friendsHelped: number;
  visitCount: number;
  lastOpenDate: string | null;
  seenBadges: string[];
  celebratedMilestones: number[];
  celebratedFriends: number;
  welcomeSeenOn: string | null;
  installDismissed: boolean;
  pushEnabled: boolean;
  shareServiceNames: boolean;
  perkEmailJoined: boolean;
};
