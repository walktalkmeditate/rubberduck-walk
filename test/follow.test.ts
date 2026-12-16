import { test } from "node:test";
import assert from "node:assert/strict";
import { mainFeedItems, thresholdItems } from "../src/follow.ts";
import type { Entry, EntryKind } from "../src/types.ts";

const NACHI: [number, number] = [135.89017, 33.66858];

function entry(overrides: Partial<Entry> = {}): Entry {
  const body = overrides.body ?? "A stone by the door.";
  return {
    date: "2026-12-12",
    route: "kumano-kodo-nakahechi",
    stage: 3,
    stageName: "Chikatsuyu-oji",
    coords: [135.5, 33.8],
    kind: "offering" as EntryKind,
    glyph: "🪨",
    body,
    paragraphs: [body],
    filePath: "/fake/entry.md",
    ageDays: 0,
    ...overrides,
  };
}

function view(date: string, body: string, glyph = "💧"): Entry {
  return entry({
    date,
    stage: 2,
    stageName: "Kumano Nachi Taisha",
    coords: NACHI,
    kind: "meditation" as EntryKind,
    glyph,
    body,
    paragraphs: [body],
    heard: "a stone by the door",
    heardId: "8f2a7b91",
  });
}

const arrival = entry({
  date: "2026-12-16",
  stage: 2,
  stageName: "Kumano Nachi Taisha",
  coords: NACHI,
  kind: "threshold" as EntryKind,
  glyph: "⛩️",
  body: "White water falls behind the red pagoda.",
});

const views = [
  view("2026-12-17", "Mist over the falls.", "🌫️"),
  view("2026-12-18", "The falls in sun.", "💧"),
  view("2026-12-19", "A crow on the rail.", "🕊️"),
];

const departure = entry({
  date: "2027-02-06",
  route: "camino-frances",
  stage: 1,
  stageName: "Saint-Jean-Pied-de-Port",
  kind: "threshold" as EntryKind,
  glyph: "⛩️",
  body: "A new road. The shell on the gate.",
});

test("an offering and a threshold each become one item titled glyph plus stage name", () => {
  const items = mainFeedItems([entry(), arrival]);
  assert.deepEqual(
    items.map((i) => [i.date, i.title, i.link, i.paragraphs]),
    [
      ["2026-12-16", "⛩️ Kumano Nachi Taisha", "https://pilgrimapp.org/walk", ["White water falls behind the red pagoda."]],
      ["2026-12-12", "🪨 Chikatsuyu-oji", "https://pilgrimapp.org/walk", ["A stone by the door."]],
    ],
  );
});

test("Covers AE2. A pool-line meditation on a walking day is not an item", () => {
  const poolLine = entry({ kind: "meditation" as EntryKind, body: "words don't communicate, silence does" });
  assert.deepEqual(mainFeedItems([poolLine]), []);
});

test("Covers AE1. Rest views produce no postcard while the duck is still resting", () => {
  const items = mainFeedItems([arrival, ...views]);
  assert.deepEqual(items.map((i) => i.title), ["⛩️ Kumano Nachi Taisha"]);
});

test("Covers AE1. Once the duck sets out, the rest arrives as one postcard on departure day", () => {
  const items = mainFeedItems([arrival, ...views, departure]);
  const postcard = items.find((i) => i.id.includes("/rest/"));
  assert.ok(postcard, "expected a postcard item");
  assert.equal(postcard.date, "2027-02-06");
  assert.equal(postcard.title, "🕊️ Kumano Nachi Taisha");
  assert.deepEqual(postcard.paragraphs, ["Mist over the falls.", "The falls in sun.", "A crow on the rail."]);
  assert.deepEqual(
    items.map((i) => i.date),
    ["2027-02-06", "2027-02-06", "2026-12-16"],
  );
});

test("a finished rest of pool-line meditations produces no postcard", () => {
  const poolDays = ["2026-12-17", "2026-12-18"].map((date) =>
    entry({ date, stageName: "Kumano Nachi Taisha", kind: "meditation" as EntryKind, body: "a pool line" }),
  );
  const items = mainFeedItems([arrival, ...poolDays, departure]);
  assert.equal(items.some((i) => i.id.includes("/rest/")), false);
});

test("the thresholds feed holds arrivals and departures only", () => {
  const items = thresholdItems([entry(), arrival, ...views, departure]);
  assert.deepEqual(items.map((i) => i.date), ["2027-02-06", "2026-12-16"]);
});

test("ids are stable and unique across builds", () => {
  const all = [entry(), arrival, ...views, departure];
  const a = mainFeedItems(all).map((i) => i.id);
  const b = mainFeedItems([...all].reverse()).map((i) => i.id);
  assert.deepEqual(a, b);
  assert.equal(new Set(a).size, a.length);
});

test("a postcard keeps its id as its oldest views age out", () => {
  const before = mainFeedItems([arrival, ...views, departure]).find((i) => i.id.includes("/rest/"));
  const after = mainFeedItems([...views.slice(1), departure]).find((i) => i.id.includes("/rest/"));
  assert.ok(before && after);
  assert.equal(after.id, before.id);
  assert.deepEqual(after.paragraphs, ["The falls in sun.", "A crow on the rail."]);
});
