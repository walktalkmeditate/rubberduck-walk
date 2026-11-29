import type { Catalog, Closure, Route, State } from "./types.ts";
import { latestRelease, loadCatalog, type FetchJson } from "./catalog.ts";
import { chooseNextRoute, type Choice } from "./choose.ts";
import { historyFrom } from "./history.ts";
import { importRoute, routeIdFor } from "./import-route.ts";
import { beginRoute } from "./advance.ts";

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
  if (legs) {
    const bare = legs.sections.find((s) => !catalog.sections[s]?.stages?.length);
    if (bare) return `${id} leg ${bare} has no stages yet`;
    return { pilgrimageId: legs.id, sectionIds: legs.sections };
  }
  const alternatives = catalog.pilgrimages.find((p) => p.id === id);
  if (alternatives) return `${id} is a pilgrimage with alternatives; pick one of: ${alternatives.sections.join(", ")}`;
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
  try {
    const route = importRoute(catalog, choice, { id, closure: await closureFor(choice.pilgrimageId) });
    return { kind: "departed", state: beginRoute(state, route, today), route };
  } catch (err) {
    return { kind: "stayed", reason: `could not import ${choice.sectionIds.join(",")}: ${(err as Error).message}` };
  }
}
