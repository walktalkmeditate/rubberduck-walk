import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { depart } from "../src/departure.ts";
import type { Closure, Route, State } from "../src/types.ts";
import { fixtureFetch } from "./helpers/fixture-fetch.ts";

const shikoku: Route = JSON.parse(readFileSync("routes/shikoku-88.json", "utf8"));
const kumanoClosure: Closure = JSON.parse(readFileSync("closures/kumano-kodo.json", "utf8"));
const state: State = {
  route: "shikoku-88", stage: 4, stageName: "Kōya-san Okunoin", coords: [135.589, 34.2167],
  mode: "resting", modeEnteredAt: "2026-07-29", lastAdvancedAt: "2026-07-29",
};
const closureFor = async (id: string) => (id === "kumano-kodo" ? kumanoClosure : undefined);

test("on 2026-12-09 the duck sets out on the Nakahechi with the Sanzan closure", async () => {
  const r = await depart({ state, today: "2026-12-09", fetchJson: fixtureFetch, routes: [shikoku], archivedRouteIds: ["shikoku-88"], closureFor });
  assert.equal(r.kind, "departed");
  if (r.kind !== "departed") return;
  assert.equal(r.route.id, "kumano-kodo-nakahechi");
  assert.equal(r.route.closure?.sealJa, "那智");
  assert.equal(r.state.mode, "beginning");
  assert.equal(r.state.stageName, "Takijiri-oji");
  assert.equal(r.state.modeEnteredAt, "2026-12-09");
});

test("a failed fetch keeps the duck resting", async () => {
  const broken = async () => { throw new Error("offline"); };
  const r = await depart({ state, today: "2026-12-09", fetchJson: broken, routes: [shikoku], archivedRouteIds: [], closureFor });
  assert.deepEqual(r, { kind: "stayed", reason: "catalog unavailable: offline" });
});

test("a forced route skips the chooser", async () => {
  const r = await depart({ state, today: "2026-12-09", fetchJson: fixtureFetch, routes: [shikoku], archivedRouteIds: [], closureFor, forced: "camino-frances" });
  assert.equal(r.kind === "departed" && r.route.id, "camino-frances");
});

test("forcing a stub explains why it cannot", async () => {
  const r = await depart({ state, today: "2026-12-09", fetchJson: fixtureFetch, routes: [shikoku], archivedRouteIds: [], closureFor, forced: "kumano-kodo-iseji" });
  assert.deepEqual(r, { kind: "stayed", reason: "kumano-kodo-iseji has no stages yet" });
});
