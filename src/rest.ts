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
  const curated = route.closure?.watch;
  if (curated) {
    return route.closure?.watchJa ? { name: curated, nameJa: route.closure.watchJa } : { name: curated };
  }
  const chosen = arrivalThreshold(state, entries)?.watching;
  return chosen ? { name: chosen } : null;
}

export interface RestView {
  date: string;
  body: string;
}

export function restViews(state: State, entries: Entry[]): RestView[] {
  return entries
    .filter(
      (e) =>
        e.kind === "meditation" &&
        Boolean(e.heard) &&
        e.route === state.route &&
        e.date > state.modeEnteredAt,
    )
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
