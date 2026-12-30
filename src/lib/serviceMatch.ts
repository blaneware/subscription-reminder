import { SERVICES, serviceById } from "./services";

const ALIASES: Record<string, string[]> = {
  netflix: ["netflix"],
  spotify: ["spotify"],
  hulu: ["hulu"],
  disney: ["disney+", "disney plus", "disneyplus"],
  hbomax: ["hbo max", "hbomax", "max.com"],
  paramount: ["paramount"],
  peacock: ["peacock"],
  youtube: ["youtube premium", "youtube"],
  youtubetv: ["youtube tv", "youtubetv"],
  prime: ["amazon prime", "prime video", "amzn prime"],
  instacart: ["instacart"],
  applemusic: ["apple music"],
  appletv: ["apple tv"],
  audible: ["audible"],
  siriusxm: ["siriusxm", "sirius xm"],
  microsoft: ["microsoft 365", "microsoft", "xbox game pass"],
  adobe: ["adobe"],
  peloton: ["peloton"],
  xbox: ["xbox", "game pass"],
  playstation: ["playstation", "sony playstation"],
  chatgpt: ["chatgpt", "openai"],
  planet: ["planet fitness"],
  sling: ["sling"],
  crunchyroll: ["crunchyroll"],
};

export function matchService(text: string): { id: string; name: string } | null {
  const haystack = text.toLowerCase();
  const ranked = SERVICES.flatMap((service) => {
    const aliases = ALIASES[service.id] ?? [service.name.toLowerCase()];
    return aliases.map((alias) => ({ id: service.id, name: service.name, alias }));
  }).sort((left, right) => right.alias.length - left.alias.length);
  const hit = ranked.find((entry) => haystack.includes(entry.alias));
  return hit ? { id: hit.id, name: hit.name } : null;
}

export function cancelUrlFor(serviceId: string | null): string {
  return serviceById(serviceId)?.cancelUrl ?? "";
}
