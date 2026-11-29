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
