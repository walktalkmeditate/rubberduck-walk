#!/usr/bin/env -S tsx
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { advance } from "../src/advance.ts";
import { departureDue } from "../src/depart.ts";
import { depart } from "../src/departure.ts";
import { httpFetchJson } from "../src/catalog.ts";
import { listArchiveIds, readAllRoutes, readClosure } from "../src/routes-io.ts";
import type { State, Route } from "../src/types.ts";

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
  await writeFile(path.join(dir("routes"), `${result.route.id}.json`), JSON.stringify(result.route, null, 2) + "\n");
  await writeFile(dir("state.json"), JSON.stringify(result.state, null, 2) + "\n");
  console.log(`duck: sets out on the ${result.route.name} from ${result.state.stageName}`);
  return true;
}

async function main() {
  const today = process.env.DUCK_TODAY ?? new Date().toISOString().slice(0, 10);
  const state: State = JSON.parse(await readFile(dir("state.json"), "utf8"));

  if (departureDue(state, today)) {
    await setOut(state, today);
    return;
  }

  const route: Route = JSON.parse(await readFile(path.join(dir("routes"), `${state.route}.json`), "utf8"));
  const next = advance(state, route, today);
  await writeFile(dir("state.json"), JSON.stringify(next, null, 2) + "\n");
  if (next.stage !== state.stage || next.mode !== state.mode) {
    console.log(`duck: ${state.stageName} (${state.mode}) → ${next.stageName} (${next.mode})`);
  } else {
    console.log(`duck: still at ${next.stageName} (${next.mode})`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
