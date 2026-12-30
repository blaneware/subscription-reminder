import { TAGLINE, TAGLINE_SUB } from "./brand";

export const SITE_URL = "https://blaneware.github.io/subscription-reminder";
export const API_URL = "https://subscription-reminder.apps.grok.bot";

export function confirmUrl(token: string): string {
  return `${SITE_URL}/confirm/?token=${encodeURIComponent(token)}`;
}

export function unsubscribeUrl(token: string): string {
  return `${SITE_URL}/unsubscribe/?token=${encodeURIComponent(token)}`;
}

export function oneClickUnsubscribeUrl(token: string): string {
  return `${API_URL}/api/unsubscribe?token=${encodeURIComponent(token)}`;
}

export function confirmationText(
  serviceName: string,
  chargeDate: string,
  confirm: string,
  unsubscribe: string,
  reminderKind: "charge" | "bonus" = "charge",
): string {
  const when =
    reminderKind === "bonus"
      ? `${serviceName} spend deadline is ${chargeDate}.`
      : `${serviceName} charges on ${chargeDate}.`;
  return [
    "Confirm your Subscription Reminder.",
    TAGLINE,
    TAGLINE_SUB,
    "",
    when,
    "Open this link to turn the reminder on:",
    confirm,
    "",
    "If you did not ask for this, ignore this email or unsubscribe:",
    unsubscribe,
    "",
    "Subscription Reminder stores only the email, item name, and charge date.",
  ].join("\n");
}

export function reminderText(
  serviceName: string,
  chargeDate: string,
  days: number,
  unsubscribe: string,
  reminderKind: "charge" | "bonus" = "charge",
): string {
  if (reminderKind === "bonus") {
    return [
      TAGLINE,
      TAGLINE_SUB,
      "",
      `${serviceName} spend deadline is in ${days} day${days === 1 ? "" : "s"}, on ${chargeDate}.`,
      "Check the amount you still need to spend. Use the terms from your card offer. This reminder does not guess those terms.",
      "",
      `Unsubscribe: ${unsubscribe}`,
    ].join("\n");
  }
  return [
    TAGLINE,
    TAGLINE_SUB,
    "",
    `${serviceName} charges in ${days} day${days === 1 ? "" : "s"}, on ${chargeDate}.`,
    "Cancel on the official page before that date if you do not want the charge.",
    "",
    `Unsubscribe: ${unsubscribe}`,
  ].join("\n");
}

