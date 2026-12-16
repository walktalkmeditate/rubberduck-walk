import type { State } from "./types.ts";
import { newMoonDates } from "./moon.ts";

export const LUNAR_CYCLE_DAYS = 29.530588861;
const CATCH_UP_DAYS = 2;
const DAY_MS = 86400000;

export function addDays(iso: string, days: number): string {
  return new Date(Date.parse(iso + "T00:00:00Z") + days * DAY_MS).toISOString().slice(0, 10);
}

export function firstDepartureDate(restedAt: string): string {
  const earliestMs = Date.parse(restedAt + "T00:00:00Z") + LUNAR_CYCLE_DAYS * DAY_MS;
  const earliest = new Date(Math.ceil(earliestMs / DAY_MS) * DAY_MS).toISOString().slice(0, 10);
  return newMoonDates(earliest, addDays(earliest, 31))[0];
}

/** The new moon on which a duck resting since `restedAt` may next set out, as seen on `today`. */
export function nextDepartureDate(restedAt: string, today: string): string {
  const first = firstDepartureDate(restedAt);
  const catchUpStart = addDays(today, -CATCH_UP_DAYS);
  const from = first > catchUpStart ? first : catchUpStart;
  return newMoonDates(from, addDays(from, 31))[0];
}

export function departureDue(state: State, today: string): boolean {
  if (state.mode !== "resting") return false;
  const first = firstDepartureDate(state.modeEnteredAt);
  if (today < first) return false;
  const recent = newMoonDates(addDays(today, -CATCH_UP_DAYS), today);
  return recent.some((d) => d >= first);
}
