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
