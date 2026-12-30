import { githubActionsTokenOk } from "../../../../lib/githubOidc";
import { json, options } from "../../../../lib/http";
import { dispatchReminders } from "../../../../lib/reminderDispatch";
import { dispatchDue } from "../../../../lib/pushDispatch";

export function OPTIONS(request: Request) {
  return options(request);
}

export async function POST(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!(await githubActionsTokenOk(token).catch(() => false))) {
    return json({ error: "Not allowed." }, 401, request);
  }
  const reminders = await dispatchReminders();
  const push = await dispatchDue();
  return json({ ok: true, ...reminders, push }, 200, request);
}
