import type { Archive, Entry, FeedEntry, PilgrimageSummary, Route, State } from "./types.ts";
import { toFeedEntries } from "./feed.ts";

export const CDN_BASE = "https://cdn.jsdelivr.net/gh/walktalkmeditate/rubberduck-walk@main";
export const ARCHIVE_BASE = `${CDN_BASE}/archive`;

const key = (e: FeedEntry) => `${e.date}|${e.kind}|${e.stageName}`;

export function buildArchive({ state, route, entries, existing }: { state: State; route: Route; entries: Entry[]; existing: Archive | null }): Archive {
  const fresh = toFeedEntries(entries.filter((e) => e.route === route.id), route);
  const byKey = new Map<string, FeedEntry>();
  for (const e of existing?.entries ?? []) byKey.set(key(e), e);
  for (const e of fresh) {
    const stored = byKey.get(key(e));
    const keepKm = e.kmSinceLastEntry === undefined && stored?.kmSinceLastEntry !== undefined;
    byKey.set(key(e), keepKm ? { ...e, kmSinceLastEntry: stored!.kmSinceLastEntry } : e);
  }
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
