import { test } from "node:test";
import assert from "node:assert/strict";
import { almanacEvents } from "../src/almanac.ts";
import { toIcs } from "../src/ics.ts";
import type { Route, State } from "../src/types.ts";

const NACHI: [number, number] = [135.89017, 33.66858];

function route(overrides: Partial<Route> = {}): Route {
  return {
    id: "kumano-kodo-nakahechi",
    name: "Nakahechi",
    country: "JP",
    distanceKm: 70,
    stages: [1, 2, 3, 4, 5].map((index) => ({ index, name: `Stage ${index}`, coords: [135, 33.8] as [number, number] })),
    closure: {
      name: "Kumano Nachi Taisha",
      coords: NACHI,
      transitStages: [
        { index: 1, name: "Kumano Hayatama Taisha", coords: [135.98, 33.73] },
        { index: 2, name: "Kumano Nachi Taisha", coords: NACHI },
      ],
    },
    ...overrides,
  };
}

function state(overrides: Partial<State> = {}): State {
  return {
    route: "kumano-kodo-nakahechi",
    stage: 3,
    stageName: "Stage 3",
    coords: [135, 33.8],
    mode: "walking",
    modeEnteredAt: "2026-12-10",
    lastAdvancedAt: "2026-12-12",
    ...overrides,
  };
}

const resting = state({
  stage: 2,
  stageName: "Kumano Nachi Taisha",
  coords: NACHI,
  mode: "resting",
  modeEnteredAt: "2026-12-16",
  lastAdvancedAt: "2026-12-16",
});

test("Covers AE3. Resting at Nachi gives the rest window and the February departure moon", () => {
  const events = almanacEvents(resting, route(), "2026-12-17");
  assert.deepEqual(
    events.map((e) => [e.summary, e.start, e.endExclusive]),
    [
      ["the duck rests at Kumano Nachi Taisha", "2026-12-16", "2027-02-06"],
      ["the duck may set out from Kumano Nachi Taisha", "2027-02-06", "2027-02-07"],
    ],
  );
});

test("Covers AE4. A missed departure holds through catch-up, then rolls to the next moon", () => {
  const during = almanacEvents(resting, route(), "2027-02-08");
  assert.equal(during[1].start, "2027-02-06");
  const after = almanacEvents(resting, route(), "2027-02-09");
  assert.equal(after[1].start, "2027-03-08");
  assert.equal(after[0].endExclusive, "2027-03-08");
});

test("Covers AE5. Walking at stage 3 of 5 with a two-stop closure arrives four days after the last advance", () => {
  const events = almanacEvents(state(), route(), "2026-12-12");
  assert.deepEqual(
    events.map((e) => [e.summary, e.start, e.endExclusive]),
    [["the duck reaches Kumano Nachi Taisha", "2026-12-16", "2026-12-17"]],
  );
});

test("walking on a route without a closure arrives the day after the last stage", () => {
  const events = almanacEvents(state({ stage: 5, stageName: "Stage 5" }), route({ closure: undefined }), "2026-12-12");
  assert.deepEqual(events.map((e) => [e.summary, e.start]), [["the duck reaches Stage 5", "2026-12-13"]]);
});

test("completing at the first of two transit stops arrives the next day", () => {
  const s = state({ mode: "completing", stage: 1, stageName: "Kumano Hayatama Taisha", lastAdvancedAt: "2026-12-15" });
  assert.equal(almanacEvents(s, route(), "2026-12-15")[0].start, "2026-12-16");
});

test("beginning adds a day: the Kumano departure of 2026-12-09 arrives on 2026-12-16", () => {
  const s = state({ mode: "beginning", stage: 1, stageName: "Stage 1", modeEnteredAt: "2026-12-09", lastAdvancedAt: "2026-12-09" });
  assert.equal(almanacEvents(s, route(), "2026-12-09")[0].start, "2026-12-16");
});

test("event ids stay the same across builds of one rest", () => {
  const a = almanacEvents(resting, route(), "2026-12-17").map((e) => e.uid);
  const b = almanacEvents(resting, route(), "2027-02-09").map((e) => e.uid);
  assert.deepEqual(a, b);
});

test("toIcs writes an all-day calendar with CRLF lines", () => {
  const ics = toIcs(almanacEvents(resting, route(), "2026-12-17"));
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.ok(ics.includes("X-WR-CALNAME:duck tabi\r\n"));
  assert.ok(ics.includes("DTSTART;VALUE=DATE:20261216\r\n"));
  assert.ok(ics.includes("DTEND;VALUE=DATE:20270206\r\n"));
  assert.ok(ics.includes("DTSTAMP:20261216T000000Z\r\n"));
  assert.equal(ics.replace(/\r\n/g, "").includes("\n"), false);
});

test("toIcs escapes commas, semicolons, backslashes and newlines in text", () => {
  const ics = toIcs([
    { uid: "x@pilgrimapp.org", summary: "rain, wind; a\\b\nnext", start: "2027-01-01", endExclusive: "2027-01-02", stamp: "2027-01-01" },
  ]);
  assert.ok(ics.includes("SUMMARY:rain\\, wind\\; a\\\\b\\nnext\r\n"));
});

test("toIcs folds lines longer than 75 octets without splitting a character", () => {
  const summary = "the duck rests at " + "熊野那智大社".repeat(8);
  const ics = toIcs([{ uid: "y@pilgrimapp.org", summary, start: "2027-01-01", endExclusive: "2027-01-02", stamp: "2027-01-01" }]);
  for (const line of ics.split("\r\n")) {
    assert.ok(Buffer.byteLength(line, "utf8") <= 75, `line too long: ${line}`);
  }
  const unfolded = ics.replace(/\r\n /g, "");
  assert.ok(unfolded.includes(`SUMMARY:${summary}\r\n`));
});

test("toIcs is byte-identical for the same input", () => {
  const events = almanacEvents(resting, route(), "2026-12-17");
  assert.equal(toIcs(events), toIcs(events));
});
