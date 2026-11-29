import { test } from "node:test";
import assert from "node:assert/strict";
import { newMoonDates } from "../src/moon.ts";

test("new moons of 2026 match published dates", () => {
  assert.deepEqual(newMoonDates("2026-01-01", "2026-12-31"), [
    "2026-01-18", "2026-02-17", "2026-03-19", "2026-04-17", "2026-05-16",
    "2026-06-15", "2026-07-14", "2026-08-12", "2026-09-11", "2026-10-10",
    "2026-11-09", "2026-12-09",
  ]);
});

test("the eclipse new moons land on their days", () => {
  assert.deepEqual(newMoonDates("2026-02-17", "2026-02-17"), ["2026-02-17"]);
  assert.deepEqual(newMoonDates("2026-08-12", "2026-08-12"), ["2026-08-12"]);
});

test("early 2027", () => {
  assert.deepEqual(newMoonDates("2027-01-01", "2027-02-28"), ["2027-01-07", "2027-02-06"]);
});

test("a day without a new moon is empty", () => {
  assert.deepEqual(newMoonDates("2026-12-10", "2026-12-10"), []);
});
