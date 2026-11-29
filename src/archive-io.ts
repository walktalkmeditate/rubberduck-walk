import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildArchive } from "./archive.ts";
import type { Archive, Entry, Route, State } from "./types.ts";

export async function writeRestArchive(repoRoot: string, state: State, route: Route, entries: Entry[]): Promise<void> {
  const archiveDir = path.join(repoRoot, "archive");
  const archivePath = path.join(archiveDir, `${route.id}.json`);
  await mkdir(archiveDir, { recursive: true });
  let existing: Archive | null = null;
  try {
    existing = JSON.parse(await readFile(archivePath, "utf8")) as Archive;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
  }
  const archive = buildArchive({ state, route, entries, existing });
  await writeFile(archivePath, JSON.stringify(archive, null, 2) + "\n");
}
