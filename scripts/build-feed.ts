#!/usr/bin/env -S tsx
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildFeed } from "../src/feed.ts";
import { buildArchive, summarizeArchive } from "../src/archive.ts";
import { loadAllEntries, pruneOldEntries } from "../src/entries.ts";
import type { Archive, State, Route } from "../src/types.ts";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");

async function main() {
  const today = new Date().toISOString().slice(0, 10);
  const state: State = JSON.parse(
    await readFile(path.join(REPO_ROOT, "state.json"), "utf8")
  );
  const route: Route = JSON.parse(
    await readFile(path.join(REPO_ROOT, "routes", `${state.route}.json`), "utf8")
  );
  const entriesDir = path.join(REPO_ROOT, "entries");
  const deleted = await pruneOldEntries(entriesDir, today);
  if (deleted.length > 0) {
    console.log(`pruned ${deleted.length} old entr${deleted.length === 1 ? "y" : "ies"}`);
  }
  const entries = await loadAllEntries(entriesDir, today);

  const archiveDir = path.join(REPO_ROOT, "archive");
  await mkdir(archiveDir, { recursive: true });
  if (state.mode === "resting") {
    const archivePath = path.join(archiveDir, `${route.id}.json`);
    const existing = await readFile(archivePath, "utf8").then((t) => JSON.parse(t) as Archive, () => null);
    const archive = buildArchive({ state, route, entries, existing });
    await writeFile(archivePath, JSON.stringify(archive, null, 2) + "\n");
  }
  const archives = await Promise.all(
    (await readdir(archiveDir)).filter((f) => f.endsWith(".json"))
      .map(async (f) => JSON.parse(await readFile(path.join(archiveDir, f), "utf8")) as Archive),
  );
  const pilgrimages = archives.map(summarizeArchive);

  const feed = buildFeed({ state, route, entries, today, pilgrimages });
  await writeFile(
    path.join(REPO_ROOT, "feed.json"),
    JSON.stringify(feed, null, 2) + "\n"
  );
  console.log(`feed.json built — ${feed.entries.length} entries, duck at ${feed.duck.stageName}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
