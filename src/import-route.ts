import type { Catalog, Closure, Coords, OpStage, Route, RouteStage } from "./types.ts";
import type { Choice } from "./choose.ts";

function point(index: number, place: OpStage["start"], km: number): RouteStage {
  const name = place.name?.en;
  if (!name) throw new Error("stage point without an English name");
  const [lon, lat] = place.coordinates ?? [];
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) {
    throw new Error(`stage point ${name} has no finite coordinates`);
  }
  const stage: RouteStage = { index, name, coords: [lon, lat] as Coords, kmFromStart: km };
  if (place.name.ja) stage.nameJa = place.name.ja;
  return stage;
}

export function importRoute(catalog: Catalog, choice: Choice, opts: { id: string; closure?: Closure }): Route {
  const pilgrimage = catalog.pilgrimages.find((p) => p.id === choice.pilgrimageId);
  if (!pilgrimage) throw new Error(`Unknown pilgrimage ${choice.pilgrimageId}`);
  const sections = choice.sectionIds.map((id) => {
    const s = catalog.sections[id];
    if (!s?.stages?.length) throw new Error(`Section ${id} has no stages to walk`);
    return s;
  });

  const stages: RouteStage[] = [];
  let km = 0;
  for (const s of sections) {
    const ordered = [...(s.stages ?? [])].sort((a, b) => a.index - b.index);
    if (stages.length === 0) stages.push(point(1, ordered[0].start, 0));
    for (const st of ordered) {
      km = Math.round((km + st.distanceKm) * 10) / 10;
      stages.push(point(stages.length + 1, st.end, km));
    }
  }

  const single = sections.length === 1 ? sections[0] : undefined;
  const route: Route = {
    id: opts.id,
    name: single ? single.name.en : pilgrimage.name.en,
    country: sections[0].country ?? "",
    distanceKm: Math.round(sections.reduce((n, s) => n + s.distanceKm, 0) * 10) / 10,
    pilgrimage: pilgrimage.id,
    pilgrimageName: pilgrimage.name.en,
    sections: choice.sectionIds,
    source: `open-pilgrimages ${catalog.release}`,
    stages,
  };
  const nameJa = single ? single.name.ja : pilgrimage.name.ja;
  if (nameJa) route.nameJa = nameJa;
  if (pilgrimage.name.ja) route.pilgrimageNameJa = pilgrimage.name.ja;
  if (opts.closure) route.closure = opts.closure;
  return route;
}

export function routeIdFor(choice: Choice, existingIds: Set<string>, today: string): string {
  const base = choice.sectionIds.length > 1 ? choice.pilgrimageId : choice.sectionIds[0];
  if (!existingIds.has(base)) return base;
  const dated = `${base}-${today.slice(0, 4)}`;
  if (!existingIds.has(dated)) return dated;
  let n = 2;
  while (existingIds.has(`${dated}-${n}`)) n++;
  return `${dated}-${n}`;
}
