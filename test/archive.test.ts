import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildArchive, summarizeArchive } from "../src/archive.ts";
import type { Entry, Route, State } from "../src/types.ts";

const shikoku: Route = JSON.parse(readFileSync("routes/shikoku-88.json", "utf8"));
const state: State = {
  route: "shikoku-88", stage: 4, stageName: "Kōya-san Okunoin", coords: [135.589, 34.2167],
  mode: "resting", modeEnteredAt: "2026-07-29", lastAdvancedAt: "2026-07-29",
};
const entry = (date: string, stageName: string, stage: number, kind: Entry["kind"] = "offering", route = "shikoku-88"): Entry => ({
  date, route, stage, stageName, coords: [135, 34], kind, glyph: "◯",
  body: date, paragraphs: [date], filePath: `/fake/${date}.md`, ageDays: 0,
});
const entries = [
  entry("2026-04-22", "Ryozen-ji", 1),
  entry("2026-07-29", "Kōya-san Okunoin", 4, "threshold"),
  entry("2026-11-28", "Kōya-san Okunoin", 4, "meditation"),
  entry("2026-11-28", "Elsewhere", 1, "offering", "other-route"),
];

test("archive holds only its route's entries, newest first, with dates and seal", () => {
  const a = buildArchive({ state, route: shikoku, entries, existing: null });
  assert.equal(a.route, "shikoku-88");
  assert.equal(a.pilgrimage, "shikoku-88");
  assert.equal(a.name, "Shikoku Henro");
  assert.equal(a.sealJa, "高野山");
  assert.equal(a.startedAt, "2026-04-22");
  assert.equal(a.restedAt, "2026-07-29");
  assert.equal(a.lastDate, "2026-11-28");
  assert.deepEqual(a.entries.map((e) => e.date), ["2026-11-28", "2026-07-29", "2026-04-22"]);
  assert.equal(a.path.length, 88);
});

test("rest entries get the closure's Japanese name, not temple #4's", () => {
  const a = buildArchive({ state, route: shikoku, entries, existing: null });
  assert.equal(a.entries[0].stageNameJa, "高野山奥之院");
});

test("an archive never loses entries whose files were pruned", () => {
  const first = buildArchive({ state, route: shikoku, entries, existing: null });
  const later = buildArchive({ state, route: shikoku, entries: entries.slice(1), existing: first });
  assert.deepEqual(later.entries.map((e) => e.date), ["2026-11-28", "2026-07-29", "2026-04-22"]);
  assert.equal(later.startedAt, "2026-04-22");
});

test("summary points at the jsDelivr archive URL", () => {
  const s = summarizeArchive(buildArchive({ state, route: shikoku, entries, existing: null }));
  assert.equal(s.archive, "https://cdn.jsdelivr.net/gh/walktalkmeditate/rubberduck-walk@main/archive/shikoku-88.json");
  assert.equal(s.sealJa, "高野山");
  assert.equal("entries" in s, false);
});

test("a fresh entry keeps the stored kmSinceLastEntry when its predecessor was pruned", () => {
  const first = buildArchive({ state, route: shikoku, entries, existing: null });
  const stored = { ...first, entries: first.entries.map((e) => (e.date === "2026-07-29" ? { ...e, kmSinceLastEntry: 12 } : e)) };
  const later = buildArchive({ state, route: shikoku, entries: entries.slice(1), existing: stored });
  assert.equal(later.entries.find((e) => e.date === "2026-07-29")?.kmSinceLastEntry, 12);
});
