export function isAppleMobile(userAgent: string, platform: string, maxTouchPoints: number): boolean {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true;
  return platform === "MacIntel" && maxTouchPoints > 1;
}

export function isStandaloneDisplay(displayModeStandalone: boolean, navigatorStandalone: boolean): boolean {
  return displayModeStandalone || navigatorStandalone;
}

export function needsHomeScreenForAlerts(input: {
  userAgent: string;
  platform: string;
  maxTouchPoints: number;
  displayModeStandalone: boolean;
  navigatorStandalone: boolean;
}): boolean {
  return isAppleMobile(input.userAgent, input.platform, input.maxTouchPoints)
    && !isStandaloneDisplay(input.displayModeStandalone, input.navigatorStandalone);
}
