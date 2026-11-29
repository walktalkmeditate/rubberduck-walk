import type { Route, RouteStage } from "./types.ts";

// Closure transit stages reuse indexes 1..n, so stage numbers collide with
// the walk's own stages; names do not.
export function stageByName(route: Route, name: string): RouteStage | undefined {
  return route.stages.find((s) => s.name === name)
    ?? route.closure?.transitStages.find((s) => s.name === name);
}
