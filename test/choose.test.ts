import { test } from "node:test";
import assert from "node:assert/strict";
import { chooseNextRoute, greatCircleKm, type History } from "../src/choose.ts";
import { loadCatalog } from "../src/catalog.ts";
import type { Catalog, Coords } from "../src/types.ts";
import { fixtureFetch } from "./helpers/fixture-fetch.ts";

const OKUNOIN: Coords = [135.589, 34.2167];
const NACHI: Coords = [135.89017, 33.66858];
const catalog: Catalog = await loadCatalog(fixtureFetch, "v1.13.0");
const SHIKOKU_LEGS = ["shikoku-88-awa", "shikoku-88-tosa", "shikoku-88-iyo", "shikoku-88-sanuki"];
const afterShikoku: History = { completedPilgrimages: new Set(["shikoku-88"]), walkedSections: new Set(SHIKOKU_LEGS) };

test("great-circle distance Okunoin → Takijiri is about 50 km", () => {
  assert.ok(Math.abs(greatCircleKm(OKUNOIN, [135.504, 33.776]) - 50) < 2);
});

test("December at Okunoin: Kohechi is closed, so the Nakahechi", () => {
  assert.deepEqual(chooseNextRoute(catalog, afterShikoku, OKUNOIN, "2026-12-09"),
    { pilgrimageId: "kumano-kodo", sectionIds: ["kumano-kodo-nakahechi"] });
});

test("May at Okunoin: the Kohechi starts at the door", () => {
  assert.deepEqual(chooseNextRoute(catalog, afterShikoku, OKUNOIN, "2027-05-06"),
    { pilgrimageId: "kumano-kodo", sectionIds: ["kumano-kodo-kohechi"] });
});

test("February at Nachi after Kumano: St Olav is closed, so the Camino Francés", () => {
  const h: History = {
    completedPilgrimages: new Set(["shikoku-88", "kumano-kodo"]),
    walkedSections: new Set([...SHIKOKU_LEGS, "kumano-kodo-nakahechi"]),
  };
  assert.deepEqual(chooseNextRoute(catalog, h, NACHI, "2027-02-06"),
    { pilgrimageId: "camino-de-santiago", sectionIds: ["camino-frances"] });
});

test("July at Nachi after Kumano: St Olav is nearer and open", () => {
  const h: History = {
    completedPilgrimages: new Set(["shikoku-88", "kumano-kodo"]),
    walkedSections: new Set([...SHIKOKU_LEGS, "kumano-kodo-nakahechi"]),
  };
  assert.equal(chooseNextRoute(catalog, h, NACHI, "2027-07-04")?.pilgrimageId, "st-olav-ways");
});

test("stubs are never chosen", () => {
  const every = new Set(Object.keys(catalog.sections));
  for (const month of ["01", "04", "07", "10"]) {
    const c = chooseNextRoute(catalog, { completedPilgrimages: new Set(), walkedSections: new Set() }, [136.726, 34.455], `2027-${month}-01`);
    assert.ok(c && !c.sectionIds.includes("kumano-kodo-iseji") && !c.sectionIds.includes("kumano-kodo-ohechi"));
    assert.ok(c.sectionIds.every((id) => every.has(id)));
  }
});

test("with every pilgrimage completed, an unwalked section of one comes next", () => {
  const h: History = {
    completedPilgrimages: new Set(catalog.pilgrimages.map((p) => p.id)),
    walkedSections: new Set([...SHIKOKU_LEGS, "kumano-kodo-nakahechi", "camino-frances", "st-olav-ways-gudbrandsdalsleden"]),
  };
  assert.deepEqual(chooseNextRoute(catalog, h, NACHI, "2027-05-01"),
    { pilgrimageId: "kumano-kodo", sectionIds: ["kumano-kodo-kohechi"] });
});

test("with everything walked, the nearest walkable section of all", () => {
  const all = new Set(Object.keys(catalog.sections));
  const h: History = { completedPilgrimages: new Set(catalog.pilgrimages.map((p) => p.id)), walkedSections: all };
  assert.deepEqual(chooseNextRoute(catalog, h, [135.504, 33.776], "2027-01-01"),
    { pilgrimageId: "kumano-kodo", sectionIds: ["kumano-kodo-nakahechi"] });
});

test("legs pilgrimages are chosen whole, in order", () => {
  const h: History = {
    completedPilgrimages: new Set(["kumano-kodo", "camino-de-santiago", "st-olav-ways"]),
    walkedSections: new Set(),
  };
  assert.deepEqual(chooseNextRoute(catalog, h, [134.5, 34.1], "2027-01-01"),
    { pilgrimageId: "shikoku-88", sectionIds: SHIKOKU_LEGS });
});

test("all candidates in the tier closed → null (wait for the next moon)", () => {
  const h: History = {
    completedPilgrimages: new Set(["shikoku-88", "kumano-kodo", "camino-de-santiago"]),
    walkedSections: new Set(),
  };
  assert.equal(chooseNextRoute(catalog, h, NACHI, "2027-02-06"), null);
});

test("the same inputs always choose the same route", () => {
  const a = chooseNextRoute(catalog, afterShikoku, OKUNOIN, "2026-12-09");
  const b = chooseNextRoute(catalog, afterShikoku, OKUNOIN, "2026-12-09");
  assert.deepEqual(a, b);
});
