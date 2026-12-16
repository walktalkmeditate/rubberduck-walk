import { test } from "node:test";
import assert from "node:assert/strict";
import { departureDue, firstDepartureDate, nextDepartureDate } from "../src/depart.ts";
import type { State } from "../src/types.ts";

const resting = (modeEnteredAt: string): State => ({
  route: "shikoku-88", stage: 4, stageName: "Kōya-san Okunoin",
  coords: [135.589, 34.2167], mode: "resting", modeEnteredAt, lastAdvancedAt: modeEnteredAt,
});

test("a short rest waits for the first new moon after a full cycle", () => {
  // 2026-07-29 + 29.53 d = 2026-08-27T12:44Z → first new moon on/after 2026-08-28 is 2026-09-11
  assert.equal(firstDepartureDate("2026-07-29"), "2026-09-11");
});

test("the Nachi rest leaves on the February new moon", () => {
  assert.equal(firstDepartureDate("2026-12-16"), "2027-02-06");
});

test("due on a new moon after a long rest", () => {
  assert.equal(departureDue(resting("2026-07-29"), "2026-12-09"), true);
});

test("not due between new moons", () => {
  assert.equal(departureDue(resting("2026-07-29"), "2026-12-05"), false);
});

test("a late cron still departs within two days", () => {
  assert.equal(departureDue(resting("2026-07-29"), "2026-12-10"), true);
  assert.equal(departureDue(resting("2026-07-29"), "2026-12-11"), true);
});

test("three days late waits for the next moon", () => {
  assert.equal(departureDue(resting("2026-07-29"), "2026-12-12"), false);
});

test("not due before a full cycle has passed", () => {
  assert.equal(departureDue(resting("2026-11-20"), "2026-12-09"), false);
});

test("walking ducks are never due", () => {
  assert.equal(departureDue({ ...resting("2026-07-29"), mode: "walking" }, "2026-12-09"), false);
});

test("next departure during the Nachi rest is the February new moon", () => {
  assert.equal(nextDepartureDate("2026-12-16", "2026-12-17"), "2027-02-06");
});

test("next departure stays on a missed moon through the catch-up window", () => {
  assert.equal(nextDepartureDate("2026-12-16", "2027-02-07"), "2027-02-06");
  assert.equal(nextDepartureDate("2026-12-16", "2027-02-08"), "2027-02-06");
});

test("next departure rolls to the following moon once catch-up has passed", () => {
  assert.equal(nextDepartureDate("2026-12-16", "2027-02-09"), "2027-03-08");
});

test("next departure agrees with departureDue on the day it is due", () => {
  const due = nextDepartureDate("2026-07-29", "2026-12-09");
  assert.equal(due, "2026-12-09");
  assert.equal(departureDue(resting("2026-07-29"), due), true);
});
