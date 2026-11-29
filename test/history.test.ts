import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { historyFrom } from "../src/history.ts";
import type { Route, State } from "../src/types.ts";

const shikoku: Route = JSON.parse(readFileSync("routes/shikoku-88.json", "utf8"));
const restingAtOkunoin: State = {
  route: "shikoku-88", stage: 4, stageName: "Kōya-san Okunoin", coords: [135.589, 34.2167],
  mode: "resting", modeEnteredAt: "2026-07-29", lastAdvancedAt: "2026-07-29",
};

test("the pilgrimage being rested on counts as completed even before its archive exists", () => {
  const h = historyFrom([shikoku], [], restingAtOkunoin);
  assert.ok(h.completedPilgrimages.has("shikoku-88"));
  assert.ok(h.walkedSections.has("shikoku-88-tosa"));
});

test("an unarchived route walked partway is walked but not completed", () => {
  const partial: Route = { ...shikoku, id: "kumano-kodo-nakahechi", pilgrimage: "kumano-kodo", sections: ["kumano-kodo-nakahechi"] };
  const h = historyFrom([shikoku, partial], ["shikoku-88"], { ...restingAtOkunoin, route: "camino-frances", mode: "walking" });
  assert.ok(!h.completedPilgrimages.has("kumano-kodo"));
  assert.ok(h.walkedSections.has("kumano-kodo-nakahechi"));
});

test("a route without pilgrimage fields falls back to its own id", () => {
  const bare: Route = { id: "old-route", name: "Old", country: "JP", distanceKm: 1, stages: [] };
  const h = historyFrom([bare], ["old-route"], { ...restingAtOkunoin, route: "x", mode: "walking" });
  assert.ok(h.completedPilgrimages.has("old-route"));
  assert.ok(h.walkedSections.has("old-route"));
});
