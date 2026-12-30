export type ThemeChoice = "auto" | "light" | "dark";

export const THEME_KEY = "trial-alarm-theme";

export function readThemeChoice(value: string | null): ThemeChoice {
  return value === "light" || value === "dark" || value === "auto" ? value : "auto";
}

export function nextThemeChoice(choice: ThemeChoice): ThemeChoice {
  if (choice === "auto") return "light";
  if (choice === "light") return "dark";
  return "auto";
}

export function themeIsDark(choice: ThemeChoice, systemDark: boolean): boolean {
  return choice === "dark" || (choice === "auto" && systemDark);
}

export function applyTheme(choice: ThemeChoice): void {
  const dark = themeIsDark(choice, window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.setAttribute("data-theme", choice);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", dark ? "#14130f" : "#F7F3E8");
}
