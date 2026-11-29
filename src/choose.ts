import { createHash } from "node:crypto";
import type { Catalog, CatalogSection, Coords } from "./types.ts";

export interface History { completedPilgrimages: Set<string>; walkedSections: Set<string> }
export interface Choice { pilgrimageId: string; sectionIds: string[] }

interface Unit extends Choice { start: Coords; open: boolean }

const EARTH_KM = 6371;
const RAD = Math.PI / 180;

export function greatCircleKm([lon1, lat1]: Coords, [lon2, lat2]: Coords): number {
  const dLat = (lat2 - lat1) * RAD;
  const dLon = (lon2 - lon1) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

function walkable(s: CatalogSection | undefined): s is CatalogSection {
  return !!s && Array.isArray(s.stages) && s.stages.length > 0;
}

function openIn(s: CatalogSection, month: number): boolean {
  return !s.openMonths || s.openMonths.length === 0 || s.openMonths.includes(month);
}

function tieKey(today: string, id: string): string {
  return createHash("sha1").update(`${today}:${id}`).digest("hex");
}

function units(catalog: Catalog, month: number): Unit[] {
  return catalog.pilgrimages.flatMap((p): Unit[] => {
    const secs = p.sections.map((id) => catalog.sections[id]);
    if (p.kind === "legs") {
      if (secs.length === 0 || !secs.every(walkable)) return [];
      const legs = secs as CatalogSection[];
      return [{ pilgrimageId: p.id, sectionIds: legs.map((s) => s.id), start: legs[0].start, open: legs.every((s) => openIn(s, month)) }];
    }
    return secs.filter(walkable).map((s) => ({ pilgrimageId: p.id, sectionIds: [s.id], start: s.start, open: openIn(s, month) }));
  });
}

export function chooseNextRoute(catalog: Catalog, history: History, here: Coords, today: string): Choice | null {
  const all = units(catalog, Number(today.slice(5, 7)));
  const tiers = [
    all.filter((u) => !history.completedPilgrimages.has(u.pilgrimageId)),
    all.filter((u) => u.sectionIds.some((id) => !history.walkedSections.has(id))),
    all,
  ];
  const tier = tiers.find((t) => t.length > 0);
  if (!tier) return null;
  const open = tier.filter((u) => u.open);
  if (open.length === 0) return null;
  open.sort((a, b) =>
    greatCircleKm(here, a.start) - greatCircleKm(here, b.start)
    || tieKey(today, a.sectionIds[0]).localeCompare(tieKey(today, b.sectionIds[0])));
  const { pilgrimageId, sectionIds } = open[0];
  return { pilgrimageId, sectionIds };
}
