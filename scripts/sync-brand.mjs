import { readFile, writeFile } from "node:fs/promises";

const brand = await readFile("src/lib/brand.ts", "utf8");
const tagline = brand.match(/export const TAGLINE = "([^"]+)"/)?.[1];
const subline = brand.match(/export const TAGLINE_SUB = "([^"]+)"/)?.[1];
const title = brand.match(/export const APP_TITLE = "([^"]+)"/)?.[1];
if (!tagline || !subline || !title) {
  throw new Error("brand.ts must export TAGLINE, TAGLINE_SUB, and APP_TITLE as plain strings.");
}

const manifestPath = "public/manifest.webmanifest";
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
manifest.description = tagline;
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

const pkgPath = "package.json";
const pkg = JSON.parse(await readFile(pkgPath, "utf8"));
pkg.description = `${title}. ${tagline}`;
await writeFile(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);

const readmePath = "README.md";
const readme = await readFile(readmePath, "utf8");
const nextReadme = readme.replace(
  /^Subscription Reminder by The Subscription Guy \(@MrSubscriptions\)\. .*$/m,
  `${title} (@MrSubscriptions). ${tagline} ${subline} Track subscriptions, free trials, intro prices, promo APRs, first-year card fees, and card sign-up bonuses. It watches every subscription, trial, promo rate, and card bonus in one place. The tagline lives in \`src/lib/brand.ts\`.`,
);
if (!nextReadme.includes(tagline) || !nextReadme.includes(subline)) {
  throw new Error("README tagline line was not updated.");
}
await writeFile(readmePath, nextReadme);
console.log(`sync-brand: ${tagline}`);
