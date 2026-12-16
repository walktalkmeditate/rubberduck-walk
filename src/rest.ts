import type { Entry, Route, State } from "./types.ts";

export interface RestObject {
  name: string;
  nameJa?: string;
}

function arrivalThreshold(state: State, entries: Entry[]): Entry | undefined {
  return entries.find(
    (e) => e.kind === "threshold" && e.route === state.route && e.date === state.modeEnteredAt,
  );
}

export function restObject(route: Route, state: State, entries: Entry[]): RestObject | null {
  const { watch, watchJa } = route.closure ?? {};
  if (watch) {
    return watchJa ? { name: watch, nameJa: watchJa } : { name: watch };
  }
  const chosen = arrivalThreshold(state, entries)?.watching;
  return chosen ? { name: chosen } : null;
}

export interface RestView {
  date: string;
  body: string;
}

/** A rest view is a meditation in the duck's own voice: it carries the day's line in `heard`. */
export function isRestView(entry: Entry): boolean {
  return entry.kind === "meditation" && Boolean(entry.heard);
}

export function restViews(state: State, entries: Entry[]): RestView[] {
  return entries
    .filter((e) => isRestView(e) && e.route === state.route && e.date > state.modeEnteredAt)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((e) => ({ date: e.date, body: e.paragraphs.join(" ") }));
}

function normalizeView(body: string): string {
  return body
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isRepeatView(body: string, earlier: RestView[]): boolean {
  const target = normalizeView(body);
  return earlier.some((v) => normalizeView(v.body) === target);
}
