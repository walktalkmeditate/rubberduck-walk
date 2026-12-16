---
title: Rest Series - Plan
type: feat
date: 2026-12-16
topic: rest-series
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
---

# Rest Series - Plan

## Goal Capsule

**Objective:** While the duck rests after a route, a reader of /walk meets the duck's own words every day. Those words are a series of views of one object at the rest site, not a month of borrowed lines. This plan covers the rest series only. The other three ideas chosen with it are not active scope.

**Means:** add a `watch` day kind that writes a duck-voiced meditation about a curated rest object (KTD1, KTD2).

**Product authority:** the repo owner, in the 2026-12-16 brainstorm session. When documents disagree, the Product Contract wins on behavior, Key Technical Decisions win on mechanism, and units override neither.

**Stop conditions:** stop and ask if any change would require a pilgrim-landing deploy, alter how existing entries render on /walk, or change `feed.json` fields existing consumers read.

**Execution profile:** work in a separate git worktree off `main`, test-first for the pure logic in `src/`. The daily launchd run (`bin/walk-day.sh`, 07:03 local) pulls and pushes `main` in the main checkout, and sweeps any uncommitted file there into a recovery commit. That checkout must stay on `main` and clean.

**Finish and ship:** merge to `main` and push before the next 07:03 run. 2026-12-17 is the first rest day that would use the feature. A late merge only means that day is an ordinary meditation.

**Open blockers:** none.

---

## Product Contract

### Summary

Each curated closure names one object to watch: the Nachi falls for the Kumano Kodo and the old cedars of Okunoin for Shikoku. On every rest day after arrival, the duck writes a short view of that object in its own voice, and voice-lint checks it. Rest-day entries remain meditations, with the day's pool line moved into `heard:`. Nothing that reads the feed has to change.

### Problem Frame

Today every rest day after arrival is forced to a meditation whose body is a line from the chief's journal (`src/lines.ts:70-73`, "voice rules need motion, so meditate"). Rest is the longest stretch of the duck's calendar. The long Shikoku rest produced 120 of the repo's 156 meditations. Short routes keep the imbalance: the Kumano Kodo took 8 walking days and is followed by about 29 rest days. Only 58 of 214 entries carry the duck's own prose. A reader who returns during a rest finds nothing new from the duck, only another borrowed quote.

### Key Decisions

- **The duck speaks on every rest day.** The series only reads as a series if no day is skipped. (session-settled: user-directed — chosen over alternating days, moon-quarter days only, and daily views plus a /walk change to show `heard:`: the user wanted the strongest series.) Governs R3, R5.
- **Objects are curated per closure, chosen now in this session.** (session-settled: user-directed — chosen over the model picking at arrival or picking something new each day: a deliberate object makes a stronger series than an automatic one.) Governs R1, R2.
- **Rest-day entries stay `kind: meditation`.** This keeps /walk's stillness card, the still duck image, the OG card and `now.json` working unchanged. The cost is that the chief's lines are not visible on /walk during rests, though they remain in the data. (session-settled: user-approved — proposed with that tradeoff shown; the user accepted it.) Governs R4, R7.

### Requirements

**The rest object**

- R1. Each curated closure names one object the duck watches during its rest. Kumano Kodo (Kumano Nachi Taisha): the Nachi falls, 那智の滝. Shikoku 88 (Kōya-san Okunoin): the old cedars along the Okunoin approach, 奥之院の杉並木.
- R2. When a route rests without a curated object, because it has no closure or its closure names none, the duck chooses one object on its arrival day. That choice is recorded so that every later rest day of that route watches the same object.

**The rest-day entry**

- R3. On every rest day after the arrival day, the duck writes a view of its rest object. The view is in the duck's own voice and follows the CLAUDE.md voice rules: no I/me/my/we, ≤20 words, present tense, no numbers, a glyph from the palette. It must pass voice-lint.
- R4. A rest-day view is a `kind: meditation` entry with the same filename slug as today. It carries the day's pool line in `heard` and `heardId`.
- R5. No two views within one rest repeat each other. Drafting sees every earlier view from the current rest, not only the last three entries.
- R6. If a view still fails voice-lint after three attempts, that day falls back to today's behavior: a meditation whose body is the pool line, with no `heard` field.

**Compatibility and documentation**

- R7. Existing consumers need no change: /walk, `og/template.html`, `now.json` generation and chiefrubberduck.com/now. Existing entries are not rewritten.
- R8. CLAUDE.md and `.claude/commands/walk-day.md` describe the rest-day view and the updated meaning of a meditation. A meditation is either a view in the duck's voice with `heard`, or a pool line as its body. Both documents point to the rest object's source per R1 and R2.

### Acceptance Examples

- AE1. **Covers R3, R4.** The duck has rested at Kumano Nachi Taisha since 2026-12-16. When the 2026-12-17 run fires, `entries/2026-12-17-meditation.md` is written. It has `kind: meditation`, a body of at most 20 words looking at the falls, `heard` and `heardId` for that day's pool line, and it passes voice-lint.
- AE2. **Covers R6.** The day's three drafts all fail voice-lint. The entry written that day has the pool line as its body, carries `heardId` only, and the run continues normally.
- AE3. **Covers R2.** A route with no closure ends at its final stage. On the arrival day the duck writes its threshold and records one object. Each following rest day views that same object.
- AE4. **Covers R5.** Ten views of the falls already exist in the current rest. The eleventh does not repeat any of them in wording or in what it notices.
- AE5. **Covers R7.** After a week of views, /walk shows one stillness card cycling through the views, the duck image stays still, and the OG card shows the latest view. No pilgrim-landing change is deployed.

### Success Criteria

- Read in order, a rest's views form one recognizable series about one object, and none of them reads as a generic mindfulness line.
- Lint fallbacks (R6) are rare. Most rest days carry the duck's own view.

### Scope Boundaries

- The 30% meditation coin on walking days is unchanged.
- Showing `heard:` beneath stillness cards on /walk is deferred to a later page change.
- Arrival and departure threshold entries are unchanged.
- Past meditations, including the whole Shikoku rest, are not rewritten.

<!-- ce-section: work-relationships -->
### How This Work Fits Together

This plan covers the rest series, the first of four ideas chosen together from the 2026-12-16 ideation. The breakdown below is the current understanding, not a committed roadmap.

- Duck notices what is really there: real stage waypoints and a motif ledger for walking-day drafts.
  - Shares the daily drafting step with this plan. Can proceed independently of it.
- Quiet follow: Atom feed, arrivals-only feed and almanac calendar.
  - Can proceed independently of this plan. Still to decide: how a rest run folds into one feed item now that rest days carry the duck's views.
- A door for every day and every stage: per-day cards and generated /walk pages.
  - Can proceed independently of this plan. Spans pilgrim-landing, which another session is redesigning.

### Outstanding Questions

**Deferred to Planning**

- Where the recorded object for R2 lives: state, route data, or the arrival entry.
- How voice-lint tells a rest-day view apart from a pool-line meditation, for example by the presence of `heard`.
- Whether `lines/used.json` records a rest-day line as `heard` or `meditation`. The entry-exists guard in `.claude/commands/walk-day.md` currently infers the kind from the filename.
- Whether CLAUDE.md gains a named stillness voice mode alongside child, fool and sage.

### Sources / Research

- `src/lines.ts:66-82`: `pickDayKind`, where resting days after arrival return `meditate`.
- `duck.ts:145-158`: `cmdMeditate` writes the pool line as the body, with `heardId`.
- `src/voice-lint.ts:51`: meditation and letter are exempt from voice checks.
- `src/feed.ts:71-72`: `heard` and `heardId` are exported for every kind.
- `src/advance.ts:33-35`: a closure-less route rests at its final stage and records no rest site.
- `src/routes-io.ts:23-30`, `closures/kumano-kodo.json`, `closures/shikoku-88.json`: curated closures, keyed by pilgrimage.
- `.claude/commands/walk-day.md`: steps 2, 6 and 7 cover the entry-exists guard, meditate, and the lint fallback.
- pilgrim-landing `js/walk-core.js:25-57` (`groupRest` and its stillness item), `js/walk.js:36` (still duck on meditation), `js/walk.js:384` (`heard` shown on offering and threshold only), `og/template.html:349` (latest entry of any kind).
- Ideation: the 2026-12-16 duck-walk ideation, idea 1 "Thirty views of one waterfall".

**Product Contract preservation:** Product Contract unchanged.

---

## Planning Contract

### Key Technical Decisions

- KTD1. **`pickDayKind` returns a new day kind, `watch`, on resting days after arrival, and the entry kind stays `meditation`.** The day kind tells the walk-day command to draft a view. The entry kind keeps every consumer unchanged. Governs R3, R4, R7.
- KTD2. **The curated object is an optional `watch` field on `Closure`, written into `closures/*.json` and into the closure copies already stored in `routes/*.json`.** `importRoute` copies the closure verbatim (`src/import-route.ts`), so future routes inherit it, but the current Nachi rest reads `routes/kumano-kodo-nakahechi.json`, which has to be filled in by hand. Governs R1.
- KTD3. **When there is no curated object, the duck records its choice on the arrival threshold entry as frontmatter `watching:`, not in `state.json`.** Entries are already the per-day record. `state.json` is read by the OG template and other tooling, and a new field there would widen its contract for one rare case. Governs R2.
- KTD4. **A view is written by a new `./duck watch` command, not by the model writing the file by hand.** The command fills `heard` from the pool by id. It also keeps the fixed `meditation` slug and refuses a body that, once normalized, exactly matches an earlier view in the same rest. The model still drafts the body and picks the glyph. Governs R4, R5.
- KTD5. **voice-lint checks a meditation only when it carries `heard`.** Letters and pool-line meditations stay exempt, so no historical entry starts failing. Governs R3, R6.
- KTD6. **A view day records its line in `lines/used.json` as `heard`. The walk-day re-run guard picks the usage kind by whether `heard` is present in the entry's frontmatter, not by its filename.** Under the old filename rule a view would be recorded as `meditation`, even though the line was carried rather than used as the body. Governs R4.

### High-Level Technical Design

The day's decision path after this change. Nodes marked *existing* are unchanged.

```mermaid
flowchart TD
  A[pick-kind] -->|arrival or departure day| T[threshold — existing]
  A -->|walking, beginning, completing| C[coin: offering or meditation — existing]
  A -->|resting, after arrival| W[watch]
  W --> O{rest object found?<br/>route.closure.watch,<br/>else arrival entry's watching:}
  O -->|no| M[meditate: pool line as body — existing]
  O -->|yes| D[draft view, reading every earlier view this rest]
  D --> X{./duck watch accepts?<br/>not an exact repeat}
  X -->|no, redraft| D
  X -->|yes| L{voice-lint passes?}
  L -->|no, under 3 tries| D
  L -->|third failure| M
  L -->|yes| U[record usage as heard]
  M --> U2[record usage as meditation]
```

### Assumptions

- The rest series applies to any rest after this ships. That includes the duck staying at rest when a departure day's catalog fetch fails, because that path is still `mode: "resting"`.
- `fetchWeather` and the km lookup in `writeEntry` already handle closure coordinates on rest days, as they do for today's meditations.

---

## Implementation Units

### U1. Rest object data and lookup

**Goal:** every rest can resolve the one object the duck watches.

**Requirements:** R1, R2.

**Dependencies:** none.

**Files:**
- `src/types.ts`: optional `watch` on `Closure`, optional `watching` on `EntryFrontmatter`.
- `closures/kumano-kodo.json`, `closures/shikoku-88.json`: curated objects per R1.
- `routes/kumano-kodo-nakahechi.json`, `routes/shikoku-88.json`: the same values on their stored `closure`.
- `src/rest.ts` (new): resolves the rest object.
- `test/rest.test.ts` (new).
- `test/import-route.test.ts`: confirm `watch` survives import.

**Approach:**
1. Resolve the object from the route's closure `watch` first, then from the arrival threshold entry's `watching`. The arrival entry is the threshold dated `state.modeEnteredAt` on `state.route`. Return nothing when neither exists (KTD2, KTD3).
2. Keep the resolver pure: it takes the route and the loaded entries. Reading files stays in `duck.ts`.
3. Store `watch` as a plain English noun phrase with an optional Japanese form, following the existing `name` / `nameJa` pairing on `Closure`.

**Patterns to follow:** `stageByName` in `src/route-lookup.ts` for pure lookups. Fixture routes in `test/advance.test.ts` for closures.

**Test scenarios:**
- A route whose closure has `watch` returns that object. This covers the Nachi falls.
- A route with no closure, plus an arrival threshold carrying `watching: the stone bridge`, returns "the stone bridge".
- A curated `watch` wins over a `watching` value on the threshold.
- No closure `watch` and no `watching` returns nothing.
- A threshold from an earlier route or another date is ignored.
- `importRoute` with a closure that has `watch` produces a route whose closure keeps it.

**Verification:** the resolver returns the falls for the current `state.json` and `routes/kumano-kodo-nakahechi.json`.

### U2. The `watch` day kind

**Goal:** resting days after arrival ask for a view instead of a plain meditation.

**Requirements:** R3, R4.

**Dependencies:** none.

**Files:** `src/lines.ts`, `test/lines.test.ts`.

**Approach:** add `watch` to `DayKind`. Return `{ dayKind: "watch", entryKind: "meditation" }` from the resting-after-arrival branch of `pickDayKind`, and replace the "voice rules need motion" comment (KTD1). Every other branch stays as it is.

**Patterns to follow:** the existing `pickDayKind` tests in `test/lines.test.ts`.

**Test scenarios:**
- Resting with `modeEnteredAt` before today returns `watch` with entry kind `meditation`. This replaces the "resting non-arrival day forces meditate" expectation.
- The resting arrival day still returns a threshold.
- The departure day (beginning, entered today) still returns a threshold.
- Walking days keep the date-seeded coin and the ~30% meditate share.

**Verification:** `./duck pick-kind` prints the new shape when run against a fixture state resting since an earlier date.

### U3. Rest context and the `watch` command

**Goal:** the drafting step can see the object and every earlier view, and has one command that writes a view safely.

**Requirements:** R4, R5, AE1, AE4.

**Dependencies:** U1, U2.

**Files:**
- `src/rest.ts`: collect the views of the current rest, and detect repeats.
- `duck.ts`: new `rest-context` and `watch` subcommands, and the usage line.
- `test/rest.test.ts`.

**Approach:**
1. A view of the current rest is an entry on `state.route` with kind `meditation`, `heard` present, and a date after `state.modeEnteredAt`.
2. `./duck rest-context` prints JSON: the rest object (or `null`), the rest start date, and earlier views as date plus body, oldest first.
3. `./duck watch <heardId> <glyph> <body…>` looks up the line text by id in `lines/pool.json` and fails if it is missing. It refuses a body that matches an earlier view after normalization, then writes through the existing `writeEntry` with kind `meditation`, `heard`, `heardId` and the glyph (KTD4).
4. Normalization lowercases the body, collapses whitespace and strips punctuation.

**Patterns to follow:** `cmdMeditate` and `writeEntry` in `duck.ts`. `pickLine` purity in `src/lines.ts`.

**Test scenarios:**
- Covers AE4: three earlier views plus a body identical to one of them except for case and punctuation is reported as a repeat.
- A body that shares words with earlier views but isn't identical is not a repeat.
- Views from before `modeEnteredAt`, or with no `heard` (old pool-line meditations), are excluded from the rest's views.
- Views are returned oldest first.
- With no earlier views, the list is empty and no body counts as a repeat.

**Verification:** in a scratch copy of the repo with a fixture state resting since an earlier date, `./duck watch` writes `entries/<today>-meditation.md` with `kind: meditation`, `heard` and `heardId`, and the file parses through `parseEntry`.

### U4. voice-lint for duck-voiced meditations

**Goal:** a view is held to the duck's voice rules, and pool-line meditations stay exempt.

**Requirements:** R3, R6, AE1, AE2.

**Dependencies:** none.

**Files:** `src/voice-lint.ts`, `test/voice-lint.test.ts`.

**Approach:** replace the blanket exemption with this rule: letters are always exempt, and a meditation is exempt unless it carries `heard` (KTD5).

**Patterns to follow:** the `makeEntry` helper and per-rule tests in `test/voice-lint.test.ts`.

**Test scenarios:**
- A meditation with `heard` and a clean body of 20 words or fewer passes.
- A meditation with `heard` and the body "I watch the falls" fails with a first-person issue.
- A meditation with `heard` and a 25-word body fails with a word-count issue.
- A meditation with `heard` and a glyph outside the palette fails.
- Covers AE2: a meditation with no `heard`, whose body is a long first-person pool line, still passes. This is the fallback shape.
- A letter with first-person prose still passes.

**Verification:** `npm run voice-lint` passes on every existing file in `entries/`, so no historical entry is newly flagged.

### U5. Walk-day command and CLAUDE.md

**Goal:** the daily run drafts, checks and records views, and the playbook describes the new behavior.

**Requirements:** R2, R3, R5, R6, R8.

**Dependencies:** U1, U2, U3, U4.

**Files:** `.claude/commands/walk-day.md`, `CLAUDE.md`.

**Approach:**
1. In `walk-day.md`, step 2: derive the usage kind from whether the entry has `heard` (KTD6).
2. Step 3: document the `watch` day kind.
3. Step 6: add a `watch` branch. Run `./duck rest-context`, and if the object is `null` use the meditate branch. Otherwise draft a view of the object in the duck's voice that differs from every earlier view, and write it with `./duck watch`.
4. Step 7: run self-review and lint for `watch` days too. After a third failure, delete the file and meditate (R6).
5. Step 8: record a view day as `heard`.
6. On an arrival threshold, when the route's closure has no `watch`, add `watching:` to the frontmatter.
7. In `CLAUDE.md`, update the daily flow (resting non-arrival → view), the lint scope in step 5a and Programmatic enforcement, the meditation definition under Heard lines and Writing an entry, and the voice-rules exemption line.
8. Replace the stale step 5 `./duck silence` instruction with the meditation fallback it already describes elsewhere.

**Test expectation:** none. These are instruction documents, checked by the dry run in the Verification Contract.

**Verification:** read cold, the walk-day command leads a fresh agent through a rest day to a `./duck watch` call, with no step pointing at the old meditate-only path for rest days.

---

## Verification Contract

- `npm test` passes, including the new and updated tests in U1–U4.
- `npx tsc -p .` reports no type errors in `src/`, `scripts/` or `test/`. `duck.ts` sits outside `tsconfig.json`'s `include`, so the CLI is exercised by the dry run below instead.
- `npm run voice-lint` passes on every file in `entries/`.
- Dry run in a scratch copy of the repo, never the main checkout. Set `state.json` to resting at Kumano Nachi Taisha with `modeEnteredAt` one day before the current UTC date, and add an arrival threshold entry dated that day. The CLI reads today from the system clock and has no date override, so the rest start moves back instead. Check that:
  - `./duck pick-kind` returns `watch`.
  - `./duck rest-context` names the falls.
  - `./duck watch` writes a meditation with `heard`, and voice-lint passes on it.
  - `./duck build-feed` puts the entry in `feed.json` with `heard` and `heardId` and an unchanged `kind`.
- Real check: the 2026-12-17 run writes `entries/2026-12-17-meditation.md` shaped like AE1, and /walk shows it as a single meditation card with the still duck. From the 2026-12-18 run onward, the views fold into the Nachi stillness card, because `groupRest` needs two or more meditations before it groups them.

## Definition of Done

- U1–U5 are merged to `main` and pushed before the next 07:03 local run, and the main checkout is on `main` with a clean tree.
- This plan document is committed with the work, so the cron's recovery step doesn't sweep it into a "the duck walks (recovered)" commit.
- No pilgrim-landing change was needed or made.
- Abandoned experiments and the worktree are removed. No scratch fixtures are left in `entries/`, `state.json` or `lines/`.
