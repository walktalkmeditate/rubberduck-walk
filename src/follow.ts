import { isRestView } from "./rest.ts";
import type { Entry } from "./types.ts";

export const WALK_URL = "https://pilgrimapp.org/walk";
export const TAG = "tag:pilgrimapp.org,2026:walk";

export interface FollowItem {
  id: string;
  /** ISO date the item is published. */
  date: string;
  title: string;
  link: string;
  paragraphs: string[];
}

function itemFromEntry(e: Entry): FollowItem {
  return {
    id: `${TAG}/${e.date}/${e.kind}`,
    date: e.date,
    title: `${e.glyph} ${e.stageName}`,
    link: WALK_URL,
    paragraphs: e.paragraphs,
  };
}

function byDateDescThenId(a: FollowItem, b: FollowItem): number {
  return b.date.localeCompare(a.date) || a.id.localeCompare(b.id);
}

function isDuckWalkingWord(e: Entry): boolean {
  return e.kind === "offering" || e.kind === "threshold";
}

/** One postcard per finished rest: its views in order, published the day the duck is next seen on another route. */
function postcards(entries: Entry[]): FollowItem[] {
  const ascending = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const rests = new Map<string, Entry[]>();
  for (const e of ascending) {
    if (!isRestView(e)) continue;
    const key = `${e.route}/${e.stageName}`;
    const run = rests.get(key);
    if (run) run.push(e);
    else rests.set(key, [e]);
  }
  const out: FollowItem[] = [];
  for (const restViews of rests.values()) {
    const first = restViews[0];
    const last = restViews[restViews.length - 1];
    const setOut = ascending.find((e) => e.date > last.date && e.route !== last.route);
    if (!setOut) continue;
    out.push({
      id: `${TAG}/rest/${first.route}/${first.date}`,
      date: setOut.date,
      title: `${last.glyph} ${last.stageName}`,
      link: WALK_URL,
      paragraphs: restViews.flatMap((v) => v.paragraphs),
    });
  }
  return out;
}

export function mainFeedItems(entries: Entry[]): FollowItem[] {
  return [...entries.filter(isDuckWalkingWord).map(itemFromEntry), ...postcards(entries)].sort(byDateDescThenId);
}

export function thresholdItems(entries: Entry[]): FollowItem[] {
  return entries
    .filter((e) => e.kind === "threshold")
    .map(itemFromEntry)
    .sort(byDateDescThenId);
}
