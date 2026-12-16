import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { restObject } from "../src/rest.ts";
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
