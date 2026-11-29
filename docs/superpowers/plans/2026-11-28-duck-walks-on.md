# The Duck Walks On — Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A resting duck sets out on the new moon after one lunar cycle, choosing its next route itself from open-pilgrimages; finished pilgrimages are archived permanently and listed in the feed.

**Architecture:** Pure, tested modules in `src/` (moon, depart, catalog, choose, import-route, history, route-lookup, archive) do all decisions. `scripts/advance.ts` and `scripts/build-feed.ts` do the I/O: fetch the open-pilgrimages catalog on a departure day, write `routes/<id>.json`, `state.json`, `archive/<id>.json`, `feed.json`. Nothing about the daily cron changes except what these two scripts now do.

**Tech Stack:** TypeScript run by `tsx`, Node 20 global `fetch`, `node:test` + `node:assert/strict`, `js-yaml` (existing). No new dependencies.

**Spec:** `../pilgrim-landing/docs/superpowers/specs/2026-11-28-duck-walks-on-design.md` (part A). Read it first.

## Global Constraints

- Branch: `feat/walks-on` (already created). Never push to `main` until the user says so; the cron commits to `main` daily.
- Run tests with `npm test`. Type-check with `npx tsc --noEmit`. Both must pass before every commit.
- Dates are UTC `YYYY-MM-DD` strings everywhere (`new Date().toISOString().slice(0,10)`).
- Coordinates are `[lon, lat]` (GeoJSON order). open-pilgrimages coordinates may carry a third elevation value; drop it.
- Departure: first new moon whose UTC date is ≥ `modeEnteredAt + 29.530588861 days` (rounded up to a whole date); a missed cron may still depart up to 2 days after that new moon.
- Choice tiers: never-completed pilgrimages → never-walked sections → all walkable. Then drop closed-this-month (`openMonths`), then nearest start by great-circle distance, ties broken by `sha1(today + ":" + firstSectionId)`.
- A section is walkable only if its `stages.json` exists and has ≥ 1 stage.
- open-pilgrimages raw base: `https://raw.githubusercontent.com/walktalkmeditate/open-pilgrimages/<tag>/`; latest tag from `https://api.github.com/repos/walktalkmeditate/open-pilgrimages/releases/latest` (`tag_name`).
- Archive URL in the feed: `https://cdn.jsdelivr.net/gh/walktalkmeditate/rubberduck-walk@main/archive/<route-id>.json`.
- Never rewrite existing `entries/*.md` (they are history).
- Comments: only for *why*, never restating code (user's global rule).

## Review Focus

1. **Stage index collisions.** Closure transit stages reuse indexes 1..n, so a resting entry with `stage: 4` must never resolve to temple #4. All lookups go by name (Task 6 tests this).
2. **Cron missing the new-moon day.** Departure must still happen if the cron fires 1–2 days late, and must not happen 3+ days late (Task 2).
3. **Network failure on departure day.** A failed catalog fetch leaves `state.json` untouched and exits 0, so the rest of the day's cron still runs (Task 7).
4. **Re-walking a pilgrimage years later.** A new route id must never overwrite an existing `routes/<id>.json` or `archive/<id>.json` (Task 5).
5. **Rest straddling the 365-day entry prune.** The archive merges with what it already holds, so pruned entry files never shrink an archive (Task 8).

---

### Task 1: Fixtures from real open-pilgrimages data

**Files:**
- Create: `test/fixtures/op/index.json`
- Create: `test/fixtures/op/routes/<id>/metadata.json` for all 14 sections
- Create: `test/fixtures/op/routes/<id>/stages.json` for every section that has one
- Create: `test/fixtures/README.md`

**Interfaces:**
- Produces: a directory mirroring the open-pilgrimages repo layout at tag `v1.13.0`, trimmed to the fields later tasks read.

- [ ] **Step 1: Generate trimmed fixtures from the local clone at the tag**

The clone lives at `../open-pilgrimages`. Run from the repo root:

```bash
git -C ../open-pilgrimages fetch -q --tags
node --input-type=module -e '
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
const TAG = "v1.13.0";
const show = (p) => { try { return execFileSync("git", ["-C", "../open-pilgrimages", "show", `${TAG}:${p}`], { encoding: "utf8", maxBuffer: 1 << 28 }); } catch { return null; } };
const index = JSON.parse(show("index.json"));
const out = "test/fixtures/op";
mkdirSync(out, { recursive: true });
writeFileSync(`${out}/index.json`, JSON.stringify({ release: index.release, pilgrimages: index.pilgrimages.map(({ id, name, kind, sections }) => ({ id, name, kind, sections })) }, null, 2) + "\n");
for (const p of index.pilgrimages) for (const id of p.sections) {
  const dir = `${out}/routes/${id}`;
  mkdirSync(dir, { recursive: true });
  const m = JSON.parse(show(`routes/${id}/metadata.json`));
  writeFileSync(`${dir}/metadata.json`, JSON.stringify({
    id: m.id, name: m.name, pilgrimage: m.pilgrimage,
    overview: { distanceKm: m.overview.distanceKm, startPoint: m.overview.startPoint, countries: m.overview.countries },
    logistics: { seasonalAvailability: { openMonths: m.logistics?.seasonalAvailability?.openMonths } },
  }, null, 2) + "\n");
  const s = show(`routes/${id}/stages.json`);
  if (s) {
    const st = JSON.parse(s);
    writeFileSync(`${dir}/stages.json`, JSON.stringify({ routeId: st.routeId, stages: st.stages.map(({ index, name, start, end, distanceKm }) => ({ index, name, start, end, distanceKm })) }, null, 2) + "\n");
  }
}
'
ls test/fixtures/op/routes/*/stages.json | wc -l
```

Expected: `12` (Iseji and Ōhechi have no `stages.json`).

- [ ] **Step 2: Write `test/fixtures/README.md`**

```markdown
# Fixtures

`op/` is a trimmed copy of walktalkmeditate/open-pilgrimages at tag v1.13.0,
generated by the command in docs/superpowers/plans/2026-11-28-duck-walks-on.md
(Task 1). Only fields the engine reads are kept. Do not hand-edit; regenerate.
Iseji and Ōhechi have no stages.json on purpose: they are stubs upstream.
```

- [ ] **Step 3: Commit**

```bash
git add test/fixtures
git commit -m "test: open-pilgrimages v1.13.0 fixtures for route choice"
```

---

### Task 2: New moons and the departure rule

**Files:**
- Create: `src/moon.ts`, `src/depart.ts`
- Test: `test/moon.test.ts`, `test/depart.test.ts`

**Interfaces:**
- Produces: `newMoonDates(fromIso: string, toIso: string): string[]` (inclusive range, UTC dates, ascending)
- Produces: `LUNAR_CYCLE_DAYS = 29.530588861`, `firstDepartureDate(restedAt: string): string`, `departureDue(state: State, today: string): boolean`

- [ ] **Step 1: Write the failing tests**

`test/moon.test.ts`:

```ts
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
```

`test/depart.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { departureDue, firstDepartureDate } from "../src/depart.ts";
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
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test`
Expected: FAIL, `Cannot find module '../src/moon.ts'`.

- [ ] **Step 3: Implement `src/moon.ts`**

```ts
// Meeus, Astronomical Algorithms ch. 49 (new-moon series without the
// planetary A1–A14 terms, which move the instant by under a minute).
const DEG = Math.PI / 180;
const SYNODIC = 29.530588861;
const K0_JDE = 2451550.09766;
const DELTA_T_DAYS = 69 / 86400;
const UNIX_EPOCH_JD = 2440587.5;

function newMoonJd(k: number): number {
  const T = k / 1236.85;
  const jde = K0_JDE + SYNODIC * k + 0.00015437 * T ** 2 - 0.00000015 * T ** 3 + 0.00000000073 * T ** 4;
  const E = 1 - 0.002516 * T - 0.0000074 * T ** 2;
  const M = (2.5534 + 29.1053567 * k - 0.0000014 * T ** 2 - 0.00000011 * T ** 3) * DEG;
  const Mp = (201.5643 + 385.81693528 * k + 0.0107582 * T ** 2 + 0.00001238 * T ** 3 - 0.000000058 * T ** 4) * DEG;
  const F = (160.7108 + 390.67050284 * k - 0.0016118 * T ** 2 - 0.00000227 * T ** 3 + 0.000000011 * T ** 4) * DEG;
  const O = (124.7746 - 1.56375588 * k + 0.0020672 * T ** 2 + 0.00000215 * T ** 3) * DEG;
  const s = Math.sin;
  const c =
    -0.4072 * s(Mp) + 0.17241 * E * s(M) + 0.01608 * s(2 * Mp) + 0.01039 * s(2 * F)
    + 0.00739 * E * s(Mp - M) - 0.00514 * E * s(Mp + M) + 0.00208 * E * E * s(2 * M)
    - 0.00111 * s(Mp - 2 * F) - 0.00057 * s(Mp + 2 * F) + 0.00056 * E * s(2 * Mp + M)
    - 0.00042 * s(3 * Mp) + 0.00042 * E * s(M + 2 * F) + 0.00038 * E * s(M - 2 * F)
    - 0.00024 * E * s(2 * Mp - M) - 0.00017 * s(O) - 0.00007 * s(Mp + 2 * M)
    + 0.00004 * s(2 * Mp - 2 * F) + 0.00004 * s(3 * M) + 0.00003 * s(Mp + M - 2 * F)
    + 0.00003 * s(2 * Mp + 2 * F) - 0.00003 * s(Mp + M + 2 * F) + 0.00003 * s(Mp - M + 2 * F)
    - 0.00002 * s(Mp - M - 2 * F) - 0.00002 * s(3 * Mp + M) + 0.00002 * s(4 * Mp);
  return jde + c - DELTA_T_DAYS;
}

function isoToJd(iso: string): number {
  return Date.parse(iso + "T00:00:00Z") / 86400000 + UNIX_EPOCH_JD;
}

function jdToIso(jd: number): string {
  return new Date((jd - UNIX_EPOCH_JD) * 86400000).toISOString().slice(0, 10);
}

export function newMoonDates(fromIso: string, toIso: string): string[] {
  const from = isoToJd(fromIso);
  const to = isoToJd(toIso) + 1;
  const out: string[] = [];
  for (let k = Math.floor((from - K0_JDE) / SYNODIC) - 1; ; k++) {
    const jd = newMoonJd(k);
    if (jd >= to) break;
    if (jd >= from) out.push(jdToIso(jd));
  }
  return out;
}
```

- [ ] **Step 4: Implement `src/depart.ts`**

```ts
import type { State } from "./types.ts";
import { newMoonDates } from "./moon.ts";

export const LUNAR_CYCLE_DAYS = 29.530588861;
const CATCH_UP_DAYS = 2;
const DAY_MS = 86400000;

function addDays(iso: string, days: number): string {
  return new Date(Date.parse(iso + "T00:00:00Z") + days * DAY_MS).toISOString().slice(0, 10);
}

export function firstDepartureDate(restedAt: string): string {
  const earliestMs = Date.parse(restedAt + "T00:00:00Z") + LUNAR_CYCLE_DAYS * DAY_MS;
  const earliest = new Date(Math.ceil(earliestMs / DAY_MS) * DAY_MS).toISOString().slice(0, 10);
  return newMoonDates(earliest, addDays(earliest, 31))[0];
}

export function departureDue(state: State, today: string): boolean {
  if (state.mode !== "resting") return false;
  const first = firstDepartureDate(state.modeEnteredAt);
  if (today < first) return false;
  const recent = newMoonDates(addDays(today, -CATCH_UP_DAYS), today);
  return recent.some((d) => d >= first);
}
```

- [ ] **Step 5: Run tests and type-check**

Run: `npm test && npx tsc --noEmit`
Expected: all pass.

- [ ] **Step 6: Commit**

```bash
git add src/moon.ts src/depart.ts test/moon.test.ts test/depart.test.ts
git commit -m "feat: the duck rests one lunar cycle and leaves on the new moon"
```

---

### Task 3: Types and the catalog loader

**Files:**
- Modify: `src/types.ts`
- Create: `src/catalog.ts`
- Test: `test/catalog.test.ts`, `test/helpers/fixture-fetch.ts`

**Interfaces:**
- Produces (in `types.ts`):

```ts
export interface Localized { en: string; ja?: string; [lang: string]: string | undefined }
export interface OpStage {
  index: number;
  name: Localized;
  start: { name: Localized; coordinates: number[] };
  end: { name: Localized; coordinates: number[] };
  distanceKm: number;
}
export interface CatalogSection {
  id: string;
  pilgrimageId: string;
  name: Localized;
  start: Coords;
  openMonths?: number[];
  distanceKm: number;
  country?: string;
  stages: OpStage[] | null;
}
export interface CatalogPilgrimage { id: string; name: Localized; kind: "alternatives" | "legs"; sections: string[] }
export interface Catalog { release: string; pilgrimages: CatalogPilgrimage[]; sections: Record<string, CatalogSection> }
export interface Closure { name: string; nameJa?: string; sealJa?: string; coords: Coords; transitStages: RouteStage[] }
```

and `Route` gains optional `nameJa?`, `pilgrimage?`, `pilgrimageName?`, `pilgrimageNameJa?`, `sections?: string[]`, `source?: string`, with `closure?: Closure`.

- Produces (in `catalog.ts`): `type FetchJson = (url: string) => Promise<unknown | null>` (null means 404); `OP_RAW`, `OP_LATEST_RELEASE`; `latestRelease(fetchJson): Promise<string>`; `loadCatalog(fetchJson, release): Promise<Catalog>`; `httpFetchJson: FetchJson`.
- Produces (test helper): `fixtureFetch: FetchJson` serving `test/fixtures/op`.

- [ ] **Step 1: Extend `src/types.ts`**

Replace the `Route` interface's `closure` block with `closure?: Closure;`, add the optional fields listed above to `Route`, and add the new interfaces from the Interfaces block verbatim.

- [ ] **Step 2: Write the test helper and failing test**

`test/helpers/fixture-fetch.ts`:

```ts
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { FetchJson } from "../../src/catalog.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "fixtures", "op");

export const fixtureFetch: FetchJson = async (url) => {
  if (url.endsWith("/releases/latest")) return { tag_name: "v1.13.0" };
  const rel = url.replace(/^.*\/open-pilgrimages\/[^/]+\//, "");
  try {
    return JSON.parse(await readFile(path.join(ROOT, rel), "utf8"));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
};
```

`test/catalog.test.ts`:

```ts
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
```

- [ ] **Step 3: Run to verify failure**

Run: `npm test`
Expected: FAIL, cannot find `../src/catalog.ts`.

- [ ] **Step 4: Implement `src/catalog.ts`**

```ts
import type { Catalog, CatalogPilgrimage, CatalogSection, Coords, Localized, OpStage } from "./types.ts";

export type FetchJson = (url: string) => Promise<unknown | null>;

export const OP_RAW = "https://raw.githubusercontent.com/walktalkmeditate/open-pilgrimages";
export const OP_LATEST_RELEASE = "https://api.github.com/repos/walktalkmeditate/open-pilgrimages/releases/latest";

export const httpFetchJson: FetchJson = async (url) => {
  const res = await fetch(url, { headers: { "user-agent": "rubberduck-walk" } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET ${url} → ${res.status}`);
  return res.json();
};

export async function latestRelease(fetchJson: FetchJson): Promise<string> {
  const body = (await fetchJson(OP_LATEST_RELEASE)) as { tag_name?: string } | null;
  if (!body?.tag_name) throw new Error("open-pilgrimages has no latest release");
  return body.tag_name;
}

interface OpMetadata {
  id: string;
  name: Localized;
  overview: { distanceKm: number; startPoint: { coordinates: number[] }; countries?: string[] };
  logistics?: { seasonalAvailability?: { openMonths?: number[] } };
}

export async function loadCatalog(fetchJson: FetchJson, release: string): Promise<Catalog> {
  const base = `${OP_RAW}/${release}`;
  const index = (await fetchJson(`${base}/index.json`)) as { pilgrimages: CatalogPilgrimage[] } | null;
  if (!index) throw new Error(`open-pilgrimages ${release} has no index.json`);
  const pilgrimages = index.pilgrimages.map(({ id, name, kind, sections }) => ({ id, name, kind, sections }));
  const sections: Record<string, CatalogSection> = {};
  for (const p of pilgrimages) {
    for (const id of p.sections) {
      const meta = (await fetchJson(`${base}/routes/${id}/metadata.json`)) as OpMetadata | null;
      if (!meta) continue;
      const stagesDoc = (await fetchJson(`${base}/routes/${id}/stages.json`)) as { stages: OpStage[] } | null;
      const [lon, lat] = meta.overview.startPoint.coordinates;
      sections[id] = {
        id,
        pilgrimageId: p.id,
        name: meta.name,
        start: [lon, lat] as Coords,
        openMonths: meta.logistics?.seasonalAvailability?.openMonths,
        distanceKm: meta.overview.distanceKm,
        country: meta.overview.countries?.[0],
        stages: stagesDoc?.stages ?? null,
      };
    }
  }
  return { release, pilgrimages, sections };
}
```

- [ ] **Step 5: Run tests and type-check**

Run: `npm test && npx tsc --noEmit`
Expected: all pass (existing advance/feed tests still compile with the widened `Route`).

- [ ] **Step 6: Commit**

```bash
git add src/types.ts src/catalog.ts test/catalog.test.ts test/helpers/fixture-fetch.ts
git commit -m "feat: read the open-pilgrimages catalog"
```

---

### Task 4: Choosing the next route

**Files:**
- Create: `src/choose.ts`
- Test: `test/choose.test.ts`

**Interfaces:**
- Consumes: `Catalog`, `CatalogSection`, `Coords` from Task 3.
- Produces: `interface History { completedPilgrimages: Set<string>; walkedSections: Set<string> }`, `interface Choice { pilgrimageId: string; sectionIds: string[] }`, `greatCircleKm(a: Coords, b: Coords): number`, `chooseNextRoute(catalog: Catalog, history: History, here: Coords, today: string): Choice | null`.

- [ ] **Step 1: Write the failing tests**

`test/choose.test.ts`:

```ts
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
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test`
Expected: FAIL, cannot find `../src/choose.ts`.

- [ ] **Step 3: Implement `src/choose.ts`**

```ts
import { createHash } from "node:crypto";
import type { Catalog, CatalogSection, Coords } from "./types.ts";

export interface History { completedPilgrimages: Set<string>; walkedSections: Set<string> }
export interface Choice { pilgrimageId: string; sectionIds: string[] }

interface Unit extends Choice { start: Coords; open: boolean }

const EARTH_KM = 6371;
const RAD = Math.PI / 180;

export function greatCircleKm([lon1, lat1]: Coords, [lon2, lat2]: Coords): number {
  const dLat = (lat2 - lat1) * RAD;
  const dLon = (lon2 - lon1) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

function walkable(s: CatalogSection | undefined): s is CatalogSection {
  return !!s && Array.isArray(s.stages) && s.stages.length > 0;
}

function openIn(s: CatalogSection, month: number): boolean {
  return !s.openMonths || s.openMonths.length === 0 || s.openMonths.includes(month);
}

function tieKey(today: string, id: string): string {
  return createHash("sha1").update(`${today}:${id}`).digest("hex");
}

function units(catalog: Catalog, month: number): Unit[] {
  return catalog.pilgrimages.flatMap((p): Unit[] => {
    const secs = p.sections.map((id) => catalog.sections[id]);
    if (p.kind === "legs") {
      if (secs.length === 0 || !secs.every(walkable)) return [];
      const legs = secs as CatalogSection[];
      return [{ pilgrimageId: p.id, sectionIds: legs.map((s) => s.id), start: legs[0].start, open: legs.every((s) => openIn(s, month)) }];
    }
    return secs.filter(walkable).map((s) => ({ pilgrimageId: p.id, sectionIds: [s.id], start: s.start, open: openIn(s, month) }));
  });
}

export function chooseNextRoute(catalog: Catalog, history: History, here: Coords, today: string): Choice | null {
  const all = units(catalog, Number(today.slice(5, 7)));
  const tiers = [
    all.filter((u) => !history.completedPilgrimages.has(u.pilgrimageId)),
    all.filter((u) => u.sectionIds.some((id) => !history.walkedSections.has(id))),
    all,
  ];
  const tier = tiers.find((t) => t.length > 0);
  if (!tier) return null;
  const open = tier.filter((u) => u.open);
  if (open.length === 0) return null;
  open.sort((a, b) =>
    greatCircleKm(here, a.start) - greatCircleKm(here, b.start)
    || tieKey(today, a.sectionIds[0]).localeCompare(tieKey(today, b.sectionIds[0])));
  const { pilgrimageId, sectionIds } = open[0];
  return { pilgrimageId, sectionIds };
}
```

- [ ] **Step 4: Run tests and type-check**

Run: `npm test && npx tsc --noEmit`
Expected: all pass. If "with every pilgrimage completed" picks a different section, print the sorted distances and check the fixture's start points before touching the rule.

- [ ] **Step 5: Commit**

```bash
git add src/choose.ts test/choose.test.ts
git commit -m "feat: the duck chooses its next route from open-pilgrimages"
```

---

### Task 5: Importing a route, closures, history, route ids

**Files:**
- Create: `src/import-route.ts`, `src/history.ts`
- Create: `closures/shikoku-88.json`, `closures/kumano-kodo.json`
- Modify: `routes/shikoku-88.json` (add `pilgrimage`, `pilgrimageName`, `pilgrimageNameJa`, `sections`, closure `nameJa`/`sealJa`, transit `nameJa`)
- Test: `test/import-route.test.ts`, `test/history.test.ts`

**Interfaces:**
- Consumes: `Catalog`, `Choice`, `History`, `Closure`, `Route`, `State`.
- Produces: `importRoute(catalog: Catalog, choice: Choice, opts: { id: string; closure?: Closure }): Route`; `routeIdFor(choice: Choice, existingIds: Set<string>, today: string): string`; `historyFrom(routes: Route[], archivedRouteIds: string[], state: State): History`.

- [ ] **Step 1: Write the closures**

`closures/kumano-kodo.json` (coordinates from OSM node 4907135368 Hayatama and node 7456458892 Nachi, looked up 2026-11-28):

```json
{
  "name": "Kumano Nachi Taisha",
  "nameJa": "熊野那智大社",
  "sealJa": "那智",
  "coords": [135.89017, 33.66858],
  "transitStages": [
    { "index": 1, "name": "Kumano Hayatama Taisha", "nameJa": "熊野速玉大社", "coords": [135.98489, 33.73138] },
    { "index": 2, "name": "Kumano Nachi Taisha", "nameJa": "熊野那智大社", "coords": [135.89017, 33.66858] }
  ]
}
```

`closures/shikoku-88.json`:

```json
{
  "name": "Kōya-san Okunoin",
  "nameJa": "高野山奥之院",
  "sealJa": "高野山",
  "coords": [135.589, 34.2167],
  "transitStages": [
    { "index": 1, "name": "Tokushima port", "nameJa": "徳島港", "coords": [134.555, 34.067] },
    { "index": 2, "name": "Wakayama", "nameJa": "和歌山", "coords": [135.17, 34.23] },
    { "index": 3, "name": "Hashimoto", "nameJa": "橋本", "coords": [135.604, 34.312] },
    { "index": 4, "name": "Kōya-san Okunoin", "nameJa": "高野山奥之院", "coords": [135.589, 34.2167] }
  ]
}
```

- [ ] **Step 2: Update the legacy route record**

```bash
node --input-type=module -e '
import { readFileSync, writeFileSync } from "node:fs";
const r = JSON.parse(readFileSync("routes/shikoku-88.json", "utf8"));
const closure = JSON.parse(readFileSync("closures/shikoku-88.json", "utf8"));
const out = {
  id: r.id, name: r.name, nameJa: "四国八十八箇所", country: r.country, distanceKm: r.distanceKm,
  pilgrimage: "shikoku-88", pilgrimageName: "Shikoku Henro", pilgrimageNameJa: "四国八十八箇所",
  sections: ["shikoku-88-awa", "shikoku-88-tosa", "shikoku-88-iyo", "shikoku-88-sanuki"],
  stages: r.stages, closure,
};
writeFileSync("routes/shikoku-88.json", JSON.stringify(out, null, 2) + "\n");
'
git diff --stat routes/shikoku-88.json
```

Expected: stages unchanged; closure gains Japanese names.

- [ ] **Step 3: Write the failing tests**

`test/import-route.test.ts`:

```ts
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
```

`test/history.test.ts`:

```ts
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
```

- [ ] **Step 4: Run to verify failure**

Run: `npm test`
Expected: FAIL, cannot find `../src/import-route.ts` / `../src/history.ts`.

- [ ] **Step 5: Implement `src/import-route.ts`**

```ts
import type { Catalog, Closure, Coords, OpStage, Route, RouteStage } from "./types.ts";
import type { Choice } from "./choose.ts";

function point(index: number, place: OpStage["start"], km: number): RouteStage {
  const [lon, lat] = place.coordinates;
  const stage: RouteStage = { index, name: place.name.en, coords: [lon, lat] as Coords, kmFromStart: km };
  if (place.name.ja) stage.nameJa = place.name.ja;
  return stage;
}

export function importRoute(catalog: Catalog, choice: Choice, opts: { id: string; closure?: Closure }): Route {
  const pilgrimage = catalog.pilgrimages.find((p) => p.id === choice.pilgrimageId);
  if (!pilgrimage) throw new Error(`Unknown pilgrimage ${choice.pilgrimageId}`);
  const sections = choice.sectionIds.map((id) => {
    const s = catalog.sections[id];
    if (!s?.stages?.length) throw new Error(`Section ${id} has no stages to walk`);
    return s;
  });

  const stages: RouteStage[] = [];
  let km = 0;
  for (const s of sections) {
    const ordered = [...(s.stages ?? [])].sort((a, b) => a.index - b.index);
    if (stages.length === 0) stages.push(point(1, ordered[0].start, 0));
    for (const st of ordered) {
      km = Math.round((km + st.distanceKm) * 10) / 10;
      stages.push(point(stages.length + 1, st.end, km));
    }
  }

  const single = sections.length === 1 ? sections[0] : undefined;
  const route: Route = {
    id: opts.id,
    name: single ? single.name.en : pilgrimage.name.en,
    country: sections[0].country ?? "",
    distanceKm: Math.round(sections.reduce((n, s) => n + s.distanceKm, 0) * 10) / 10,
    pilgrimage: pilgrimage.id,
    pilgrimageName: pilgrimage.name.en,
    sections: choice.sectionIds,
    source: `open-pilgrimages ${catalog.release}`,
    stages,
  };
  const nameJa = single ? single.name.ja : pilgrimage.name.ja;
  if (nameJa) route.nameJa = nameJa;
  if (pilgrimage.name.ja) route.pilgrimageNameJa = pilgrimage.name.ja;
  if (opts.closure) route.closure = opts.closure;
  return route;
}

export function routeIdFor(choice: Choice, existingIds: Set<string>, today: string): string {
  const base = choice.sectionIds.length > 1 ? choice.pilgrimageId : choice.sectionIds[0];
  if (!existingIds.has(base)) return base;
  const dated = `${base}-${today.slice(0, 4)}`;
  if (!existingIds.has(dated)) return dated;
  let n = 2;
  while (existingIds.has(`${dated}-${n}`)) n++;
  return `${dated}-${n}`;
}
```

- [ ] **Step 6: Implement `src/history.ts`**

```ts
import type { Route, State } from "./types.ts";
import type { History } from "./choose.ts";

export function historyFrom(routes: Route[], archivedRouteIds: string[], state: State): History {
  const archived = new Set(archivedRouteIds);
  if (state.mode === "resting") archived.add(state.route);
  const completedPilgrimages = new Set<string>();
  const walkedSections = new Set<string>();
  for (const r of routes) {
    for (const id of r.sections ?? [r.id]) walkedSections.add(id);
    if (archived.has(r.id)) completedPilgrimages.add(r.pilgrimage ?? r.id);
  }
  return { completedPilgrimages, walkedSections };
}
```

- [ ] **Step 7: Run tests and type-check**

Run: `npm test && npx tsc --noEmit`
Expected: all pass. If the Shikoku legs test name differs, check `test/fixtures/op/index.json` for the pilgrimage's `name.en` and fix the expectation to the real string.

- [ ] **Step 8: Commit**

```bash
git add src/import-route.ts src/history.ts closures routes/shikoku-88.json test/import-route.test.ts test/history.test.ts
git commit -m "feat: import open-pilgrimages routes with curated closures

Kumano gets the Sanzan closure (Hayatama, then rest under Nachi). The
Shikoku record gains its pilgrimage fields and Japanese closure names."
```

---

### Task 6: Closure-less routes, name lookups, departure-day threshold

**Files:**
- Modify: `src/advance.ts:31-44`
- Create: `src/route-lookup.ts`
- Modify: `src/lines.ts:65-79` (`pickDayKind`)
- Modify: `duck.ts` (`writeEntry` and `cmdLetter` km lookup)
- Test: `test/advance.test.ts`, `test/route-lookup.test.ts`, `test/lines.test.ts`

**Interfaces:**
- Produces: `stageByName(route: Route, name: string): RouteStage | undefined` (searches `stages`, then `closure.transitStages`).

- [ ] **Step 1: Write the failing tests**

Append to `test/advance.test.ts`:

```ts
test("a route without a closure rests at its last stage", () => {
  const open: Route = { ...shikoku, closure: undefined };
  const state: State = {
    route: "shikoku-88", stage: 3, stageName: "Konsenji", coords: [134.570, 34.135],
    mode: "walking", modeEnteredAt: "2026-04-20", lastAdvancedAt: "2026-04-22",
  };
  const next = advance(state, open, "2026-04-23");
  assert.equal(next.mode, "resting");
  assert.equal(next.stage, 3);
  assert.equal(next.stageName, "Konsenji");
  assert.equal(next.modeEnteredAt, "2026-04-23");
  assert.equal(next.lastAdvancedAt, "2026-04-23");
});

test("the Kumano closure ends resting under Nachi", () => {
  const kumano: Route = {
    id: "kumano-kodo-nakahechi", name: "Nakahechi", country: "JP", distanceKm: 36,
    stages: [{ index: 1, name: "Takijiri-oji", coords: [135.504, 33.776] }, { index: 2, name: "Kumano Hongu Taisha", coords: [135.7737, 33.8404] }],
    closure: {
      name: "Kumano Nachi Taisha", coords: [135.89017, 33.66858],
      transitStages: [
        { index: 1, name: "Kumano Hayatama Taisha", coords: [135.98489, 33.73138] },
        { index: 2, name: "Kumano Nachi Taisha", coords: [135.89017, 33.66858] },
      ],
    },
  };
  const atHongu: State = { route: kumano.id, stage: 2, stageName: "Kumano Hongu Taisha", coords: [135.7737, 33.8404], mode: "walking", modeEnteredAt: "2026-12-10", lastAdvancedAt: "2026-12-14" };
  const d1 = advance(atHongu, kumano, "2026-12-15");
  assert.equal(d1.stageName, "Kumano Hayatama Taisha");
  const d2 = advance(d1, kumano, "2026-12-16");
  assert.equal(d2.mode, "resting");
  assert.equal(d2.stageName, "Kumano Nachi Taisha");
});
```

`test/route-lookup.test.ts`:

```ts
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
```

Append to `test/lines.test.ts` (it already imports `pickDayKind` and builds `State` objects; reuse its existing imports):

```ts
test("pickDayKind: departure day writes a threshold", () => {
  const state: State = {
    route: "kumano-kodo-nakahechi", stage: 1, stageName: "Takijiri-oji", coords: [135.504, 33.776],
    mode: "beginning", modeEnteredAt: "2026-12-09", lastAdvancedAt: "2026-12-09",
  };
  assert.deepEqual(pickDayKind(state, "2026-12-09"), { dayKind: "walk-with-line", entryKind: "threshold" });
});
```

If `test/lines.test.ts` does not import `State`, add `import type { State } from "../src/types.ts";` at the top.

- [ ] **Step 2: Run to verify failure**

Run: `npm test`
Expected: FAIL: closure-less route throws "has no closure defined"; `route-lookup.ts` missing; departure day returns `offering` or `meditation`.

- [ ] **Step 3: Implement**

`src/advance.ts`, replace the block after `// final stage reached — flip to completing` up to the `return` of completing with:

```ts
    if (!route.closure) {
      return { ...state, mode: "resting", modeEnteredAt: today, lastAdvancedAt: today };
    }
    const firstTransit = route.closure.transitStages[0];
```

(the existing `return { ...state, stage: firstTransit.index, … mode: "completing" … }` stays below it).

`src/route-lookup.ts`:

```ts
import type { Route, RouteStage } from "./types.ts";

// Closure transit stages reuse indexes 1..n, so stage numbers collide with
// the walk's own stages; names do not.
export function stageByName(route: Route, name: string): RouteStage | undefined {
  return route.stages.find((s) => s.name === name)
    ?? route.closure?.transitStages.find((s) => s.name === name);
}
```

`src/lines.ts`, in `pickDayKind`, insert before the coin:

```ts
  if (state.mode === "beginning" && state.modeEnteredAt === today) {
    return { dayKind: "walk-with-line", entryKind: "threshold" };
  }
```

`duck.ts`: import `stageByName` from `./src/route-lookup.ts`; in both `writeEntry` and `cmdLetter` replace

```ts
    const s = route.stages.find((x) => x.index === state.stage);
```

with

```ts
    const s = stageByName(route, state.stageName);
```

- [ ] **Step 4: Run tests and type-check**

Run: `npm test && npx tsc --noEmit`
Expected: all pass, including the existing advance tests.

- [ ] **Step 5: Commit**

```bash
git add src/advance.ts src/route-lookup.ts src/lines.ts duck.ts test/advance.test.ts test/route-lookup.test.ts test/lines.test.ts
git commit -m "fix: look stages up by name; routes may end without a closure

Resting entries at Okunoin carry the transit index 4 and were resolving to
temple #4 (Dainichi-ji), which is why the feed put the duck 9 km from the
start. Departure day now writes a threshold, the arrival's counterpart."
```

---

### Task 7: Departure in `./duck advance` and `./duck next`

**Files:**
- Create: `src/routes-io.ts`, `src/departure.ts`
- Modify: `scripts/advance.ts`, `duck.ts` (`cmdNext`)
- Delete: `routes/queue.json`
- Test: `test/departure.test.ts`

**Interfaces:**
- Consumes: `departureDue`, `latestRelease`, `loadCatalog`, `chooseNextRoute`, `historyFrom`, `importRoute`, `routeIdFor`, `beginRoute`.
- Produces: `readAllRoutes(dir: string): Promise<Route[]>`, `listArchiveIds(dir: string): Promise<string[]>`, `readClosure(dir: string, pilgrimageId: string): Promise<Closure | undefined>`; `depart(input: DepartInput): Promise<DepartResult>` where

```ts
export interface DepartInput {
  state: State; today: string; fetchJson: FetchJson;
  routes: Route[]; archivedRouteIds: string[];
  closureFor: (pilgrimageId: string) => Promise<Closure | undefined>;
  forced?: string;
}
export type DepartResult =
  | { kind: "departed"; state: State; route: Route }
  | { kind: "stayed"; reason: string };
```

- [ ] **Step 1: Write the failing test**

`test/departure.test.ts`:

```ts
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
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test`
Expected: FAIL, cannot find `../src/departure.ts`.

- [ ] **Step 3: Implement `src/departure.ts`**

```ts
import type { Closure, Route, State } from "./types.ts";
import { latestRelease, loadCatalog, type FetchJson } from "./catalog.ts";
import { chooseNextRoute, type Choice } from "./choose.ts";
import { historyFrom } from "./history.ts";
import { importRoute, routeIdFor } from "./import-route.ts";
import { beginRoute } from "./advance.ts";
import type { Catalog } from "./types.ts";

export interface DepartInput {
  state: State; today: string; fetchJson: FetchJson;
  routes: Route[]; archivedRouteIds: string[];
  closureFor: (pilgrimageId: string) => Promise<Closure | undefined>;
  forced?: string;
}
export type DepartResult =
  | { kind: "departed"; state: State; route: Route }
  | { kind: "stayed"; reason: string };

function forcedChoice(catalog: Catalog, id: string): Choice | string {
  const legs = catalog.pilgrimages.find((p) => p.id === id && p.kind === "legs");
  if (legs) return { pilgrimageId: legs.id, sectionIds: legs.sections };
  const section = catalog.sections[id];
  if (!section) return `${id} is not in open-pilgrimages ${catalog.release}`;
  if (!section.stages?.length) return `${id} has no stages yet`;
  return { pilgrimageId: section.pilgrimageId, sectionIds: [id] };
}

export async function depart(input: DepartInput): Promise<DepartResult> {
  const { state, today, fetchJson, routes, archivedRouteIds, closureFor, forced } = input;
  let catalog: Catalog;
  try {
    catalog = await loadCatalog(fetchJson, await latestRelease(fetchJson));
  } catch (err) {
    return { kind: "stayed", reason: `catalog unavailable: ${(err as Error).message}` };
  }

  let choice: Choice | null;
  if (forced) {
    const c = forcedChoice(catalog, forced);
    if (typeof c === "string") return { kind: "stayed", reason: c };
    choice = c;
  } else {
    choice = chooseNextRoute(catalog, historyFrom(routes, archivedRouteIds, state), state.coords, today);
    if (!choice) return { kind: "stayed", reason: "every candidate route is closed this month" };
  }

  const id = routeIdFor(choice, new Set([...routes.map((r) => r.id), ...archivedRouteIds]), today);
  const route = importRoute(catalog, choice, { id, closure: await closureFor(choice.pilgrimageId) });
  return { kind: "departed", state: beginRoute(state, route, today), route };
}
```

- [ ] **Step 4: Implement `src/routes-io.ts`**

```ts
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { Closure, Route } from "./types.ts";

async function jsonFiles(dir: string): Promise<string[]> {
  try {
    return (await readdir(dir)).filter((f) => f.endsWith(".json"));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
}

export async function readAllRoutes(dir: string): Promise<Route[]> {
  const files = await jsonFiles(dir);
  return Promise.all(files.map(async (f) => JSON.parse(await readFile(path.join(dir, f), "utf8")) as Route));
}

export async function listArchiveIds(dir: string): Promise<string[]> {
  return (await jsonFiles(dir)).map((f) => f.replace(/\.json$/, ""));
}

export async function readClosure(dir: string, pilgrimageId: string): Promise<Closure | undefined> {
  try {
    return JSON.parse(await readFile(path.join(dir, `${pilgrimageId}.json`), "utf8")) as Closure;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw err;
  }
}
```

- [ ] **Step 5: Wire `scripts/advance.ts`**

Replace the file with:

```ts
#!/usr/bin/env -S tsx
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { advance } from "../src/advance.ts";
import { departureDue } from "../src/depart.ts";
import { depart } from "../src/departure.ts";
import { httpFetchJson } from "../src/catalog.ts";
import { listArchiveIds, readAllRoutes, readClosure } from "../src/routes-io.ts";
import type { State, Route } from "../src/types.ts";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");
const dir = (name: string) => path.join(REPO_ROOT, name);

export async function setOut(state: State, today: string, forced?: string): Promise<boolean> {
  const result = await depart({
    state, today, forced, fetchJson: httpFetchJson,
    routes: await readAllRoutes(dir("routes")),
    archivedRouteIds: await listArchiveIds(dir("archive")),
    closureFor: (id) => readClosure(dir("closures"), id),
  });
  if (result.kind === "stayed") {
    console.log(`duck: stays at ${state.stageName} — ${result.reason}`);
    return false;
  }
  await writeFile(path.join(dir("routes"), `${result.route.id}.json`), JSON.stringify(result.route, null, 2) + "\n");
  await writeFile(dir("state.json"), JSON.stringify(result.state, null, 2) + "\n");
  console.log(`duck: sets out on the ${result.route.name} from ${result.state.stageName}`);
  return true;
}

async function main() {
  const today = process.env.DUCK_TODAY ?? new Date().toISOString().slice(0, 10);
  const state: State = JSON.parse(await readFile(dir("state.json"), "utf8"));

  if (departureDue(state, today)) {
    await setOut(state, today);
    return;
  }

  const route: Route = JSON.parse(await readFile(path.join(dir("routes"), `${state.route}.json`), "utf8"));
  const next = advance(state, route, today);
  await writeFile(dir("state.json"), JSON.stringify(next, null, 2) + "\n");
  if (next.stage !== state.stage || next.mode !== state.mode) {
    console.log(`duck: ${state.stageName} (${state.mode}) → ${next.stageName} (${next.mode})`);
  } else {
    console.log(`duck: still at ${next.stageName} (${next.mode})`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
```

`DUCK_TODAY` exists only so the user can rehearse a date (Task 10); the cron never sets it.

- [ ] **Step 6: Rewrite `cmdNext` in `duck.ts`**

```ts
async function cmdNext(routeId: string | undefined) {
  if (!routeId) {
    console.error("usage: ./duck next <section-id|legs-pilgrimage-id>  (any id from open-pilgrimages index.json)");
    process.exit(2);
  }
  const state = await readState();
  if (state.mode !== "resting") {
    console.error(`duck is ${state.mode}; it can only set out from rest`);
    process.exit(1);
  }
  const { setOut } = await import("./scripts/advance.ts");
  const today = new Date().toISOString().slice(0, 10);
  if (!(await setOut(state, today, routeId))) process.exit(1);
}
```

Remove the now-unused `beginRoute` import from `duck.ts`, delete `routes/queue.json`, and update the usage string's `next <route-id>` to `next <open-pilgrimages-id>`.

- [ ] **Step 7: Run tests and type-check**

Run: `npm test && npx tsc --noEmit`
Expected: all pass.

- [ ] **Step 8: Commit**

```bash
git rm routes/queue.json
git add src/departure.ts src/routes-io.ts scripts/advance.ts duck.ts test/departure.test.ts
git commit -m "feat: ./duck advance sets out on the new moon; queue.json retires

Resting used to be frozen until someone ran beginRoute by hand, which never
happened: the duck sat at Okunoin from July 29. Now the cron departs on its
own, and a failed fetch leaves the duck resting for the next day to retry."
```

---

### Task 8: Archive and feed chapters

**Files:**
- Create: `src/archive.ts`
- Modify: `src/types.ts` (add `Archive`, `PilgrimageSummary`; `FeedDuck.stageNameJa?`, `FeedEntry.stageNameJa?`, `Feed.pilgrimages?`)
- Modify: `src/feed.ts` (extract `toFeedEntries`, add `stageNameJa`, accept `pilgrimages`)
- Modify: `scripts/build-feed.ts`, `scripts/purge.sh`
- Test: `test/archive.test.ts`, `test/feed.test.ts`

**Interfaces:**
- Produces (types):

```ts
export interface Archive {
  route: string; pilgrimage: string; name: string; nameJa?: string; sealJa?: string;
  startedAt: string; restedAt: string; lastDate: string; km: number;
  path: Coords[]; entries: FeedEntry[];
}
export interface PilgrimageSummary {
  route: string; name: string; nameJa?: string; sealJa?: string;
  startedAt: string; restedAt: string; lastDate: string; km: number; archive: string;
}
```

- Produces: `toFeedEntries(entries: Entry[], route: Route): FeedEntry[]`; `buildArchive(input: { state: State; route: Route; entries: Entry[]; existing: Archive | null }): Archive`; `summarizeArchive(a: Archive): PilgrimageSummary`; `ARCHIVE_BASE`; `buildFeed({ state, route, entries, today, pilgrimages? })`.

- [ ] **Step 1: Write the failing tests**

`test/archive.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildArchive, summarizeArchive } from "../src/archive.ts";
import type { Entry, Route, State } from "../src/types.ts";

const shikoku: Route = JSON.parse(readFileSync("routes/shikoku-88.json", "utf8"));
const state: State = {
  route: "shikoku-88", stage: 4, stageName: "Kōya-san Okunoin", coords: [135.589, 34.2167],
  mode: "resting", modeEnteredAt: "2026-07-29", lastAdvancedAt: "2026-07-29",
};
const entry = (date: string, stageName: string, stage: number, kind: Entry["kind"] = "offering", route = "shikoku-88"): Entry => ({
  date, route, stage, stageName, coords: [135, 34], kind, glyph: "◯",
  body: date, paragraphs: [date], filePath: `/fake/${date}.md`, ageDays: 0,
});
const entries = [
  entry("2026-04-22", "Ryozen-ji", 1),
  entry("2026-07-29", "Kōya-san Okunoin", 4, "threshold"),
  entry("2026-11-28", "Kōya-san Okunoin", 4, "meditation"),
  entry("2026-11-28", "Elsewhere", 1, "offering", "other-route"),
];

test("archive holds only its route's entries, newest first, with dates and seal", () => {
  const a = buildArchive({ state, route: shikoku, entries, existing: null });
  assert.equal(a.route, "shikoku-88");
  assert.equal(a.pilgrimage, "shikoku-88");
  assert.equal(a.name, "Shikoku Henro");
  assert.equal(a.sealJa, "高野山");
  assert.equal(a.startedAt, "2026-04-22");
  assert.equal(a.restedAt, "2026-07-29");
  assert.equal(a.lastDate, "2026-11-28");
  assert.deepEqual(a.entries.map((e) => e.date), ["2026-11-28", "2026-07-29", "2026-04-22"]);
  assert.equal(a.path.length, 88);
});

test("rest entries get the closure's Japanese name, not temple #4's", () => {
  const a = buildArchive({ state, route: shikoku, entries, existing: null });
  assert.equal(a.entries[0].stageNameJa, "高野山奥之院");
});

test("an archive never loses entries whose files were pruned", () => {
  const first = buildArchive({ state, route: shikoku, entries, existing: null });
  const later = buildArchive({ state, route: shikoku, entries: entries.slice(1), existing: first });
  assert.deepEqual(later.entries.map((e) => e.date), ["2026-11-28", "2026-07-29", "2026-04-22"]);
  assert.equal(later.startedAt, "2026-04-22");
});

test("summary points at the jsDelivr archive URL", () => {
  const s = summarizeArchive(buildArchive({ state, route: shikoku, entries, existing: null }));
  assert.equal(s.archive, "https://cdn.jsdelivr.net/gh/walktalkmeditate/rubberduck-walk@main/archive/shikoku-88.json");
  assert.equal(s.sealJa, "高野山");
  assert.equal("entries" in s, false);
});
```

Append to `test/feed.test.ts`:

```ts
test("buildFeed passes stageNameJa through for the duck and entries", () => {
  const withJa: Route = { ...shikoku, stages: shikoku.stages.map((s, i) => ({ ...s, nameJa: i === 1 ? "極楽寺" : undefined })) };
  const feed = buildFeed({ state, route: withJa, entries: [recentEntry], today: "2026-04-23" });
  assert.equal(feed.duck.stageNameJa, "極楽寺");
  assert.equal(feed.entries[0].stageNameJa, "極楽寺");
});

test("buildFeed lists pilgrimages oldest first", () => {
  const p = (route: string, startedAt: string) => ({ route, name: route, startedAt, restedAt: startedAt, lastDate: startedAt, km: 1, archive: `u/${route}` });
  const feed = buildFeed({ state, route: shikoku, entries: [], today: "2026-04-23", pilgrimages: [p("b", "2027-02-06"), p("a", "2026-04-22")] });
  assert.deepEqual(feed.pilgrimages?.map((x) => x.route), ["a", "b"]);
});

test("buildFeed omits pilgrimages when there are none", () => {
  const feed = buildFeed({ state, route: shikoku, entries: [], today: "2026-04-23" });
  assert.equal(feed.pilgrimages, undefined);
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test`
Expected: FAIL, `archive.ts` missing and `stageNameJa` undefined.

- [ ] **Step 3: Add the types**

In `src/types.ts` add `Archive` and `PilgrimageSummary` from the Interfaces block; add `stageNameJa?: string;` to `FeedDuck` and `FeedEntry`; add `pilgrimages?: PilgrimageSummary[];` to `Feed`.

- [ ] **Step 4: Refactor `src/feed.ts`**

Move the body of the `fresh.map(...)` into an exported `toFeedEntries(entries: Entry[], route: Route): FeedEntry[]` that sorts newest-first itself and computes `kmSinceLastEntry` exactly as today. Inside the per-entry mapping, after `if (e.heardId) …`, add:

```ts
    if (e.route === route.id) {
      const ja = stageByName(route, e.stageName)?.nameJa;
      if (ja) fe.stageNameJa = ja;
    }
```

Change `stageKm(route, e.stage)` in `entryKmFor` to `stageByName(route, e.stageName)?.kmFromStart` (and delete the now-unused `stageKm` only if nothing else uses it; `duckKm` still needs a by-index lookup for walking stages, so keep `stageKm` for that one call).

`buildFeed` becomes:

```ts
interface BuildFeedOpts { state: State; route: Route; entries: Entry[]; today: string; pilgrimages?: PilgrimageSummary[] }

export function buildFeed({ state, route, entries, today, pilgrimages }: BuildFeedOpts): Feed {
  const feedEntries = toFeedEntries(entries.filter((e) => e.ageDays <= MAX_AGE_DAYS), route);
  // …progress / duckKm / daysOnRoute unchanged…
  const stageNameJa = stageByName(route, state.stageName)?.nameJa;
  const feed: Feed = {
    generatedAt: new Date().toISOString(),
    duck: {
      // …existing fields unchanged…
      ...(stageNameJa ? { stageNameJa } : {}),
    },
    entries: feedEntries,
    routePath: { [route.id]: route.stages.map((s) => s.coords) },
  };
  if (pilgrimages && pilgrimages.length > 0) {
    feed.pilgrimages = [...pilgrimages].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  }
  return feed;
}
```

Import `stageByName` from `./route-lookup.ts` and `PilgrimageSummary` from `./types.ts`.

- [ ] **Step 5: Implement `src/archive.ts`**

```ts
import type { Archive, Entry, FeedEntry, PilgrimageSummary, Route, State } from "./types.ts";
import { toFeedEntries } from "./feed.ts";

export const ARCHIVE_BASE = "https://cdn.jsdelivr.net/gh/walktalkmeditate/rubberduck-walk@main/archive";

const key = (e: FeedEntry) => `${e.date}|${e.kind}|${e.stageName}`;

export function buildArchive({ state, route, entries, existing }: { state: State; route: Route; entries: Entry[]; existing: Archive | null }): Archive {
  const fresh = toFeedEntries(entries.filter((e) => e.route === route.id), route);
  const byKey = new Map<string, FeedEntry>();
  for (const e of existing?.entries ?? []) byKey.set(key(e), e);
  for (const e of fresh) byKey.set(key(e), e);
  const merged = [...byKey.values()].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  if (merged.length === 0) throw new Error(`No entries to archive for ${route.id}`);

  const archive: Archive = {
    route: route.id,
    pilgrimage: route.pilgrimage ?? route.id,
    name: route.pilgrimageName ?? route.name,
    startedAt: merged[merged.length - 1].date,
    restedAt: state.modeEnteredAt,
    lastDate: merged[0].date,
    km: route.distanceKm,
    path: route.stages.map((s) => s.coords),
    entries: merged,
  };
  const nameJa = route.pilgrimageNameJa ?? route.nameJa;
  if (nameJa) archive.nameJa = nameJa;
  if (route.closure?.sealJa) archive.sealJa = route.closure.sealJa;
  return archive;
}

export function summarizeArchive(a: Archive): PilgrimageSummary {
  const s: PilgrimageSummary = {
    route: a.route, name: a.name, startedAt: a.startedAt, restedAt: a.restedAt,
    lastDate: a.lastDate, km: a.km, archive: `${ARCHIVE_BASE}/${a.route}.json`,
  };
  if (a.nameJa) s.nameJa = a.nameJa;
  if (a.sealJa) s.sealJa = a.sealJa;
  return s;
}
```

- [ ] **Step 6: Wire `scripts/build-feed.ts`**

After `const entries = await loadAllEntries(entriesDir, today);` and **before** writing the feed, add:

```ts
  const archiveDir = path.join(REPO_ROOT, "archive");
  await mkdir(archiveDir, { recursive: true });
  if (state.mode === "resting") {
    const archivePath = path.join(archiveDir, `${route.id}.json`);
    const existing = await readFile(archivePath, "utf8").then((t) => JSON.parse(t) as Archive, () => null);
    const archive = buildArchive({ state, route, entries, existing });
    await writeFile(archivePath, JSON.stringify(archive, null, 2) + "\n");
  }
  const archives = await Promise.all(
    (await readdir(archiveDir)).filter((f) => f.endsWith(".json"))
      .map(async (f) => JSON.parse(await readFile(path.join(archiveDir, f), "utf8")) as Archive),
  );
  const pilgrimages = archives.map(summarizeArchive);
```

and pass `pilgrimages` to `buildFeed`. Imports: `mkdir`, `readdir` from `node:fs/promises`; `buildArchive`, `summarizeArchive` from `../src/archive.ts`; `Archive` type.

Important ordering: `pruneOldEntries` runs earlier in this script and deletes files over 365 days. That is safe because `buildArchive` merges with `existing`; do not move the prune.

- [ ] **Step 7: Purge archives too — `scripts/purge.sh`**

After the `PATHS=(…)` array add:

```bash
for f in archive/*.json; do
  [ -e "$f" ] && PATHS+=("/${REPO}/${f}")
done
```

- [ ] **Step 8: Run tests, type-check, build once for real**

```bash
npm test && npx tsc --noEmit
./duck build-feed
ls archive && node -e 'const f=require("./feed.json");console.log(f.pilgrimages, f.duck.stageNameJa, f.entries[0].stageNameJa)'
```

Expected: `archive/shikoku-88.json` exists; `pilgrimages` has one Shikoku summary with `sealJa: "高野山"`; both `stageNameJa` values are `高野山奥之院`.

Then restore the generated files so this branch does not fight the daily cron over `feed.json`:

```bash
git checkout feed.json
```

(`archive/shikoku-88.json` is not committed here either; the first cron run after merge writes it.)

```bash
rm -rf archive
```

- [ ] **Step 9: Commit**

```bash
git add src/archive.ts src/types.ts src/feed.ts scripts/build-feed.ts scripts/purge.sh test/archive.test.ts test/feed.test.ts
git commit -m "feat: finished pilgrimages are archived and listed in the feed

build-feed already prunes entry files after 365 days, so Shikoku's first
weeks would vanish in April 2027. The archive is rewritten daily while the
duck rests and merges with what it holds, so pruning never shrinks it."
```

---

### Task 9: Playbook and README

**Files:**
- Modify: `CLAUDE.md`, `README.md`

- [ ] **Step 1: Edit `CLAUDE.md`**

1. Step 1 of "Daily schedule flow" becomes:

   ```markdown
   1. **Advance position** — run `./duck advance`. This updates `state.json`. On a resting duck's departure day (the first new moon after one lunar cycle of rest, or up to two days after it) it also chooses the next route from open-pilgrimages, writes `routes/<id>.json`, and sets `mode: "beginning"`. If the catalog cannot be fetched, the duck stays resting; carry on with the day as a resting day.
   ```

2. In step 2, add a bullet before "Walking / beginning / completing":

   ```markdown
   - **Departure day** (`state.mode == "beginning"` AND `state.modeEnteredAt == today`): always write `kind: threshold`. It is the counterpart of the arrival threshold: the first step onto a new route. Voice rules and lint apply.
   ```

3. Step 3a: replace "Find the stage matching `state.stage`" with "Find the stage whose `name` equals `state.stageName` (search `stages`, then `closure.transitStages`; indexes collide, names do not)".

4. Step 7's `git add -A` already includes `routes/` and `archive/`; add one sentence below the code block: "On a departure day the commit also carries the new `routes/<id>.json`; on resting days it carries `archive/<route>.json`."

5. In "What the duck notices", add a final line: "These are Shikoku's. On other routes, notice what that country holds: the current route is in `state.json`."

6. Delete every mention of `routes/queue.json`.

- [ ] **Step 2: Edit `README.md`**

Replace the "## the route" section with:

```markdown
## the routes

The duck walked the Shikoku 88 first (~1,200 km, finished at Kōya-san on
2026-07-29). After each pilgrimage it rests one lunar cycle, then sets out
on the new moon along a route it chooses itself from
[open-pilgrimages](https://github.com/walktalkmeditate/open-pilgrimages):
somewhere it has not walked, open in that season, nearest to where it stands.
New routes added there are found on their own.
```

Change "The duck advances one stage on `state.json`." to "The duck advances one stage on `state.json`, or, after its rest, sets out on a new route."

- [ ] **Step 3: Commit**

```bash
git add CLAUDE.md README.md
git commit -m "docs: the playbook knows the duck walks on"
```

---

### Task 10: Rehearse the departure (no commit of generated state)

**Files:** none committed.

- [ ] **Step 1: Rehearse 2026-12-09 against live open-pilgrimages**

```bash
cp state.json /tmp/state.backup.json
DUCK_TODAY=2026-12-09 npx tsx scripts/advance.ts
cat state.json
ls routes
```

Expected: `duck: sets out on the Kumano Kodo (Nakahechi) from Takijiri-oji` (name as published upstream); `state.json` mode `beginning`; `routes/kumano-kodo-nakahechi.json` exists with a `closure.sealJa` of `那智`.

- [ ] **Step 1b: Render the OG card for the new route**

```bash
./duck build-feed && bash bin/render-og.sh
```

Open `og-image.png` (Read tool). Expected: Takijiri-oji with 滝尻王子 on the seal and the Nakahechi line on the map. If the template breaks (blank map, missing seal), fix only what breaks in `og/template.html` and commit that fix separately; do not redesign. Then `git checkout feed.json og-image.png`.

- [ ] **Step 2: Rehearse a non-departure day**

```bash
cp /tmp/state.backup.json state.json
DUCK_TODAY=2026-12-05 npx tsx scripts/advance.ts
```

Expected: `duck: still at Kōya-san Okunoin (resting)`.

- [ ] **Step 3: Restore**

```bash
cp /tmp/state.backup.json state.json
rm -f routes/kumano-kodo-nakahechi.json
git status --short
```

Expected: clean working tree.

- [ ] **Step 4: Report to the user** with the two outputs above, and note: merging to `main` must happen before 2026-12-11 for a December departure; otherwise the rule waits for 2027-01-07 on its own.
