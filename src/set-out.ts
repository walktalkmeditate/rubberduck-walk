import { readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { depart } from "./departure.ts";
import { httpFetchJson } from "./catalog.ts";
import { loadAllEntries } from "./entries.ts";
import { writeRestArchive } from "./archive-io.ts";
import { listArchiveIds, readAllRoutes, readClosure } from "./routes-io.ts";
import type { Route, State } from "./types.ts";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");
const dir = (name: string) => path.join(REPO_ROOT, name);

export async function setOut(state: State, today: string, forced?: string): Promise<boolean> {
  const result = await depart({
    state, today, forced, fetchJson: httpFetchJson,
    routes: await readAllRoutes(dir("routes")),
    archivedRouteIds: await listArchiveIds(dir("archive")),
    closureFor: (id) => readClosure(dir("closures"), id),
  });
  if (result.kind === "stayed") {
    console.log(`duck: stays at ${state.stageName} — ${result.reason}`);
    return false;
  }
  if (state.mode === "resting") {
    try {
      const current: Route = JSON.parse(await readFile(path.join(dir("routes"), `${state.route}.json`), "utf8"));
      await writeRestArchive(REPO_ROOT, state, current, await loadAllEntries(dir("entries"), today));
    } catch (err) {
      console.log(`duck: stays at ${state.stageName} — could not archive ${state.route} first: ${(err as Error).message}`);
      return false;
    }
  }
  const routePath = path.join(dir("routes"), `${result.route.id}.json`);
  await writeFile(routePath, JSON.stringify(result.route, null, 2) + "\n");
  try {
    await writeFile(dir("state.json"), JSON.stringify(result.state, null, 2) + "\n");
  } catch (err) {
    await unlink(routePath);
    throw err;
  }
  console.log(`duck: sets out on the ${result.route.name} from ${result.state.stageName}`);
  return true;
}
