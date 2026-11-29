import type { Catalog, CatalogPilgrimage, CatalogSection, Coords, Localized, OpStage } from "./types.ts";

export type FetchJson = (url: string) => Promise<unknown | null>;

export const OP_RAW = "https://raw.githubusercontent.com/walktalkmeditate/open-pilgrimages";
export const OP_LATEST_RELEASE = "https://api.github.com/repos/walktalkmeditate/open-pilgrimages/releases/latest";

export const httpFetchJson: FetchJson = async (url) => {
  const res = await fetch(url, { headers: { "user-agent": "rubberduck-walk" }, signal: AbortSignal.timeout(20_000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET ${url} → ${res.status}`);
  return res.json();
};

export async function latestRelease(fetchJson: FetchJson): Promise<string> {
  const body = (await fetchJson(OP_LATEST_RELEASE)) as { tag_name?: string } | null;
  if (!body?.tag_name) throw new Error("open-pilgrimages has no latest release");
  return body.tag_name;
}

interface OpMetadata {
  id: string;
  name: Localized;
  overview: { distanceKm: number; startPoint: { coordinates: number[] }; countries?: string[] };
  logistics?: { seasonalAvailability?: { openMonths?: number[] } };
}

export async function loadCatalog(fetchJson: FetchJson, release: string): Promise<Catalog> {
  const base = `${OP_RAW}/${release}`;
  const index = (await fetchJson(`${base}/index.json`)) as { pilgrimages: CatalogPilgrimage[] } | null;
  if (!index) throw new Error(`open-pilgrimages ${release} has no index.json`);
  const pilgrimages = index.pilgrimages.map(({ id, name, kind, sections }) => ({ id, name, kind, sections }));
  const sections: Record<string, CatalogSection> = {};
  for (const p of pilgrimages) {
    for (const id of p.sections) {
      const meta = (await fetchJson(`${base}/routes/${id}/metadata.json`)) as OpMetadata | null;
      if (!meta) continue;
      const stagesDoc = (await fetchJson(`${base}/routes/${id}/stages.json`)) as { stages: OpStage[] } | null;
      const [lon, lat] = meta.overview.startPoint.coordinates;
      sections[id] = {
        id,
        pilgrimageId: p.id,
        name: meta.name,
        start: [lon, lat] as Coords,
        openMonths: meta.logistics?.seasonalAvailability?.openMonths,
        distanceKm: meta.overview.distanceKm,
        country: meta.overview.countries?.[0],
        stages: stagesDoc?.stages ?? null,
      };
    }
  }
  return { release, pilgrimages, sections };
}
