export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const flag = globalThis as { __trialAlarmPushLoop?: boolean };
  if (flag.__trialAlarmPushLoop) return;
  flag.__trialAlarmPushLoop = true;

  const tick = async () => {
    try {
      const { dispatchDue } = await import("./lib/pushDispatch");
      const { dispatchReminders } = await import("./lib/reminderDispatch");
      await dispatchDue();
      await dispatchReminders();
    } catch {
      // A missed check should not crash the app. Calendar files stay the fallback.
    }
  };

  setTimeout(() => {
    void tick();
  }, 30_000);
  setInterval(() => {
    void tick();
  }, 15 * 60 * 1000);
}
