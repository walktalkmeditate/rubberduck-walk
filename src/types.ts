export type DuckMode = "walking" | "completing" | "resting" | "beginning";

export type EntryKind = "offering" | "threshold" | "letter" | "meditation";

export type Coords = [number, number]; // [longitude, latitude] — GeoJSON convention

export interface State {
  route: string;
  stage: number;
  stageName: string;
  coords: Coords;
  mode: DuckMode;
  modeEnteredAt: string;   // ISO date "YYYY-MM-DD"
  lastAdvancedAt: string;  // ISO date "YYYY-MM-DD"
}

export interface RouteStage {
  index: number;
  name: string;
  coords: Coords;
  /** Japanese localized name (kanji) — sourced from open-pilgrimages. */
  nameJa?: string;
  /** Cumulative distance from route start to this stage, in km. */
  kmFromStart?: number;
}

export interface Route {
  id: string;
  name: string;
  country: string;
  distanceKm: number;
  stages: RouteStage[];
  /** Japanese localized route name, sourced from open-pilgrimages. */
  nameJa?: string;
  pilgrimage?: string;
  pilgrimageName?: string;
  pilgrimageNameJa?: string;
  sections?: string[];
  source?: string;
  /** Optional route-specific closure site used when mode=completing. */
  closure?: Closure;
}

export interface Closure {
  name: string;
  nameJa?: string;
  sealJa?: string;
  coords: Coords;
  transitStages: RouteStage[];
  /** The one thing the duck watches here through its rest, e.g. "the Nachi falls". */
  watch?: string;
  watchJa?: string;
  /** Words about the watched object that the motif tally never reports as worn during the rest. */
  watchWords?: string[];
}

export interface Localized { en: string; ja?: string; [lang: string]: string | undefined }

export interface OpStage {
  index: number;
  name: Localized;
  start: { name: Localized; coordinates: number[] };
  end: { name: Localized; coordinates: number[] };
  distanceKm: number;
}

export interface CatalogSection {
  id: string;
  pilgrimageId: string;
  name: Localized;
  start: Coords;
  openMonths?: number[];
  distanceKm: number;
  country?: string;
  stages: OpStage[] | null;
}

export interface CatalogPilgrimage { id: string; name: Localized; kind: "alternatives" | "legs"; sections: string[] }

export interface Catalog { release: string; pilgrimages: CatalogPilgrimage[]; sections: Record<string, CatalogSection> }

export interface EntryFrontmatter {
  date: string;          // "YYYY-MM-DD"
  route: string;
  stage: number;
  stageName: string;
  coords: Coords;
  kind: EntryKind;
  glyph: string;
  weather?: string;      // human-readable, e.g. "light rain, 14°C"
  author?: string;       // only for kind=letter; defaults to "— the pilgrim"
  /** Cumulative km from route start, captured at write time. */
  kmFromStart?: number;
  /** Verbatim text of the curated line carried this day (walk-with-line and rest-day views). */
  heard?: string;
  /** Stable id of the line in `lines/pool.json`. Present on both walk-with-line and meditation. */
  heardId?: string;
  /** On an arrival threshold whose closure names no `watch`: the object the duck chose to watch. */
  watching?: string;
}

export interface Entry extends EntryFrontmatter {
  body: string;          // raw plain-text body
  paragraphs: string[];  // split on blank-line boundaries; each is plain text
  filePath: string;      // absolute path on disk
  ageDays: number;       // computed at build time
}

export interface FeedDuck {
  stageNameJa?: string;
  route: string;
  routeName: string;
  stage: number;
  stageName: string;
  coords: Coords;
  mode: DuckMode;
  progress: number;      // 0..1
  /** Cumulative km walked along the route (only meaningful in walking/beginning). */
  kmFromStart?: number;
  /** Total route distance, for "X km of Y" framing. */
  totalKm?: number;
  /** Days since entering the current mode (typically: days on current route). */
  daysOnRoute?: number;
  /** While resting: the one thing the duck watches through its rest (src/rest.ts). */
  watch?: string;
  watchJa?: string;
}

export interface FeedEntry {
  stageNameJa?: string;
  date: string;
  route: string;
  stage: number;
  stageName: string;
  coords: Coords;
  kind: EntryKind;
  glyph: string;
  paragraphs: string[];  // plain text — client renders with textContent
  author?: string;
  ageDays: number;
  /** Weather string captured at generation time (e.g. "overcast, 14°C"). */
  weather?: string;
  /** Cumulative km from route start at this entry's stage. */
  kmFromStart?: number;
  /** Km walked between this entry and the next-older entry on the same route. */
  kmSinceLastEntry?: number;
  /** Verbatim text of the curated line carried this day. */
  heard?: string;
  /** Stable id of the line in `lines/pool.json`. */
  heardId?: string;
}

export interface Archive {
  route: string; pilgrimage: string; name: string; nameJa?: string; sealJa?: string;
  startedAt: string; restedAt: string; lastDate: string; km: number;
  path: Coords[]; entries: FeedEntry[];
}

export interface PilgrimageSummary {
  route: string; name: string; nameJa?: string; sealJa?: string;
  startedAt: string; restedAt: string; lastDate: string; km: number; archive: string;
}

export interface Feed {
  generatedAt: string;  // ISO 8601 UTC
  duck: FeedDuck;
  entries: FeedEntry[];
  routePath: Record<string, Coords[]>;  // route id → ordered coords
  pilgrimages?: PilgrimageSummary[];
}
