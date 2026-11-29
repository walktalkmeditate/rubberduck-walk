import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stageByName } from "../src/route-lookup.ts";
import type { Route } from "../src/types.ts";

const shikoku: Route = JSON.parse(readFileSync("routes/shikoku-88.json", "utf8"));

test("Okunoin resolves to the closure stage, not temple #4", () => {
  const s = stageByName(shikoku, "Kōya-san Okunoin");
  assert.equal(s?.nameJa, "高野山奥之院");
  assert.equal(s?.kmFromStart, undefined);
});

test("temple names resolve to temples", () => {
  assert.equal(stageByName(shikoku, "Dainichi-ji")?.index, 4);
});

test("unknown names resolve to nothing", () => {
  assert.equal(stageByName(shikoku, "Nowhere"), undefined);
});
