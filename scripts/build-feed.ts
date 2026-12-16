#!/usr/bin/env -S tsx
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildFeed } from "../src/feed.ts";
import { summarizeArchive } from "../src/archive.ts";
import { writeRestArchive } from "../src/archive-io.ts";
import { loadAllEntries, pruneOldEntries } from "../src/entries.ts";
import { mainFeedItems, thresholdItems } from "../src/follow.ts";
import { toAtom } from "../src/atom.ts";
import { almanacEvents } from "../src/almanac.ts";
import { toIcs } from "../src/ics.ts";
import type { Archive, State, Route } from "../src/types.ts";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");
const CDN_BASE = "https://cdn.jsdelivr.net/gh/walktalkmeditate/rubberduck-walk@main";
const TAG = "tag:pilgrimapp.org,2026:walk";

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
    await writeRestArchive(REPO_ROOT, state, route, entries);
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

  const followItems = mainFeedItems(entries);
  await writeFile(
    path.join(REPO_ROOT, "feed.xml"),
    toAtom({ id: `${TAG}/feed`, selfUrl: `${CDN_BASE}/feed.xml`, items: followItems }),
  );
  await writeFile(
    path.join(REPO_ROOT, "thresholds.xml"),
    toAtom({ id: `${TAG}/thresholds`, selfUrl: `${CDN_BASE}/thresholds.xml`, items: thresholdItems(entries) }),
  );
  await writeFile(path.join(REPO_ROOT, "almanac.ics"), toIcs(almanacEvents(state, route, today)));
  console.log(`feed.xml, thresholds.xml, almanac.ics built — ${followItems.length} feed items`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
