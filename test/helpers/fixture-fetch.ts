import { readFile } from "node:fs/promises";
import path from "node:path";
import type { FetchJson } from "../../src/catalog.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "fixtures", "op");

export const fixtureFetch: FetchJson = async (url) => {
  if (url.endsWith("/releases/latest")) return { tag_name: "v1.13.0" };
  const rel = url.replace(/^.*\/open-pilgrimages\/[^/]+\//, "");
  try {
    return JSON.parse(await readFile(path.join(ROOT, rel), "utf8"));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
};
