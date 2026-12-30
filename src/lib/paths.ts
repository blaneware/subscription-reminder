export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const CANONICAL_ORIGIN = (
  process.env.NEXT_PUBLIC_CANONICAL_ORIGIN || "https://blaneware.github.io/subscription-reminder"
).replace(/\/$/, "");

export function withBase(path: string): string {
  if (!path.startsWith("/")) return path;
  return `${BASE_PATH}${path}`;
}

export function canonicalUrl(path: string): string {
  const clean = path === "/" ? "/" : path.endsWith("/") ? path : `${path}/`;
  return `${CANONICAL_ORIGIN}${clean === "/" ? "/" : clean}`;
}
