import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { importRoute, routeIdFor } from "../src/import-route.ts";
import { loadCatalog } from "../src/catalog.ts";
import type { Closure } from "../src/types.ts";
import { fixtureFetch } from "./helpers/fixture-fetch.ts";

const catalog = await loadCatalog(fixtureFetch, "v1.13.0");
const kumano: Closure = JSON.parse(readFileSync("closures/kumano-kodo.json", "utf8"));

test("Kohechi imports as five points from Koyasan to Hongū", () => {
  const r = importRoute(catalog, { pilgrimageId: "kumano-kodo", sectionIds: ["kumano-kodo-kohechi"] }, { id: "kumano-kodo-kohechi" });
  assert.equal(r.stages.length, 5);
  assert.equal(r.stages[0].name, "Koyasan");
  assert.equal(r.stages[0].nameJa, "高野山");
  assert.equal(r.stages[0].index, 1);
  assert.equal(r.stages[4].name, "Kumano Hongu Taisha");
  assert.equal(r.stages[4].kmFromStart, 63.2);
  assert.deepEqual(r.stages[0].coords, [135.582004, 34.212105]);
});

test("imported routes carry their pilgrimage and source", () => {
  const r = importRoute(catalog, { pilgrimageId: "kumano-kodo", sectionIds: ["kumano-kodo-nakahechi"] }, { id: "kumano-kodo-nakahechi", closure: kumano });
  assert.equal(r.pilgrimage, "kumano-kodo");
  assert.equal(r.pilgrimageName, "Kumano Kodō");
  assert.equal(r.pilgrimageNameJa, "熊野古道");
  assert.deepEqual(r.sections, ["kumano-kodo-nakahechi"]);
  assert.equal(r.source, "open-pilgrimages v1.13.0");
  assert.equal(r.country, "JP");
  assert.equal(r.closure?.sealJa, "那智");
});

test("legs join into one route without repeating the seam points", () => {
  const legs = ["shikoku-88-awa", "shikoku-88-tosa", "shikoku-88-iyo", "shikoku-88-sanuki"];
  const r = importRoute(catalog, { pilgrimageId: "shikoku-88", sectionIds: legs }, { id: "shikoku-88-2031" });
  const stageCount = legs.reduce((n, id) => n + (catalog.sections[id].stages?.length ?? 0), 0);
  assert.equal(r.stages.length, stageCount + 1);
  assert.deepEqual(r.stages.map((s) => s.index), r.stages.map((_, i) => i + 1));
  assert.equal(r.name, "Shikoku 88 Temple Pilgrimage");
});

test("route ids never overwrite an earlier walk", () => {
  const c = { pilgrimageId: "shikoku-88", sectionIds: ["shikoku-88-awa"] };
  assert.equal(routeIdFor({ pilgrimageId: "kumano-kodo", sectionIds: ["kumano-kodo-nakahechi"] }, new Set(), "2026-12-09"), "kumano-kodo-nakahechi");
  assert.equal(routeIdFor({ ...c, sectionIds: ["shikoku-88-awa", "shikoku-88-tosa"] }, new Set(["shikoku-88"]), "2031-04-01"), "shikoku-88-2031");
  assert.equal(routeIdFor({ ...c, sectionIds: ["shikoku-88-awa", "shikoku-88-tosa"] }, new Set(["shikoku-88", "shikoku-88-2031"]), "2031-04-01"), "shikoku-88-2031-2");
});
