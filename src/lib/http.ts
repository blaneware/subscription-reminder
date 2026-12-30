const ALLOWED_ORIGINS = new Set([
  "https://subscription-reminder.apps.grok.bot",
  "https://blaneware.github.io",
]);
const PAGES_PREFIX = "https://blaneware.github.io/subscription-reminder";

function pagesRefererOk(referer: string): boolean {
  return referer === PAGES_PREFIX || referer.startsWith(`${PAGES_PREFIX}/`);
}

export function corsHeaders(request?: Request): HeadersInit {
  const origin = request?.headers.get("origin") ?? "";
  const referer = request?.headers.get("referer") ?? "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "content-type, x-sr-token",
    Vary: "Origin",
  };
  if (origin === "https://subscription-reminder.apps.grok.bot") {
    headers["Access-Control-Allow-Origin"] = origin;
  } else if (origin === "https://blaneware.github.io" && pagesRefererOk(referer)) {
    headers["Access-Control-Allow-Origin"] = origin;
  } else if (request) {
    const host = new URL(request.url).hostname;
    if (
      (host === "localhost" || host === "127.0.0.1") &&
      (origin.startsWith("http://localhost:") || origin.startsWith("http://127.0.0.1:"))
    ) {
      headers["Access-Control-Allow-Origin"] = origin;
    }
  }
  return headers;
}

export function json(data: unknown, status = 200, request?: Request): Response {
  return Response.json(data, { status, headers: corsHeaders(request) });
}

export function options(request?: Request): Response {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}

export function cleanEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length < 5 || email.length > 120) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

export function cleanText(value: unknown, max = 80): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim().replace(/\s+/g, " ");
  if (!text || text.length > max) return null;
  return text;
}

export function readCookie(request: Request, name: string): string {
  const raw = request.headers.get("cookie") ?? "";
  for (const part of raw.split(";")) {
    const trimmed = part.trim();
    const split = trimmed.indexOf("=");
    if (split < 0) continue;
    if (trimmed.slice(0, split) !== name) continue;
    try {
      return decodeURIComponent(trimmed.slice(split + 1));
    } catch {
      return "";
    }
  }
  return "";
}

export function originAllowed(request: Request): boolean {
  const origin = request.headers.get("origin") ?? "";
  if (ALLOWED_ORIGINS.has(origin)) return true;
  const host = new URL(request.url).hostname;
  if (host !== "localhost" && host !== "127.0.0.1") return false;
  return origin.startsWith("http://localhost:") || origin.startsWith("http://127.0.0.1:");
}

export function clientKey(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim() ?? "";
  if (realIp) return realIp;
  const forwarded = request.headers.get("x-forwarded-for")?.split(",").map((part) => part.trim()).filter(Boolean) ?? [];
  return forwarded.at(-1) || "local";
}
