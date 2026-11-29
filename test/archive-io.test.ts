import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { writeRestArchive } from "../src/archive-io.ts";
import type { Archive, Entry, Route, State } from "../src/types.ts";

const shikoku: Route = JSON.parse(readFileSync("routes/shikoku-88.json", "utf8"));
const state: State = {
  route: "shikoku-88", stage: 4, stageName: "Kōya-san Okunoin", coords: [135.589, 34.2167],
  mode: "resting", modeEnteredAt: "2026-07-29", lastAdvancedAt: "2026-07-29",
};
const entry = (date: string): Entry => ({
  date, route: "shikoku-88", stage: 1, stageName: "Ryozen-ji", coords: [135, 34], kind: "offering", glyph: "◯",
  body: date, paragraphs: [date], filePath: `/fake/${date}.md`, ageDays: 0,
});
const read = async (root: string): Promise<Archive> =>
  JSON.parse(await readFile(path.join(root, "archive", "shikoku-88.json"), "utf8"));

test("writes an archive when none exists", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "archive-io-"));
  await writeRestArchive(root, state, shikoku, [entry("2026-04-22")]);
  assert.deepEqual((await read(root)).entries.map((e) => e.date), ["2026-04-22"]);
});

test("merges with an existing archive", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "archive-io-"));
  await writeRestArchive(root, state, shikoku, [entry("2026-04-22")]);
  await writeRestArchive(root, state, shikoku, [entry("2026-07-29")]);
  assert.deepEqual((await read(root)).entries.map((e) => e.date), ["2026-07-29", "2026-04-22"]);
});

test("rethrows a read error that is not ENOENT", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "archive-io-"));
  await mkdir(path.join(root, "archive", "shikoku-88.json"), { recursive: true });
  await assert.rejects(writeRestArchive(root, state, shikoku, [entry("2026-04-22")]), { code: "EISDIR" });
});

test("rethrows unparseable existing archive", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "archive-io-"));
  await mkdir(path.join(root, "archive"));
  await writeFile(path.join(root, "archive", "shikoku-88.json"), "{nope");
  await assert.rejects(writeRestArchive(root, state, shikoku, [entry("2026-04-22")]), SyntaxError);
});
