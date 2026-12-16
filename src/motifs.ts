import { isRestView } from "./rest.ts";
import type { Entry } from "./types.ts";

export const TALLY_WINDOW = 30;
const MIN_RECENT_USES = 3;
const MAX_WORDS = 12;
const LATEST_COUNT = 10;

const STOPWORDS = new Set(
  (
    "a an the and or but so of to in on at by for from with into onto over under through about after before " +
    "is are was were be been being am has have had do does did will would can could may might must shall should " +
    "it its it's this that these those there here then than as if when where while what who whom which " +
    "he she they them their his her him one each every all some any only just also still again too very " +
    "up down out off away back"
  ).split(" "),
);
const MOVE_WORDS = new Set(["duck", "no", "not", "nothing", "nobody", "never", "doesn't"]);

const MOVES: { move: string; pattern: RegExp }[] = [
  { move: "negation", pattern: /\b(nothing|no one|nobody|not|never|doesn't)\b/i },
  { move: "ask", pattern: /\bask(s|ed|ing)?\b/i },
  { move: "the duck as subject", pattern: /\bthe duck\b/i },
];

export interface WornWord {
  word: string;
  recent: number;
  allTime: number;
}

export interface MoveCount {
  move: string;
  recent: number;
}

export interface Tally {
  window: number;
  words: WornWord[];
  moves: MoveCount[];
  latest: { date: string; body: string }[];
}

function isOwnVoice(e: Entry): boolean {
  return e.kind === "offering" || e.kind === "threshold" || isRestView(e);
}

function bodyOf(e: Entry): string {
  return e.paragraphs.join(" ");
}

/** The words of `text` the tally would count: lowercase, without stopwords or the words the moves already count. */
export function tallyWords(text: string): string[] {
  return [...contentWords(text, new Set())];
}

function contentWords(body: string, exempt: Set<string>): Set<string> {
  const tokens = body.toLowerCase().match(/[a-z']+/g) ?? [];
  return new Set(tokens.filter((w) => !STOPWORDS.has(w) && !MOVE_WORDS.has(w) && !exempt.has(w)));
}

function sentenceCount(body: string): number {
  return body.split(/[.?]+/).filter((s) => s.trim().length > 0).length;
}

function countByWord(entries: Entry[], exempt: Set<string>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const e of entries) {
    for (const w of contentWords(bodyOf(e), exempt)) counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return counts;
}

/** What the duck has worn lately in its own voice. `exempt` holds words never reported as worn (a rest's object). */
export function motifTally(entries: Entry[], exempt: string[] = []): Tally {
  const own = entries.filter(isOwnVoice).sort((a, b) => b.date.localeCompare(a.date));
  const window = own.slice(0, TALLY_WINDOW);
  const exemptSet = new Set(exempt.map((w) => w.toLowerCase()));
  const recent = countByWord(window, exemptSet);
  const allTime = countByWord(own, exemptSet);

  const words = [...recent.entries()]
    .filter(([, n]) => n >= MIN_RECENT_USES)
    .map(([word, n]) => ({ word, recent: n, allTime: allTime.get(word) ?? n }))
    .sort((a, b) => b.recent - a.recent || b.allTime - a.allTime || a.word.localeCompare(b.word))
    .slice(0, MAX_WORDS);

  const moves = [
    ...MOVES.map(({ move, pattern }) => ({ move, recent: window.filter((e) => pattern.test(bodyOf(e))).length })),
    { move: "two or more sentences", recent: window.filter((e) => sentenceCount(bodyOf(e)) >= 2).length },
  ];

  const latest = own.slice(0, LATEST_COUNT).map((e) => ({ date: e.date, body: bodyOf(e) }));
  return { window: window.length, words, moves, latest };
}
