#!/usr/bin/env -S tsx
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline/promises";
import path from "node:path";
import yaml from "js-yaml";
import type { State, Route, EntryKind } from "./src/types.ts";
import { setOut } from "./src/set-out.ts";
import { stageByName } from "./src/route-lookup.ts";
import { loadAllEntries } from "./src/entries.ts";
import { isRepeatView, restObject, restViews } from "./src/rest.ts";
import { motifTally, tallyWords } from "./src/motifs.ts";
import { fetchWeather } from "./src/weather.ts";
import {
  pickDayKind,
  pickLine,
  readPool,
  readUsed,
  recordUsage,
  meditationGlyph,
  RECENCY_WINDOW,
} from "./src/lines.ts";

const REPO_ROOT = path.resolve(import.meta.dirname);

async function run(cmd: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: "inherit", cwd: REPO_ROOT });
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}`))));
  });
}

async function readState(): Promise<State> {
  return JSON.parse(await readFile(path.join(REPO_ROOT, "state.json"), "utf8"));
}

async function readRoute(id: string): Promise<Route> {
  return JSON.parse(await readFile(path.join(REPO_ROOT, "routes", `${id}.json`), "utf8"));
}

async function writeEntry(opts: {
  kind: EntryKind;
  glyph: string;
  body: string;
  author?: string;
  heard?: string;
  heardId?: string;
}): Promise<string> {
  const state = await readState();
  const today = new Date().toISOString().slice(0, 10);
  const slug =
    opts.kind === "meditation"
      ? "meditation"
      : state.stageName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const fileName = `${today}-${slug}.md`;
  const filePath = path.join(REPO_ROOT, "entries", fileName);

  let kmFromStart: number | undefined;
  try {
    const route = await readRoute(state.route);
    const s = stageByName(route, state.stageName);
    if (s && typeof s.kmFromStart === "number") kmFromStart = s.kmFromStart;
  } catch {
    // ignore
  }

  const weather = await fetchWeather(state.coords).catch(() => null);

  const frontmatter: Record<string, unknown> = {
    date: today,
    route: state.route,
    stage: state.stage,
    stageName: state.stageName,
    coords: state.coords,
    kind: opts.kind,
    glyph: opts.glyph,
  };
  if (weather) frontmatter.weather = weather;
  if (kmFromStart !== undefined) frontmatter.kmFromStart = kmFromStart;
  if (opts.author) frontmatter.author = opts.author;
  if (opts.heard) frontmatter.heard = opts.heard;
  if (opts.heardId) frontmatter.heardId = opts.heardId;

  const fmYaml = yaml.dump(frontmatter, { flowLevel: 1 }).trim();
  const content = `---\n${fmYaml}\n---\n\n${opts.body}\n`;
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, content);
  return filePath;
}

async function cmdStatus() {
  const state = await readState();
  console.log(`Route:       ${state.route}`);
  console.log(`Stage:       ${state.stage} — ${state.stageName}`);
  console.log(`Coords:      ${state.coords.join(", ")}`);
  console.log(`Mode:        ${state.mode} (since ${state.modeEnteredAt})`);
  console.log(`Last moved:  ${state.lastAdvancedAt}`);
}

async function cmdAdvance() {
  await run("npx", ["tsx", "scripts/advance.ts"]);
}

async function cmdBuildFeed() {
  await run("npx", ["tsx", "scripts/build-feed.ts"]);
}

async function cmdRefreshLines() {
  await run("npx", ["tsx", "scripts/refresh-lines.ts"]);
}

async function cmdLinesStatus() {
  const poolPath = path.join(REPO_ROOT, "lines", "pool.json");
  const usedPath = path.join(REPO_ROOT, "lines", "used.json");
  const pool = await readPool(poolPath);
  const used = await readUsed(usedPath);
  const recentIds = new Set(used.slice(-RECENCY_WINDOW).map((u) => u.id));
  const usedRecent = pool.filter((p) => recentIds.has(p.id)).length;
  const lastDate = used.length > 0 ? used[used.length - 1].date : "(never)";
  console.log(`pool:           ${pool.length}`);
  console.log(`used (lifetime): ${used.length}`);
  console.log(`used (recency-${RECENCY_WINDOW}): ${usedRecent}`);
  console.log(`last used:      ${lastDate}`);
}

async function cmdPickKind() {
  const state = await readState();
  const today = new Date().toISOString().slice(0, 10);
  const result = pickDayKind(state, today);
  console.log(JSON.stringify(result));
}

async function cmdPickLine() {
  const today = new Date().toISOString().slice(0, 10);
  const poolPath = path.join(REPO_ROOT, "lines", "pool.json");
  const usedPath = path.join(REPO_ROOT, "lines", "used.json");
  const pool = await readPool(poolPath);
  const used = await readUsed(usedPath);
  const line = pickLine(today, pool, used);
  console.log(JSON.stringify(line));
}

async function cmdGlyph() {
  const today = new Date().toISOString().slice(0, 10);
  console.log(meditationGlyph(today));
}

async function cmdMeditate(heardId: string | undefined, text: string) {
  if (!heardId || !text.trim()) {
    console.error("usage: ./duck meditate <heardId> <line text...>");
    process.exit(1);
  }
  const today = new Date().toISOString().slice(0, 10);
  const filePath = await writeEntry({
    kind: "meditation",
    glyph: meditationGlyph(today),
    body: text,
    heardId,
  });
  console.log(filePath);
}

async function cmdRestContext() {
  const state = await readState();
  const today = new Date().toISOString().slice(0, 10);
  const route = await readRoute(state.route);
  const entries = await loadAllEntries(path.join(REPO_ROOT, "entries"), today);
  const context = {
    object: restObject(route, state, entries),
    restingSince: state.modeEnteredAt,
    views: restViews(state, entries),
  };
  console.log(JSON.stringify(context, null, 2));
}

async function cmdTally() {
  const state = await readState();
  const today = new Date().toISOString().slice(0, 10);
  const route = await readRoute(state.route);
  const entries = await loadAllEntries(path.join(REPO_ROOT, "entries"), today);
  const exempt: string[] = [];
  if (state.mode === "resting") {
    exempt.push(...(route.closure?.watchWords ?? []));
    const object = restObject(route, state, entries);
    if (object) exempt.push(...tallyWords(object.name));
  }
  const t = motifTally(entries, exempt);
  const lines = [
    `Worn lately — the duck's last ${t.window} entries in its own voice. Rest these; find another concrete thing.`,
    "A worn word may still be used when it is the truest one.",
    "",
    "Words (entries using it: last " + t.window + " / all time):",
    ...(t.words.length ? t.words.map((w) => `  ${w.word} ${w.recent} / ${w.allTime}`) : ["  (none worn)"]),
    "",
    `Moves (entries out of the last ${t.window}):`,
    ...t.moves.map((m) => `  ${m.move}: ${m.recent}`),
  ];
  if (exempt.length) lines.push("", `Not counted as worn during this rest: ${[...new Set(exempt)].join(", ")}`);
  lines.push("", "Latest:", ...t.latest.map((l) => `  ${l.date}  ${l.body}`));
  console.log(lines.join("\n"));
}

async function cmdWatch(heardId: string | undefined, glyph: string | undefined, body: string) {
  if (!heardId || !glyph || !body.trim()) {
    console.error("usage: ./duck watch <heardId> <glyph> <view text...>");
    process.exit(1);
  }
  const state = await readState();
  const today = new Date().toISOString().slice(0, 10);
  const entries = await loadAllEntries(path.join(REPO_ROOT, "entries"), today);
  const earlier = restViews(state, entries).filter((v) => v.date < today);
  if (isRepeatView(body, earlier)) {
    console.error("this view repeats an earlier view of this rest; draft a different one");
    process.exit(1);
  }
  const pool = await readPool(path.join(REPO_ROOT, "lines", "pool.json"));
  const line = pool.find((p) => p.id === heardId);
  if (!line) {
    console.error(`no line with id ${heardId} in lines/pool.json`);
    process.exit(1);
  }
  const filePath = await writeEntry({
    kind: "meditation",
    glyph,
    body: body.trim(),
    heard: line.text,
    heardId,
  });
  console.log(filePath);
}

async function cmdRecordUsage(id: string | undefined, kind: string | undefined) {
  if (!id || (kind !== "heard" && kind !== "meditation")) {
    console.error("usage: ./duck record-usage <id> heard|meditation");
    process.exit(1);
  }
  const today = new Date().toISOString().slice(0, 10);
  const usedPath = path.join(REPO_ROOT, "lines", "used.json");
  await recordUsage(usedPath, { id, date: today, kind });
}

async function cmdOffer() {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const glyph = await rl.question("glyph: ");
  const body = await rl.question("offering (≤20 words, no 'I'): ");
  rl.close();
  const filePath = await writeEntry({ kind: "offering", glyph: glyph.trim(), body: body.trim() });
  console.log(`wrote: ${filePath}`);
}

async function cmdLetter() {
  const editor = process.env.EDITOR ?? "vi";
  const today = new Date().toISOString().slice(0, 10);
  const state = await readState();
  const slug = state.stageName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const tmpPath = path.join(REPO_ROOT, "entries", `${today}-${slug}-letter.md`);

  // Look up kmFromStart for a self-describing stub.
  let kmFromStart: number | undefined;
  try {
    const route = await readRoute(state.route);
    const s = stageByName(route, state.stageName);
    if (s && typeof s.kmFromStart === "number") kmFromStart = s.kmFromStart;
  } catch {
    // ignore
  }
  const weather = await fetchWeather(state.coords).catch(() => null);

  const lines = [
    "---",
    `date: ${today}`,
    `route: ${state.route}`,
    `stage: ${state.stage}`,
    `stageName: ${state.stageName}`,
    `coords: [${state.coords.join(", ")}]`,
    "kind: letter",
    "glyph: 🕯️",
  ];
  if (weather) lines.push(`weather: ${weather}`);
  if (kmFromStart !== undefined) lines.push(`kmFromStart: ${kmFromStart}`);
  lines.push("author: — the pilgrim");
  lines.push("---", "", "write freely below this line", "", "");
  const stub = lines.join("\n");

  await mkdir(path.dirname(tmpPath), { recursive: true });
  await writeFile(tmpPath, stub);
  await run(editor, [tmpPath]);
  console.log(`letter saved at: ${tmpPath}`);
}

async function cmdNext(routeId: string | undefined) {
  if (!routeId) {
    console.error("usage: ./duck next <section-id|legs-pilgrimage-id>  (any id from open-pilgrimages index.json)");
    process.exit(2);
  }
  const state = await readState();
  if (state.mode !== "resting") {
    console.error(`duck is ${state.mode}; it can only set out from rest`);
    process.exit(1);
  }
  const today = new Date().toISOString().slice(0, 10);
  if (!(await setOut(state, today, routeId))) process.exit(1);
}

async function cmdPreview() {
  await cmdBuildFeed();
  const feed = JSON.parse(await readFile(path.join(REPO_ROOT, "feed.json"), "utf8"));
  console.log(JSON.stringify(feed, null, 2));
}

async function main() {
  const [, , cmd, ...rest] = process.argv;
  switch (cmd) {
    case "status":         return cmdStatus();
    case "advance":        return cmdAdvance();
    case "build":
    case "build-feed":     return cmdBuildFeed();
    case "offer":          return cmdOffer();
    case "letter":         return cmdLetter();
    case "next":           return cmdNext(rest[0]);
    case "preview":        return cmdPreview();
    case "refresh-lines":  return cmdRefreshLines();
    case "pick-kind":      return cmdPickKind();
    case "pick-line":      return cmdPickLine();
    case "glyph":          return cmdGlyph();
    case "meditate":       return cmdMeditate(rest[0], rest.slice(1).join(" "));
    case "rest-context":   return cmdRestContext();
    case "tally":          return cmdTally();
    case "watch":          return cmdWatch(rest[0], rest[1], rest.slice(2).join(" "));
    case "record-usage":   return cmdRecordUsage(rest[0], rest[1]);
    case "lines":
      if (rest[0] === "status") return cmdLinesStatus();
      console.error("usage: ./duck lines status");
      process.exit(1);
    default:
      console.error(
        "usage: ./duck {status|advance|build-feed|offer|letter|next <open-pilgrimages-id>|preview|refresh-lines|lines status|pick-kind|pick-line|glyph|meditate <heardId> <text>|rest-context|tally|watch <heardId> <glyph> <text>|record-usage <id> <kind>}",
      );
      process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
