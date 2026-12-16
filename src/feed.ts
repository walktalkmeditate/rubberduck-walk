import type { Feed, FeedEntry, PilgrimageSummary, Route, State, Entry } from "./types.ts";
import { stageByName } from "./route-lookup.ts";
import { restObject } from "./rest.ts";

const MAX_AGE_DAYS = 365;

interface BuildFeedOpts {
  state: State;
  route: Route;
  entries: Entry[];
  today: string;
  pilgrimages?: PilgrimageSummary[];
}

function daysBetween(earlierIso: string, laterIso: string): number {
  const msPerDay = 24 * 60 * 60 * 1000;
  const a = Date.parse(earlierIso + "T00:00:00Z");
  const b = Date.parse(laterIso + "T00:00:00Z");
  return Math.max(0, Math.round((b - a) / msPerDay));
}

function stageKm(route: Route, stageIndex: number): number | undefined {
  return route.stages.find((s) => s.index === stageIndex)?.kmFromStart;
}

export function toFeedEntries(entries: Entry[], route: Route): FeedEntry[] {
  const fresh = [...entries].sort((a, b) => (a.date < b.date ? 1 : -1));

  // Pre-compute kmFromStart for every fresh entry on the current route, so we
  // can derive kmSinceLastEntry by diffing adjacent newer→older km values.
  // Prefer the entry's own frontmatter km (captured at write time) when
  // present, falling back to a lookup from the current route. Closure transit
  // entries were written while stage indexes collided with walk stages, so
  // their frontmatter km is a walk stage's km; trust the transit stage instead.
  const entryKmFor = (e: Entry): number | undefined => {
    const stage = e.route === route.id ? stageByName(route, e.stageName) : undefined;
    const isTransit = stage !== undefined && !route.stages.includes(stage);
    if (isTransit) return stage.kmFromStart;
    if (typeof e.kmFromStart === "number") return e.kmFromStart;
    return stage?.kmFromStart;
  };
  return fresh.map((e, i) => {
    const entryKm = entryKmFor(e);
    let kmSince: number | undefined;
    if (entryKm !== undefined) {
      // Next-older entry on the same route
      for (let j = i + 1; j < fresh.length; j++) {
        if (fresh[j].route !== e.route) continue;
        const prevKm = entryKmFor(fresh[j]);
        if (prevKm !== undefined) {
          kmSince = Math.max(0, entryKm - prevKm);
        }
        break;
      }
    }

    const fe: FeedEntry = {
      date: e.date,
      route: e.route,
      stage: e.stage,
      stageName: e.stageName,
      coords: e.coords,
      kind: e.kind,
      glyph: e.glyph,
      paragraphs: e.paragraphs,
      author: e.author,
      ageDays: e.ageDays,
    };
    if (e.weather) fe.weather = e.weather;
    if (entryKm !== undefined) fe.kmFromStart = entryKm;
    if (kmSince !== undefined) fe.kmSinceLastEntry = kmSince;
    if (e.heard) fe.heard = e.heard;
    if (e.heardId) fe.heardId = e.heardId;
    if (e.route === route.id) {
      const ja = stageByName(route, e.stageName)?.nameJa;
      if (ja) fe.stageNameJa = ja;
    }
    return fe;
  });
}

export function buildFeed({ state, route, entries, today, pilgrimages }: BuildFeedOpts): Feed {
  const feedEntries = toFeedEntries(entries.filter((e) => e.ageDays <= MAX_AGE_DAYS), route);

  const totalStages = route.stages.length;
  const onRoute = state.mode === "walking" || state.mode === "beginning";
  const progress = onRoute
    ? totalStages === 0
      ? 0
      : Math.min(1, state.stage / totalStages)
    : 1; // completing/resting — duck has walked the full route

  const duckKm = onRoute ? stageKm(route, state.stage) : route.distanceKm;
  const daysOnRoute = state.modeEnteredAt
    ? daysBetween(state.modeEnteredAt, today)
    : undefined;

  const stageNameJa = stageByName(route, state.stageName)?.nameJa;
  const watched = state.mode === "resting" ? restObject(route, state, entries) : null;
  const feed: Feed = {
    generatedAt: new Date().toISOString(),
    duck: {
      route: state.route,
      routeName: route.name,
      stage: state.stage,
      stageName: state.stageName,
      coords: state.coords,
      mode: state.mode,
      progress,
      ...(duckKm !== undefined ? { kmFromStart: duckKm } : {}),
      ...(route.distanceKm !== undefined ? { totalKm: route.distanceKm } : {}),
      ...(daysOnRoute !== undefined ? { daysOnRoute } : {}),
      ...(stageNameJa ? { stageNameJa } : {}),
      ...(watched ? { watch: watched.name } : {}),
      ...(watched?.nameJa ? { watchJa: watched.nameJa } : {}),
    },
    entries: feedEntries,
    routePath: {
      [route.id]: route.stages.map((s) => s.coords),
    },
  };
  if (pilgrimages && pilgrimages.length > 0) {
    feed.pilgrimages = [...pilgrimages].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  }
  return feed;
}
