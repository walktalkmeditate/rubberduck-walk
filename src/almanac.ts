import { nextDepartureDate } from "./depart.ts";
import type { Route, State } from "./types.ts";

export interface AlmanacEvent {
  uid: string;
  summary: string;
  /** First day, ISO date. */
  start: string;
  /** Day after the last day, ISO date (iCalendar all-day DTEND is exclusive). */
  endExclusive: string;
  /** Date the event became known, ISO date; used as DTSTAMP so output is stable. */
  stamp: string;
}

const DAY_MS = 86400000;
const UID_DOMAIN = "pilgrimapp.org";

function addDays(iso: string, days: number): string {
  return new Date(Date.parse(iso + "T00:00:00Z") + days * DAY_MS).toISOString().slice(0, 10);
}

function lastStage(route: Route) {
  return route.stages.reduce((a, b) => (b.index > a.index ? b : a));
}

/** Days from the last advance until the duck arrives at the end of its route, following src/advance.ts. */
function daysToArrival(state: State, route: Route): number {
  const transits = route.closure?.transitStages ?? [];
  const finalLeg = route.closure ? transits.length : 1;
  const stagesLeft = lastStage(route).index - state.stage;
  switch (state.mode) {
    case "beginning":
      return 1 + (lastStage(route).index - route.stages[0].index) + finalLeg;
    case "walking":
      return stagesLeft + finalLeg;
    case "completing":
      return transits.length - 1 - transits.findIndex((t) => t.index === state.stage);
    default:
      return 0;
  }
}

function arrivalEvent(state: State, route: Route): AlmanacEvent {
  const day = addDays(state.lastAdvancedAt, daysToArrival(state, route));
  const place = route.closure ? route.closure.name : lastStage(route).name;
  return {
    uid: `arrival-${route.id}@${UID_DOMAIN}`,
    summary: `the duck reaches ${place}`,
    start: day,
    endExclusive: addDays(day, 1),
    stamp: state.modeEnteredAt,
  };
}

function restEvents(state: State, today: string): AlmanacEvent[] {
  const departure = nextDepartureDate(state.modeEnteredAt, today);
  const restKey = `${state.route}-${state.modeEnteredAt}`;
  return [
    {
      uid: `rest-${restKey}@${UID_DOMAIN}`,
      summary: `the duck rests at ${state.stageName}`,
      start: state.modeEnteredAt,
      endExclusive: departure,
      stamp: state.modeEnteredAt,
    },
    {
      uid: `departure-${restKey}@${UID_DOMAIN}`,
      summary: `the duck may set out from ${state.stageName}`,
      start: departure,
      endExclusive: addDays(departure, 1),
      stamp: state.modeEnteredAt,
    },
  ];
}

export function almanacEvents(state: State, route: Route, today: string): AlmanacEvent[] {
  return state.mode === "resting" ? restEvents(state, today) : [arrivalEvent(state, route)];
}
