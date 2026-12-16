import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isRepeatView, restObject, restViews } from "../src/rest.ts";
import type { Entry, EntryKind, Route, State } from "../src/types.ts";

const NACHI: [number, number] = [135.89017, 33.66858];

function route(overrides: Partial<Route> = {}): Route {
  return {
    id: "kumano-kodo-nakahechi",
    name: "Nakahechi",
    country: "JP",
    distanceKm: 70,
    stages: [{ index: 1, name: "Takijiri-oji", coords: [135.4, 33.8] }],
    closure: {
      name: "Kumano Nachi Taisha",
      coords: NACHI,
      transitStages: [{ index: 2, name: "Kumano Nachi Taisha", coords: NACHI }],
      watch: "the Nachi falls",
      watchJa: "那智の滝",
    },
    ...overrides,
  };
}

function restingState(overrides: Partial<State> = {}): State {
  return {
    route: "kumano-kodo-nakahechi",
    stage: 2,
    stageName: "Kumano Nachi Taisha",
    coords: NACHI,
    mode: "resting",
    modeEnteredAt: "2026-12-16",
    lastAdvancedAt: "2026-12-16",
    ...overrides,
  };
}

function entry(overrides: Partial<Entry> = {}): Entry {
  const body = overrides.body ?? "White water falls behind the red pagoda.";
  return {
    date: "2026-12-16",
    route: "kumano-kodo-nakahechi",
    stage: 2,
    stageName: "Kumano Nachi Taisha",
    coords: NACHI,
    kind: "threshold" as EntryKind,
    glyph: "💧",
    body,
    paragraphs: [body],
    filePath: "/fake/entry.md",
    ageDays: 0,
    ...overrides,
  };
}

test("restObject: a curated closure watch is the rest object", () => {
  const out = restObject(route(), restingState(), []);
  assert.deepEqual(out, { name: "the Nachi falls", nameJa: "那智の滝" });
});

test("restObject: without a curated watch, the arrival threshold's watching is used", () => {
  const r = route({ closure: undefined });
  const arrival = entry({ watching: "the stone bridge" });
  const out = restObject(r, restingState(), [arrival]);
  assert.deepEqual(out, { name: "the stone bridge" });
});

test("restObject: a curated watch wins over the threshold's watching", () => {
  const arrival = entry({ watching: "the stone bridge" });
  const out = restObject(route(), restingState(), [arrival]);
  assert.equal(out?.name, "the Nachi falls");
});

test("restObject: no curated watch and no watching gives null", () => {
  const out = restObject(route({ closure: undefined }), restingState(), [entry()]);
  assert.equal(out, null);
});

test("restObject: a threshold from another date or route is ignored", () => {
  const r = route({ closure: undefined });
  const otherDate = entry({ date: "2026-12-09", watching: "the gate" });
  const otherRoute = entry({ route: "shikoku-88", watching: "the cedars" });
  assert.equal(restObject(r, restingState(), [otherDate, otherRoute]), null);
});

test("the stored Kumano route carries the curated rest object for the current rest", () => {
  const stored: Route = JSON.parse(readFileSync("routes/kumano-kodo-nakahechi.json", "utf8"));
  assert.equal(restObject(stored, restingState(), [])?.name, "the Nachi falls");
});

function view(date: string, body: string, overrides: Partial<Entry> = {}): Entry {
  return entry({
    date,
    kind: "meditation" as EntryKind,
    body,
    paragraphs: [body],
    heard: "a stone by the door",
    heardId: "8f2a7b91",
    ...overrides,
  });
}

test("restViews: views of the current rest are returned oldest first", () => {
  const entries = [
    view("2026-12-19", "Fog. The falls are a sound only."),
    entry(),
    view("2026-12-17", "White water over the black rock."),
    view("2026-12-18", "A crow on the rail. The falls do not stop for it."),
  ];
  const out = restViews(restingState(), entries);
  assert.deepEqual(
    out.map((v) => v.date),
    ["2026-12-17", "2026-12-18", "2026-12-19"],
  );
  assert.equal(out[0].body, "White water over the black rock.");
});

test("restViews: pool-line meditations, earlier rests, and other routes are excluded", () => {
  const poolLine = view("2026-12-17", "words don't communicate, silence does", { heard: undefined });
  const earlierRest = view("2026-11-02", "Cedars in snow.");
  const otherRoute = view("2026-12-18", "Lanterns.", { route: "shikoku-88" });
  assert.deepEqual(restViews(restingState(), [poolLine, earlierRest, otherRoute]), []);
});

test("isRepeatView: Covers AE4. A body matching an earlier view up to case and punctuation is a repeat", () => {
  const earlier = [
    { date: "2026-12-17", body: "White water over the black rock." },
    { date: "2026-12-18", body: "A crow on the rail. The falls do not stop for it." },
    { date: "2026-12-19", body: "Fog. The falls are a sound only." },
  ];
  assert.equal(isRepeatView("a crow on the rail  the falls do not stop for it", earlier), true);
});

test("isRepeatView: shared words without the same body is not a repeat", () => {
  const earlier = [{ date: "2026-12-17", body: "White water over the black rock." }];
  assert.equal(isRepeatView("White water. No rock today, only mist.", earlier), false);
});

test("isRepeatView: with no earlier views nothing is a repeat", () => {
  assert.equal(isRepeatView("White water over the black rock.", []), false);
});

test("the stored Kumano route carries the falls' exempt words for the tally", () => {
  const stored: Route = JSON.parse(readFileSync("routes/kumano-kodo-nakahechi.json", "utf8"));
  assert.ok(stored.closure?.watchWords?.includes("falls"));
  assert.ok(stored.closure?.watchWords?.includes("water"));
});
