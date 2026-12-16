import { test } from "node:test";
import assert from "node:assert/strict";
import { buildFeed, toFeedEntries } from "../src/feed.ts";
import type { State, Route, Entry } from "../src/types.ts";

const shikoku: Route = {
  id: "shikoku-88",
  name: "Shikoku Henro",
  country: "JP",
  distanceKm: 1200,
  stages: [
    { index: 1, name: "Ryōzenji", coords: [134.537, 34.128] },
    { index: 2, name: "Gokurakuji", coords: [134.556, 34.130] },
  ],
};

const state: State = {
  route: "shikoku-88",
  stage: 2,
  stageName: "Gokurakuji",
  coords: [134.556, 34.130],
  mode: "walking",
  modeEnteredAt: "2026-04-20",
  lastAdvancedAt: "2026-04-23",
};

const recentEntry: Entry = {
  date: "2026-04-23",
  route: "shikoku-88",
  stage: 2,
  stageName: "Gokurakuji",
  coords: [134.556, 34.130],
  kind: "offering",
  glyph: "🪨",
  body: "A stone.",
  paragraphs: ["A stone."],
  filePath: "/fake/a.md",
  ageDays: 0,
};

const oldEntry: Entry = {
  ...recentEntry,
  date: "2025-04-22",
  filePath: "/fake/b.md",
  ageDays: 366,
};

test("buildFeed includes recent entries", () => {
  const feed = buildFeed({ state, route: shikoku, entries: [recentEntry], today: "2026-04-23" });
  assert.equal(feed.entries.length, 1);
  assert.equal(feed.entries[0].date, "2026-04-23");
  assert.deepEqual(feed.entries[0].paragraphs, ["A stone."]);
  assert.equal(feed.duck.stage, 2);
  assert.equal(feed.duck.routeName, "Shikoku Henro");
  assert.equal(feed.duck.progress, 1); // 2 / 2 stages
});

test("buildFeed excludes entries older than 365 days", () => {
  const feed = buildFeed({
    state,
    route: shikoku,
    entries: [recentEntry, oldEntry],
    today: "2026-04-23",
  });
  assert.equal(feed.entries.length, 1);
  assert.equal(feed.entries[0].date, "2026-04-23");
});

test("buildFeed sorts entries newest first", () => {
  const older = { ...recentEntry, date: "2026-03-15", filePath: "/fake/c.md", ageDays: 39 };
  const feed = buildFeed({
    state,
    route: shikoku,
    entries: [older, recentEntry],
    today: "2026-04-23",
  });
  assert.equal(feed.entries[0].date, "2026-04-23");
  assert.equal(feed.entries[1].date, "2026-03-15");
});

test("buildFeed includes routePath with stage coords", () => {
  const feed = buildFeed({ state, route: shikoku, entries: [], today: "2026-04-23" });
  assert.deepEqual(feed.routePath["shikoku-88"], [
    [134.537, 34.128],
    [134.556, 34.130],
  ]);
});

test("buildFeed copies author from letter entries", () => {
  const letter: Entry = {
    ...recentEntry,
    kind: "letter",
    author: "— the pilgrim",
    filePath: "/fake/l.md",
  };
  const feed = buildFeed({ state, route: shikoku, entries: [letter], today: "2026-04-23" });
  assert.equal(feed.entries[0].author, "— the pilgrim");
});

test("buildFeed progress is 1 when mode is completing (transit stage index)", () => {
  // duck is on closure transit, stage=1 of 4 transit stages — but has already
  // walked the full 2-stage route, so progress should read 1 not 1/2.
  const completing: State = {
    ...state,
    stage: 1,
    stageName: "Wakayama",
    coords: [135.17, 34.23],
    mode: "completing",
  };
  const feed = buildFeed({
    state: completing,
    route: shikoku,
    entries: [],
    today: "2026-04-23",
  });
  assert.equal(feed.duck.progress, 1);
  assert.equal(feed.duck.mode, "completing");
});

test("buildFeed progress is 1 when mode is resting", () => {
  const resting: State = {
    ...state,
    stage: 4,
    stageName: "Kōya-san",
    coords: [135.589, 34.216],
    mode: "resting",
  };
  const feed = buildFeed({
    state: resting,
    route: shikoku,
    entries: [],
    today: "2026-04-23",
  });
  assert.equal(feed.duck.progress, 1);
});

test("buildFeed progress reflects stage/total when mode is beginning", () => {
  const beginning: State = {
    ...state,
    stage: 1,
    stageName: "Ryōzenji",
    coords: [134.537, 34.128],
    mode: "beginning",
  };
  const feed = buildFeed({
    state: beginning,
    route: shikoku,
    entries: [],
    today: "2026-04-23",
  });
  assert.equal(feed.duck.progress, 0.5); // 1 / 2 stages
});

test("buildFeed passes heard + heardId from Entry to FeedEntry", () => {
  // #given an offering entry with heard fields
  const entryWithHeard: Entry = {
    ...recentEntry,
    heard: "the path forward seems to go back",
    heardId: "4ef73ea0",
  };

  // #when feed built
  const feed = buildFeed({
    state,
    route: shikoku,
    entries: [entryWithHeard],
    today: "2026-04-23",
  });

  // #then the FeedEntry surfaces heard fields verbatim
  assert.equal(feed.entries[0].heard, "the path forward seems to go back");
  assert.equal(feed.entries[0].heardId, "4ef73ea0");
});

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

const withClosure: Route = {
  ...shikoku,
  stages: [
    { index: 1, name: "Ryōzenji", coords: [134.537, 34.128], kmFromStart: 0 },
    { index: 2, name: "Gokurakuji", coords: [134.556, 34.130], kmFromStart: 1.4 },
  ],
  closure: {
    name: "Kōya-san",
    coords: [135.589, 34.2167],
    transitStages: [{ index: 2, name: "Kōya-san Okunoin", coords: [135.589, 34.2167] }],
  },
};

const restingAtOkunoin: Entry = {
  ...recentEntry,
  date: "2026-07-30",
  stage: 2,
  stageName: "Kōya-san Okunoin",
  coords: [135.589, 34.2167],
  kmFromStart: 9,
  filePath: "/fake/okunoin.md",
};

const walkedToGokurakuji: Entry = { ...recentEntry, date: "2026-04-23", kmFromStart: 1.4 };
const walkedToRyozenji: Entry = {
  ...recentEntry,
  date: "2026-04-22",
  stage: 1,
  stageName: "Ryōzenji",
  coords: [134.537, 34.128],
  kmFromStart: 0,
  filePath: "/fake/ryozenji.md",
};

test("toFeedEntries ignores a transit-stage entry's stale frontmatter km", () => {
  const [okunoin] = toFeedEntries([restingAtOkunoin, walkedToGokurakuji, walkedToRyozenji], withClosure);
  assert.equal(okunoin.kmFromStart, undefined);
});

test("toFeedEntries gives a transit-stage entry no km since the last entry", () => {
  const [okunoin] = toFeedEntries([restingAtOkunoin, walkedToGokurakuji, walkedToRyozenji], withClosure);
  assert.equal(okunoin.kmSinceLastEntry, undefined);
});

test("toFeedEntries leaves the walk entry after a transit entry unaffected", () => {
  const [, gokurakuji] = toFeedEntries([restingAtOkunoin, walkedToGokurakuji, walkedToRyozenji], withClosure);
  assert.deepEqual([gokurakuji.kmFromStart, gokurakuji.kmSinceLastEntry], [1.4, 1.4]);
});

test("toFeedEntries keeps a walk-stage entry's own frontmatter km", () => {
  const [gokurakuji] = toFeedEntries([{ ...walkedToGokurakuji, kmFromStart: 1.5 }], withClosure);
  assert.equal(gokurakuji.kmFromStart, 1.5);
});

const nachi: Route = {
  id: "kumano-kodo-nakahechi",
  name: "Nakahechi (Central Route)",
  country: "JP",
  distanceKm: 36,
  stages: [{ index: 1, name: "Takijiri-oji", coords: [135.504, 33.776] }],
  closure: {
    name: "Kumano Nachi Taisha",
    coords: [135.89017, 33.66858],
    transitStages: [],
    watch: "the Nachi falls",
    watchJa: "那智の滝",
  },
};

const resting: State = {
  route: "kumano-kodo-nakahechi",
  stage: 2,
  stageName: "Kumano Nachi Taisha",
  coords: [135.89017, 33.66858],
  mode: "resting",
  modeEnteredAt: "2026-12-16",
  lastAdvancedAt: "2026-12-16",
};

test("buildFeed names what a resting duck watches", () => {
  const feed = buildFeed({ state: resting, route: nachi, entries: [], today: "2026-12-17" });
  assert.equal(feed.duck.watch, "the Nachi falls");
  assert.equal(feed.duck.watchJa, "那智の滝");
});

test("buildFeed names the object a resting duck chose when its closure names none", () => {
  const route = { ...nachi, closure: { ...nachi.closure!, watch: undefined, watchJa: undefined } };
  const arrival: Entry = { ...recentEntry, route: "kumano-kodo-nakahechi", date: "2026-12-16", kind: "threshold", watching: "the red pagoda" };
  const feed = buildFeed({ state: resting, route, entries: [arrival], today: "2026-12-17" });
  assert.equal(feed.duck.watch, "the red pagoda");
  assert.equal(feed.duck.watchJa, undefined);
});

test("buildFeed names nothing to watch while the duck walks", () => {
  const feed = buildFeed({ state, route: shikoku, entries: [recentEntry], today: "2026-04-23" });
  assert.equal(feed.duck.watch, undefined);
  assert.equal("watchJa" in feed.duck, false);
});
