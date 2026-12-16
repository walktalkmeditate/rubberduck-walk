import { test } from "node:test";
import assert from "node:assert/strict";
import { motifTally, restExemptWords, tallyWords } from "../src/motifs.ts";
import type { Entry, EntryKind } from "../src/types.ts";

let day = 0;
function entry(body: string, overrides: Partial<Entry> = {}): Entry {
  day += 1;
  const date = new Date(Date.UTC(2026, 5, 1) + day * 86400000).toISOString().slice(0, 10);
  return {
    date,
    route: "kumano-kodo-nakahechi",
    stage: 1,
    stageName: "Takijiri-oji",
    coords: [135.4, 33.8],
    kind: "offering" as EntryKind,
    glyph: "🪨",
    body,
    paragraphs: [body],
    filePath: "/fake/entry.md",
    ageDays: 0,
    ...overrides,
  };
}

function view(body: string): Entry {
  return entry(body, { kind: "meditation" as EntryKind, heard: "a line", heardId: "8f2a7b91", stageName: "Kumano Nachi Taisha" });
}

function words(tally: ReturnType<typeof motifTally>): string[] {
  return tally.words.map((w) => w.word);
}

test("Covers AE3. A pool-line meditation changes no count", () => {
  const base = [entry("Rain on the gate."), entry("Rain on the stone."), entry("Rain again.")];
  const poolLine = entry("rain rain rain nothing asks", { kind: "meditation" as EntryKind });
  assert.deepEqual(motifTally([...base, poolLine]), motifTally(base));
});

test("a word used twice in one entry counts once for that entry", () => {
  const t = motifTally([entry("Rain, rain."), entry("Rain falls."), entry("Rain stops.")]);
  assert.deepEqual(t.words.find((w) => w.word === "rain"), { word: "rain", recent: 3, allTime: 3 });
});

test("stopwords, 'duck' and negation words are never listed as words", () => {
  const bodies = ["The duck sits. Nothing moves.", "The duck waits. No one comes.", "The duck is not here. Never mind."];
  const t = motifTally(bodies.map((b) => entry(b)));
  for (const w of ["the", "duck", "nothing", "no", "not", "never", "is"]) assert.equal(words(t).includes(w), false, w);
});

test("only words in at least three entries are listed, most recent use first", () => {
  const t = motifTally([
    entry("Gate."), entry("Gate."), entry("Gate."), entry("Gate."),
    entry("Stone."), entry("Stone."), entry("Stone."),
    entry("Moss."), entry("Moss."),
  ]);
  assert.deepEqual(words(t), ["gate", "stone"]);
});

test("the window is the thirty newest own-voice entries; older ones count only all-time", () => {
  const old = [entry("Heron."), entry("Heron."), entry("Heron.")];
  const recent = Array.from({ length: 30 }, () => entry("Gate stands."));
  const t = motifTally([...old, ...recent]);
  assert.equal(t.window, 30);
  assert.equal(words(t).includes("heron"), false);
  assert.deepEqual(t.words.find((w) => w.word === "gate"), { word: "gate", recent: 30, allTime: 30 });
});

test("Covers AE2. Exempt rest words never appear, but other worn words still do", () => {
  const views = ["Falls in mist. Water on rain.", "Falls at dawn. Rain again.", "White falls. Rain stops."].map(view);
  const t = motifTally(views, ["falls", "water", "white", "nachi"]);
  assert.equal(words(t).includes("falls"), false);
  assert.equal(words(t).includes("water"), false);
  assert.equal(words(t).includes("rain"), true);
});

test("rest views count like any own-voice entry, so a groove inside a series is caught", () => {
  const t = motifTally(["Mist on the falls.", "Mist again.", "The falls in mist."].map(view), ["falls"]);
  assert.equal(words(t).includes("mist"), true);
});

test("moves are counted per entry across the window", () => {
  const t = motifTally([
    entry("Nothing moves."),
    entry("Rain falls through the gate without asking. The duck waits."),
    entry("A single stone"),
  ]);
  const moves = Object.fromEntries(t.moves.map((m) => [m.move, m.recent]));
  assert.equal(moves["negation"], 1);
  assert.equal(moves["ask"], 1);
  assert.equal(moves["the duck as subject"], 1);
  assert.equal(moves["two or more sentences"], 1);
});

test("the latest ten own-voice entries are listed newest first", () => {
  const all = Array.from({ length: 12 }, (_, i) => entry(`Stone ${"x".repeat(i)}.`));
  const t = motifTally(all);
  assert.equal(t.latest.length, 10);
  assert.equal(t.latest[0].date, all[11].date);
});

test("tallyWords drops stopwords and move words from a rest object's name", () => {
  assert.deepEqual(tallyWords("the Nachi falls"), ["nachi", "falls"]);
  assert.deepEqual(tallyWords("the old cedars along the Okunoin approach"), ["old", "cedars", "along", "okunoin", "approach"]);
});

test("restExemptWords: a resting duck at Nachi exempts the curated words and the object's name", () => {
  const route = {
    id: "kumano-kodo-nakahechi", name: "Nakahechi", country: "JP", distanceKm: 70,
    stages: [{ index: 1, name: "Takijiri-oji", coords: [135.4, 33.8] as [number, number] }],
    closure: { name: "Kumano Nachi Taisha", coords: [135.9, 33.7] as [number, number], transitStages: [], watch: "the Nachi falls", watchWords: ["falls", "water", "white"] },
  };
  const resting = { route: route.id, stage: 2, stageName: "Kumano Nachi Taisha", coords: [135.9, 33.7] as [number, number], mode: "resting" as const, modeEnteredAt: "2026-12-16", lastAdvancedAt: "2026-12-16" };
  assert.deepEqual(restExemptWords(route, resting, []), ["falls", "water", "white", "nachi"]);
  assert.deepEqual(restExemptWords(route, { ...resting, mode: "walking" }, []), []);
});

test("a bare 'No ...' counts as negation, since 'no' is left out of the word list", () => {
  const t = motifTally([entry("A chestnut opens on the stone. No hand near it.")]);
  assert.equal(t.moves.find((m) => m.move === "negation")?.recent, 1);
});
