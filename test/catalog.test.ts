import { test } from "node:test";
import assert from "node:assert/strict";
import { loadCatalog, latestRelease } from "../src/catalog.ts";
import { fixtureFetch } from "./helpers/fixture-fetch.ts";

test("latestRelease reads the tag", async () => {
  assert.equal(await latestRelease(fixtureFetch), "v1.13.0");
});

test("loadCatalog reads every section with start, season and stages", async () => {
  const c = await loadCatalog(fixtureFetch, "v1.13.0");
  assert.equal(Object.keys(c.sections).length, 14);
  const k = c.sections["kumano-kodo-kohechi"];
  assert.equal(k.pilgrimageId, "kumano-kodo");
  assert.deepEqual(k.start, [135.582004, 34.212105]);
  assert.deepEqual(k.openMonths, [3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.equal(k.stages?.length, 4);
});

test("stub sections load with null stages", async () => {
  const c = await loadCatalog(fixtureFetch, "v1.13.0");
  assert.equal(c.sections["kumano-kodo-iseji"].stages, null);
});
