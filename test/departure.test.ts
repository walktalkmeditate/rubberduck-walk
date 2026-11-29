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

const tweaked = (edit: (url: string, body: any) => any): typeof fixtureFetch =>
  async (url) => edit(url, await fixtureFetch(url));
const base = { state, today: "2026-12-09", routes: [shikoku], archivedRouteIds: [] as string[], closureFor };

test("malformed upstream stage data leaves the duck resting instead of throwing", async () => {
  const fetchJson = tweaked((url, body) => {
    if (url.endsWith("kumano-kodo-nakahechi/stages.json")) delete body.stages[0].end;
    return body;
  });
  const r = await depart({ ...base, fetchJson });
  assert.equal(r.kind, "stayed");
  assert.match(r.kind === "stayed" ? r.reason : "", /^could not import kumano-kodo-nakahechi/);
});

test("a malformed closure file leaves the duck resting", async () => {
  const bad = async () => { throw new Error("bad closure json"); };
  const r = await depart({ ...base, fetchJson: fixtureFetch, closureFor: bad });
  assert.equal(r.kind, "stayed");
  assert.match(r.kind === "stayed" ? r.reason : "", /^could not import .*bad closure json/);
});

test("forcing a legs pilgrimage with a leg lacking stages says which leg", async () => {
  const fetchJson = tweaked((url, body) => (url.endsWith("shikoku-88-iyo/stages.json") ? null : body));
  const r = await depart({ ...base, fetchJson, forced: "shikoku-88" });
  assert.deepEqual(r, { kind: "stayed", reason: "shikoku-88 leg shikoku-88-iyo has no stages yet" });
});

test("forcing an alternatives pilgrimage lists its sections", async () => {
  const r = await depart({ ...base, fetchJson: fixtureFetch, forced: "kumano-kodo" });
  assert.equal(r.kind, "stayed");
  assert.match(r.kind === "stayed" ? r.reason : "", /^kumano-kodo is a pilgrimage with alternatives; pick one of: kumano-kodo-/);
});
