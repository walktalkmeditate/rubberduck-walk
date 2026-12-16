---
title: Quiet Follow - Plan
type: feat
date: 2026-12-16
topic: quiet-follow
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
---

# Quiet Follow - Plan

## Goal Capsule

**Objective:** Someone who likes the duck can follow it from their own feed reader or calendar, with no account, no email and no tracking, and hear from it only when it has something to say. This plan covers the published files only. Placing links to them on pilgrimapp.org/walk is not active scope.

**Means:** pure builders for the feed items and the calendar, plus small dependency-free serializers, all called from the existing feed build (KTD1, KTD2).

**Product authority:** the repo owner, in the 2026-12-16 brainstorm session. When documents disagree, the Product Contract wins on behavior, Key Technical Decisions win on mechanism, and units override neither.

**Stop conditions:** stop and ask if any change would alter `feed.json`'s shape, require a pilgrim-landing change, or add a runtime dependency.

**Execution profile:** work in the worktree `../walk-quiet-follow` on `feat/quiet-follow`. Write the pure logic in `src/` test-first. The main checkout stays on `main` and clean, because the 07:03 launchd run (`bin/walk-day.sh`) sweeps any uncommitted file there into a recovery commit.

**Finish and ship:** fast-forward `main` and push before the next 07:03 local run. The first build that publishes the files is that run's `./duck build-feed`.

**Open blockers:** none.

---

## Product Contract

### Summary

Every feed build also writes three static files beside `feed.json`, served from the same CDN:

- **`feed.xml`:** an Atom feed of the duck's own words. Each rest arrives as one postcard item when the duck sets out again.
- **`thresholds.xml`:** a rare Atom feed of arrival and departure days only.
- **`almanac.ics`:** a calendar of the knowable near future.

### Problem Frame

Today the only way back to the duck is to remember to visit /walk. There is no RSS, no subscribe link and no newsletter anywhere in pilgrim-landing. Pilgrim's landing copy is explicit: "There is no feed, no following, no comparison" (pilgrim-landing `index.html:1031`). A follow mechanism that fits that stance has to be pulled by the reader, carry no identity, and cost nothing to run. The duck's rhythm suits a quiet channel: thresholds happened three times in eight months, and the current rest at Nachi runs from 2026-12-16 to a possible departure on 2027-02-06.

### Key Decisions

- **The main feed carries the duck's own words, and each rest arrives as one postcard.** Offerings and thresholds are items as they happen. A rest's daily views stay off the feed until the duck sets out, then arrive together as a single item. (session-settled: user-directed — chosen over every entry daily, the duck's words daily, and walking days only: quiet during rest, then a postcard.) Governs R2, R3, R4.
- **The calendar holds only the knowable near future, not history.** (session-settled: user-directed — chosen over adding every past arrival, rest and departure, and over departure moons alone: small and always current.) Governs R7, R8.
- **The rare feed is named `thresholds.xml` and carries both kinds of threshold.** Arriving at a rest and setting out are both thresholds, so "arrivals" would mislabel half of it. (session-settled: user-approved — proposed with that tradeoff shown; the user accepted it.) Governs R6.

### Requirements

**Publishing**

- R1. Every feed build writes `feed.xml`, `thresholds.xml` and `almanac.ics` at the repo root. Each is purged from the CDN alongside `feed.json`, so a new day's content reaches subscribers the same day.

**The main feed (`feed.xml`)**

- R2. Each offering and each threshold is one item, dated the day it was written.
- R3. A rest's views (rest-day meditations carrying `heard:`) appear only inside one postcard item. That item is published on the day the duck sets out, and holds every view of that rest in date order.
- R4. A meditation whose body is a pool line, from a walking day or a rest without views, is never an item. A rest with no views produces no postcard.
- R5. Each item's title is its glyph and stage name (e.g. "💧 Kumano Nachi Taisha"), its body is the entry's prose, and its link is pilgrimapp.org/walk. The feed itself is titled "duck tabi", and nothing names or explains the duck.

**The rare feed (`thresholds.xml`)**

- R6. Only threshold entries are items, arrivals and departures alike, with the same title, body and link shape as R5.

**The calendar (`almanac.ics`)**

- R7. While the duck walks or completes a route, the calendar holds one all-day event: its expected arrival at the route's end, counting one stage per day.
- R8. While the duck rests, the calendar holds the rest window as a multi-day event from arrival to the day before the departure new moon, and an all-day event on that new moon saying the duck may set out.
- R9. Each build regenerates the calendar from the current state. A departure that does not happen, because the route catalog could not be fetched, rolls forward to the next new moon once the duck's two-day catch-up window for that moon has passed.

**Compatibility**

- R10. `feed.json`, `/walk`, `og/template.html` and `now.json` are unchanged. The README lists the three new files beside `feed.json`.

### Acceptance Examples

- AE1. **Covers R3, R4.** The duck rests at Nachi from 2026-12-16 and writes a view of the falls each day. Through the rest, `feed.xml` gains no new items. On the day it sets out, `feed.xml` gains one item holding every view in date order, and a separate item for the departure threshold.
- AE2. **Covers R4.** On a walking day the coin gives a meditation whose body is a pool line. `feed.xml` gains no item that day.
- AE3. **Covers R8.** On 2026-12-17, resting since 2026-12-16, `almanac.ics` holds a rest event from 2026-12-16 to 2027-02-05 and a "may set out" event on 2027-02-06.
- AE4. **Covers R9.** The 2027-02-06 departure fails because the catalog can't be fetched, and the duck stays resting. Through 2027-02-08 the calendar still shows 2027-02-06. From the 2027-02-09 build it shows the next new moon, 2027-03-08.
- AE5. **Covers R7.** The duck is walking at stage 3 of a 5-stage route with a two-stop closure. The calendar holds one event, the expected arrival at the closure, on the date reached by moving one stage or transit stop per day.

### Success Criteria

- A subscriber to `feed.xml` sees one item per offering or threshold on walking days, nothing during a rest, and one postcard when the rest ends.
- Feed readers and calendar apps (for example NetNewsWire and Apple Calendar) accept all three files without errors.

### Scope Boundaries

- Links to these files on pilgrimapp.org/walk, and how they sit with the landing page's "no feed, no following" copy, belong to the /walk redesign in pilgrim-landing.
- No per-day permalinks. Items link to /walk until the "door for every day" idea lands.
- No times of day in the calendar. All events are all-day.
- No history in the calendar.
- No email, push, or social posting.
- Considered and not built: keeping a postcard whole as its oldest views age out at 365 days. About a year after a rest, a postcard may lose its opening views one day at a time. This is cheap to add later if a reader ever notices.

<!-- ce-section: work-relationships -->
### How This Work Fits Together

This plan covers quiet follow, the second of four ideas chosen together on 2026-12-16. The breakdown below is the current understanding, not a committed roadmap.

- Rest series: shipped 2026-12-16 (`docs/plans/2026-12-16-1416-feat-rest-series-plan.md`).
  - This plan depends on it: the postcard is made of its rest views.
- A door for every day and every stage: per-day pages and cards.
  - Enables later item links per day, instead of /walk. Can proceed independently of this plan.
- The duck notices what is really there.
  - Can proceed independently of this plan.

### Sources / Research

- `src/depart.ts`: `firstDepartureDate` (the first new moon at least one lunar cycle after the rest began) and `departureDue` (two catch-up days).
- `src/moon.ts`: `newMoonDates`. New moons fall on 2026-12-09, 2027-01-07 and 2027-02-06.
- `src/advance.ts`: one stage per day, then closure transit stages one per day.
- `scripts/build-feed.ts`: the single build entry point. `scripts/purge.sh`: the explicit CDN purge list.
- `src/rest.ts`: `isRestView`, from the rest series.
- pilgrim-landing `index.html:1013` ("No social feeds") and `index.html:1031` ("There is no feed, no following, no comparison").
- Ideation: the 2026-12-16 duck-walk ideation, idea 3 "Quiet follow".

**Product Contract preservation:** restructured, no scope change. The three "Deferred to Planning" questions were answered by KTD3 (feed length), KTD4 (postcard layout) and the CDN content-type assumption, so the Outstanding Questions section was removed. Changed after document review: R9 and AE4, to match the departure code's two-day catch-up window; and the second Success Criterion, which contradicted R2 (offerings are items, so walking days are not quiet). No product decision changed.

---

## Planning Contract

### Key Technical Decisions

- KTD1. **Feed items and calendar events are computed by pure functions in new modules, separate from serialization.** `src/follow.ts` turns entries into feed items, and `src/almanac.ts` turns state and route into calendar events. Each has its own serializer: `src/atom.ts` and `src/ics.ts`. This follows the existing pure-core pattern (`src/feed.ts`, `src/rest.ts`), so the rules in R2–R9 are tested without touching files. Governs R2–R9.
- KTD2. **No new dependencies.** Atom and iCalendar are written by small serializers with explicit escaping: XML entities for Atom, and RFC 5545 text escaping, CRLF line endings and 75-octet line folding for the calendar. Governs R1.
- KTD3. **Each feed carries every qualifying item among the entries kept on disk, with no separate cap.** `build-feed` already prunes entries at 365 days, which bounds the feed at roughly 60–80 items a year. Governs R2, R6.
- KTD4. **A postcard is published once a later entry exists on a different route, and is dated that entry's day (the departure threshold).** Its title is the glyph of the rest's last view plus the rest's stage name. Its body is the views in date order, one paragraph each, with no dates, so the duck's numberless voice is kept. Content is Atom `type="html"`, with each paragraph as an escaped `<p>`. A rest still in progress produces no postcard. Governs R3, R4, R5.
- KTD5. **Output is byte-stable.** Every timestamp comes from entry dates or state dates, never the build clock: Atom `updated` is the newest item's date, and the calendar's `DTSTAMP` is the date the event became known (`state.modeEnteredAt`). A file changes only when its content does, so the daily commit doesn't churn. Governs R1.
- KTD6. **Stable identifiers.** Atom entry ids are tag URIs keyed by entry date and kind, and a postcard's by its route and rest start. Calendar UIDs are keyed by route and event kind plus date. A reader never sees the same item twice after a rebuild. Governs R2, R3, R6, R9.
- KTD7. **The departure estimate uses the same rule as the code that departs.** Export from `src/depart.ts` a "next possible departure" that returns the first new moon on or after `firstDepartureDate(modeEnteredAt)` and no more than the catch-up window before today. That way the calendar and `departureDue` cannot disagree. Governs R8, R9.

### High-Level Technical Design

The calendar's content by duck mode, recomputed on every build:

```mermaid
flowchart TD
  S[state.mode] -->|walking| W[expected arrival: remaining stages + transit stops, one per day]
  S -->|beginning| B[+1 day, then as walking]
  B --> W
  S -->|completing| C[expected arrival: remaining transit stops, one per day]
  S -->|resting| R[rest window: modeEnteredAt .. day before departure moon]
  R --> D[may set out: next possible departure moon, KTD7]
  W --> E[one all-day event]
  C --> E
```

A route with no closure ends at its last stage. Its arrival day is the advance after the last stage, as in `src/advance.ts`.

### Assumptions

- jsDelivr serves `.xml` and `.ics` from `@main` with content types that feed readers and calendar apps accept. This is checked with a real fetch after landing (Verification Contract). No content-type workaround is planned up front.

---

## Implementation Units

### U1. Feed items from entries

**Goal:** decide which entries become feed items, and how a rest becomes a postcard.

**Requirements:** R2, R3, R4, R5, R6, AE1, AE2.

**Dependencies:** none.

**Files:** `src/follow.ts` (new), `test/follow.test.ts` (new).

**Approach:**
1. One function builds the main feed's items: offerings and thresholds as single items, plus a postcard for each finished rest (KTD4).
2. Rest views are found with `isRestView` from `src/rest.ts` and grouped by route into contiguous runs.
3. A run is finished when any later entry exists on a different route.
4. A second function builds the thresholds feed's items: threshold entries only (R6).
5. Items carry a date, title, link (`https://pilgrimapp.org/walk`), paragraphs and an id (KTD6), newest first.

**Patterns to follow:** `restViews` and `isRestView` in `src/rest.ts`. The entry fixtures in `test/rest.test.ts`.

**Test scenarios:**
- An offering and a threshold each become one item, titled glyph plus stage name.
- Covers AE2: a walking-day meditation whose body is a pool line (no `heard`) produces no item.
- Covers AE1: three rest views at Nachi, with no later entry on another route, produce no postcard.
- Covers AE1: the same three views plus a later threshold on a new route produce one postcard. It is dated that threshold's day, holds the three bodies in date order as three paragraphs, and is titled with the last view's glyph.
- A finished rest whose meditations are all pool lines produces no postcard.
- The threshold items are exactly the threshold entries, arrivals and departures alike.
- Ids are unchanged when the same entries are processed twice.

**Verification:** run against the repo's current entries, the main feed lists the 55 offerings and 3 thresholds, plus no postcard (Shikoku's rest had no views).

### U2. Atom serializer

**Goal:** write a valid Atom 1.0 document from items.

**Requirements:** R1, R5.

**Dependencies:** U1.

**Files:** `src/atom.ts` (new), `test/atom.test.ts` (new).

**Approach:**
1. Feed title "duck tabi", a feed-level id (a tag URI per file, KTD6), an author named "duck tabi", an alternate link to pilgrimapp.org/walk, and a self link to the file's jsDelivr URL. Together these make it valid Atom 1.0.
2. Feed `updated` is the newest item's date (KTD5).
3. Each entry has `id`, `title`, `updated`, `link` and `content type="html"` made of `<p>` paragraphs.
4. All text is escaped as XML.

**Patterns to follow:** plain string building, as `og/template.html` and `src/feed.ts` do. No XML library (KTD2).

**Test scenarios:**
- A body with `&`, `<` and quotes is escaped in both the title and the content.
- An empty item list still yields a well-formed feed.
- The same items produce byte-identical output on two calls.
- The output parses as XML. Use a minimal well-formedness check in the test, not a new dependency.

**Verification:** the generated `feed.xml` and `thresholds.xml` pass `xmllint --noout`.

### U3. Almanac events and iCalendar serializer

**Goal:** a calendar of the knowable near future.

**Requirements:** R7, R8, R9, AE3, AE4, AE5.

**Dependencies:** none.

**Files:**
- `src/depart.ts`: export the next possible departure (KTD7).
- `src/almanac.ts` (new): events only.
- `src/ics.ts` (new): the iCalendar serializer.
- `test/almanac.test.ts` (new), covering both.
- `test/depart.test.ts`: new cases for the export.

**Approach:**
1. Events are computed from state, route and today, following the High-Level Technical Design.
2. Arrival counting mirrors `src/advance.ts`, counted from `state.lastAdvancedAt`, not the build clock (KTD5):
   - Walking at stage s of N with T closure transit stops arrives in (N − s) + T days, or (N − s) + 1 without a closure.
   - Completing arrives in the remaining transit stops.
   - Beginning adds one day: the next advance keeps the duck on the first stage and only switches it to walking. Today is used only for the resting catch-up window (KTD7).
3. The serializer writes VCALENDAR with PRODID, VERSION 2.0 and X-WR-CALNAME "duck tabi".
4. Each VEVENT is all-day (`DTSTART;VALUE=DATE`, exclusive `DTEND`), with a stable UID (KTD6) and a `DTSTAMP` from state (KTD5).
5. Lines use CRLF and are folded at 75 octets.

**Patterns to follow:** `firstDepartureDate` and `departureDue` in `src/depart.ts`. Fixture states in `test/advance.test.ts`.

**Test scenarios:**
- Covers AE3: resting since 2026-12-16, today 2026-12-17, gives a rest event from 2026-12-16 through 2027-02-05 and a "may set out" event on 2027-02-06.
- Covers AE4: still resting on 2027-02-10, the departure event moves to the next new moon (2027-03-08).
- Within the catch-up window (today 2027-02-07), the departure event stays on 2027-02-06.
- Covers AE5: walking at stage 3 of 5 with a two-stop closure gives an arrival 4 days after today, at the closure's name.
- Walking on a route without a closure gives an arrival at the last stage on the day after it is reached.
- Completing at the first of two transit stops gives an arrival the next day.
- Beginning at stage 1 of 5 with a two-stop closure, last advanced 2026-12-09, gives an arrival on 2026-12-16. This matches the real Kumano walk.
- The serializer escapes commas, semicolons and newlines in text, folds long lines, and ends lines with CRLF.
- The same input produces byte-identical output.

**Verification:** the generated `almanac.ics` imports into Apple Calendar as a subscription and shows the rest and the Feb 6 event.

### U4. Wire into the feed build, purge and README

**Goal:** the files are published on every walk.

**Requirements:** R1, R10.

**Dependencies:** U1, U2, U3.

**Files:** `scripts/build-feed.ts`, `scripts/purge.sh`, `README.md`.

**Approach:**
1. After `feed.json` is written, write `feed.xml`, `thresholds.xml` and `almanac.ics` at the repo root from the same loaded entries, state and route.
2. Add the three paths to the purge list.
3. List them in the README's "where to watch" section.
4. `feed.json` output is untouched (R10).

**Test expectation:** none. This is wiring, proven by the dry run in the Verification Contract.

**Verification:** a dry-run build writes all three files, and `feed.json` matches a build without this change once its `generatedAt` timestamp is removed.

---

## Verification Contract

- `npm test` passes, including the new suites for U1–U3.
- `npx tsc -p .` reports no errors. `scripts/` is in `include`, so the build wiring is type-checked.
- Dry run in a scratch copy of the repo, never the main checkout. Check that:
  - `./duck build-feed` writes the three files.
  - `xmllint --noout` passes on both feeds.
  - `feed.json` matches a build from `main` once `generatedAt` is removed from both.
  - A second build produces identical `feed.xml`, `thresholds.xml` and `almanac.ics` (KTD5).
- After landing, fetch each file from `https://cdn.jsdelivr.net/gh/walktalkmeditate/rubberduck-walk@main/` and record its content type (Assumptions).

## Definition of Done

- U1–U4 are merged to `main` and pushed before the next 07:03 local run. The main checkout is on `main`, clean, and level with `origin/main`.
- This plan is committed with the work.
- No runtime dependency is added, and `feed.json` is unchanged.
- The worktree is removed, and no scratch files are left in the repo.
