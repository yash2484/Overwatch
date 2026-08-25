#!/usr/bin/env node
/**
 * Export the read-only console demo as static files for GitHub Pages.
 *
 * The console never writes. It calls five GET routes, and for a frozen scene pair every
 * response is constant, so the API can be replaced by files on a static host. This script
 * walks those routes against a running backend and writes the result into
 * `frontend/public/api/`, which Vite copies verbatim into `dist/`.
 *
 * The snapshot is committed. CI builds the frontend from it and never needs a backend,
 * a database, or credentials.
 *
 * Files get real extensions (`aois.json`, not `aois`) because a static host cannot serve
 * one path as both a JSON file and a directory. `frontend/src/api/client.ts` appends the
 * matching suffix when VITE_STATIC_SNAPSHOT is set. See IS_SNAPSHOT there.
 *
 *   docker compose up -d postgis redis api
 *   node scripts/export-demo-snapshot.mjs                    # defaults to :8001
 *   API=http://127.0.0.1:8000 node scripts/export-demo-snapshot.mjs
 */

import { mkdir, writeFile, rm } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const API = process.env.API ?? "http://127.0.0.1:8001";
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(ROOT, "frontend/public/api");

let written = 0;
let bytes = 0;

async function save(relPath, data) {
  const target = resolve(OUT, relPath);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, data);
  written += 1;
  bytes += data.length;
  const kb = (data.length / 1024).toFixed(1).padStart(8);
  console.log(`  ${kb} KB  api/${relPath}`);
}

async function getJson(route) {
  const res = await fetch(`${API}${route}`);
  if (!res.ok) throw new Error(`GET ${route} -> ${res.status} ${res.statusText}`);
  return res.json();
}

async function getBinary(route) {
  const res = await fetch(`${API}${route}`);
  if (!res.ok) throw new Error(`GET ${route} -> ${res.status} ${res.statusText}`);
  return Buffer.from(await res.arrayBuffer());
}

console.log(`Exporting demo snapshot from ${API}\n`);

// Fail loudly and early rather than writing a half-populated snapshot.
try {
  const health = await fetch(`${API}/health`);
  if (!health.ok) throw new Error(`health -> ${health.status}`);
} catch (cause) {
  console.error(
    `Cannot reach the API at ${API}.\n` +
      `Start it with:  docker compose up -d postgis redis api\n` +
      `Or point this script elsewhere:  API=http://127.0.0.1:8000 node scripts/export-demo-snapshot.mjs\n`,
  );
  process.exit(1);
}

// Rebuild from scratch so a removed AOI cannot leave a stale file behind.
await rm(OUT, { recursive: true, force: true });

const aois = await getJson("/aois");
await save("aois.json", JSON.stringify(aois));

const sceneIds = new Set();

for (const aoi of aois) {
  const slug = aoi.slug;

  const scenes = await getJson(`/aois/${slug}/scenes`);
  await save(`aois/${slug}/scenes.json`, JSON.stringify(scenes));
  for (const scene of scenes) sceneIds.add(scene.id);

  const detections = await getJson(`/aois/${slug}/detections`);
  await save(`aois/${slug}/detections.json`, JSON.stringify(detections));

  // An AOI with no validated brief 404s. That is a legitimate state, not a failure:
  // write nothing and let the console render its empty state exactly as it does live.
  try {
    const brief = await getJson(`/aois/${slug}/brief`);
    await save(`aois/${slug}/brief.json`, JSON.stringify(brief));
  } catch {
    console.log(`           --  api/aois/${slug}/brief.json (no validated brief, skipped)`);
  }
}

for (const id of [...sceneIds].sort((a, b) => a - b)) {
  await save(`scenes/${id}/image.png`, await getBinary(`/scenes/${id}/image`));
}

console.log(
  `\n${written} files, ${(bytes / 1048576).toFixed(2)} MB written to frontend/public/api/\n` +
    `Build the snapshot with:  cd frontend && npm run build:snapshot`,
);
