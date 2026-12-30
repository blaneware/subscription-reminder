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

export function milestoneLine(amount: number): string | null {
  if (amount >= 1000) return "Congrats, $1,000 club!";
  if (amount >= 500) return "Congrats, $500 club!";
  if (amount >= 100) return "Congrats, you just dodged $100!";
  return null;
}
