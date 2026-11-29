#!/usr/bin/env -S tsx
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { advance } from "../src/advance.ts";
import { departureDue } from "../src/depart.ts";
import { setOut } from "../src/set-out.ts";
import type { State, Route } from "../src/types.ts";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");
const dir = (name: string) => path.join(REPO_ROOT, name);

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

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
