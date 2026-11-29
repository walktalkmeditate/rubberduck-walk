import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { Closure, Route } from "./types.ts";

async function jsonFiles(dir: string): Promise<string[]> {
  try {
    return (await readdir(dir)).filter((f) => f.endsWith(".json"));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
}

export async function readAllRoutes(dir: string): Promise<Route[]> {
  const files = await jsonFiles(dir);
  return Promise.all(files.map(async (f) => JSON.parse(await readFile(path.join(dir, f), "utf8")) as Route));
}

export async function listArchiveIds(dir: string): Promise<string[]> {
  return (await jsonFiles(dir)).map((f) => f.replace(/\.json$/, ""));
}

export async function readClosure(dir: string, pilgrimageId: string): Promise<Closure | undefined> {
  try {
    return JSON.parse(await readFile(path.join(dir, `${pilgrimageId}.json`), "utf8")) as Closure;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw err;
  }
}
