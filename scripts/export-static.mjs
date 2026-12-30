import { cp, mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { spawn } from "node:child_process";

const apiDir = "src/app/api";
const backup = ".api-backup";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
const api = process.env.NEXT_PUBLIC_API_BASE || "";

function run(command, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit", env: { ...process.env, ...env } });
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${command} failed`))));
  });
}

async function rewrite(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      await rewrite(path);
      continue;
    }
    if (!/\.(css|html|js|json|webmanifest|txt|xml)$/.test(entry.name)) continue;
    let text = await readFile(path, "utf8");
    if (basePath) {
      text = text.replaceAll("url(/fonts/", `url(${basePath}/fonts/`);
      text = text.replaceAll('url("/fonts/', `url("${basePath}/fonts/`);
      text = text.replaceAll('"start_url": "/"', `"start_url": "${basePath}/"`);
      text = text.replaceAll('"scope": "/"', `"scope": "${basePath}/"`);
      text = text.replaceAll('"/icon-192.png"', `"${basePath}/icon-192.png"`);
      text = text.replaceAll('"/icon-512.png"', `"${basePath}/icon-512.png"`);
      text = text.replaceAll('"/icon-', `"${basePath}/icon-`);
      text = text.replaceAll('"/manifest.webmanifest"', `"${basePath}/manifest.webmanifest"`);
    }
    await writeFile(path, text);
  }
}

await rm(backup, { recursive: true, force: true });
await rename(apiDir, backup);
try {
  await run("npx", ["next", "build"], {
    STATIC_EXPORT: "1",
    NEXT_PUBLIC_API_BASE: api,
    NEXT_PUBLIC_BASE_PATH: basePath,
    NEXT_PUBLIC_CANONICAL_ORIGIN: process.env.NEXT_PUBLIC_CANONICAL_ORIGIN || "https://blaneware.github.io/subscription-reminder",
  });
  await rm("dist-static", { recursive: true, force: true });
  await mkdir("dist-static", { recursive: true });
  await cp("out", "dist-static", { recursive: true });
  await writeFile("dist-static/config.js", `window.TRIAL_ALARM_API = ${JSON.stringify(api)};\n`);
  await writeFile("dist-static/.nojekyll", "");
  await rewrite("dist-static");
  console.log("Static export written to dist-static/");
} finally {
  await rename(backup, apiDir);
}
