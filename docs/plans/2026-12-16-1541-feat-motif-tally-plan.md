---
title: Motif Tally - Plan
type: feat
date: 2026-12-16
topic: motif-tally
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
---

# Motif Tally - Plan

## Goal Capsule

**Objective:** The duck stops wearing grooves. Over the coming weeks its own words reach for fewer of the same nouns and habitual moves, without anything being forbidden. This plan covers the tally only. Real stage landmarks and per-tradition glyph palettes are not active scope.

**Means:** a pure tally module, a `./duck tally` command, and a tally step in the daily drafting instructions (KTD1–KTD4).

**Product authority:** the repo owner, in the 2026-12-16 brainstorm session. The Product Contract wins on behavior, Key Technical Decisions win on mechanism, and units override neither.

**Stop conditions:** stop and ask if any change would alter voice-lint, entries, or any published file.

**Execution profile:** work in the worktree `../walk-motif-tally` on `feat/motif-tally`. Write the pure logic test-first. The main checkout stays on `main` and clean for the 07:03 launchd run.

**Finish and ship:** fast-forward `main` and push before the next 07:03 local run, so the 2026-12-17 rest view is the first draft to read the tally.

**Open blockers:** none.

---

## Product Contract

### Summary

A small command reads everything the duck has written in its own voice and reports what is worn lately: its most-used words, how often its habitual moves show up, and its last few entries. Every drafting step reads that report first and is asked to rest what is worn. Nothing is ever rejected for repetition.

### Problem Frame

When it drafts, the duck sees only its last three entries, or on a rest day, the earlier views of that rest. It never sees its whole history, so it keeps returning to the same few things. Across its 58 entries in its own voice (offerings and thresholds as of 2026-12-16):

- **Nouns:** "rain" appears in 12, "stone" in 11, "gate" in 10, "water" in 7.
- **Negation:** 24 lean on "nothing", "no one" or "does not".
- **A new tic:** "asks" appears in 7, including two of the last five.
- **Shape:** every one is two or more short sentences.

A rest of about 52 days at the Nachi falls began on 2026-12-16. A long series about one object is where grooves deepen fastest.

### Key Decisions

- **The tally is a soft nudge, never a gate.** The drafting step is shown what is worn and asked to rest it. Voice-lint is unchanged, and no draft is rejected for repetition. (session-settled: user-directed — chosen over a hard voice-lint gate on worn motifs, and over a nudge plus a lint gate on exact repeated phrases: rain can still fall on a rainy day if it is the true thing.) Governs R3, R5.

### Requirements

**What the tally reads and reports**

- R1. The tally reads only entries in the duck's own voice: offerings, thresholds and rest views. Borrowed pool-line meditations and letters are excluded.
- R2. The tally reports three things:
  - the most-used content words across the duck's last 30 own-voice entries, with all-time counts beside them
  - how many of those 30 entries use each habitual move: negation ("nothing", "no one", "nobody", "not", "never", "doesn't"), "ask" in any form, the duck as its own subject, and two or more sentences
  - the last ten own-voice entries, verbatim
- R3. During a rest, the words naming the rest object (for example "falls" and "water" at Nachi) are never reported as worn. They are the subject of the series.

**Where it is used**

- R4. Every drafting step reads the tally before writing: walking-day offerings, thresholds, and rest views.
- R5. The instructions ask the duck to rest what the tally shows as worn and to find another concrete thing. They do not forbid any word or move, and they never override the voice rules.

**Compatibility**

- R6. Voice-lint, entries, `feed.json`, the feeds, the OG card and `now.json` are unchanged. The tally writes no files into the repo.

### Acceptance Examples

- AE1. **Covers R1, R2.** Run against today's entries, the tally puts "gate" (6 of the last 30) at the top of the most-used words, with "rain" and "stone" among them. It shows negation in 14 of the last 30 (counting "nothing", "no one", "nobody", "not", "never" and "doesn't"), and lists the 2026-12-16 Nachi arrival as the newest entry.
- AE2. **Covers R3.** On a rest day at Nachi, "falls" and "water" never appear in the worn list, but "rain" still can.
- AE3. **Covers R1.** A walking-day meditation whose body is a pool line does not change any count.
- AE4. **Covers R5.** With "asks" shown as worn, a drafted view may still use it if it is the truest word. Voice-lint passes it, and nothing falls back.

### Success Criteria

- Within the next one to two months of entries, no single content word appears in more than about 20% of the last 30 own-voice entries, and negation drops below about a third.
- The voice still reads as child, fool or sage, not as a duck avoiding words.

### Scope Boundaries

- Real stage landmarks from open-pilgrimages waypoints are a separate piece of work, due before the 2027-02-06 departure.
- Per-tradition glyph palettes are an identity decision for the repo owner, not part of this work.
- No automatic detection of new habitual moves. New tics show up only in the word counts until someone adds them to the moves list.
- No lint rule, no rejection, and no stored tally file.

<!-- ce-section: work-relationships -->
### How This Work Fits Together

This plan covers the motif tally, the first slice of "the duck notices what is really there" from the 2026-12-16 ideation. The breakdown below is the current understanding, not a committed roadmap.

- Rest series: shipped (`docs/plans/2026-12-16-1416-feat-rest-series-plan.md`).
  - This plan builds on its rest object and its rest-view kind.
- Real stage landmarks: still to scope.
  - Can proceed independently. Due before 2027-02-06.
- Per-tradition glyph palettes: still to decide (repo owner).
- A door for every day and every stage: on hold until the /walk redesign settles and traffic justifies it.

### Sources / Research

- `.claude/commands/walk-day.md` step 6: drafting reads the 3 most recent entries, or the rest context on watch days.
- `src/rest.ts`: `isRestView`, `restObject`. `duck.ts`: `rest-context`, the existing CLI pattern.
- `CLAUDE.md`: voice rules, voice modes, and the self-review checklist.
- The counts in the Problem Frame come from a one-off script over `entries/*.md` on 2026-12-16.

**Product Contract preservation:** changed: AE1, to the whole-word counts ("gate" 6 of 30, negation 14 of 30); and R2's move list, aligned to KTD4. No product decision changed. KTD3's rest-view counting was confirmed with the repo owner after document review.

---

## Planning Contract

### Key Technical Decisions

- KTD1. **The tally is a pure function in `src/motifs.ts`; `./duck tally` only loads data and prints.** This follows the pattern of `src/rest.ts` and `rest-context`. Governs R1, R2, R3.
- KTD2. **Words are counted per entry, not per occurrence.** A word's count is the number of own-voice entries that use it, in the last 30 and all-time. Tokens are whole lowercase `[a-z']+` words, minus a fixed stopword list and minus the words the moves already count: "duck" and the negation words of KTD4 (no, not, nothing, nobody, never, doesn't). The report lists up to 12 words used in at least 3 of the last 30 entries, recent count first. Governs R2.
- KTD3. **Rest exemptions come from data, not guesswork.** Curated closures gain an optional `watchWords` list next to `watch`: Nachi gets falls, water and white; Okunoin gets cedar and cedars. During a rest, the exempt words are the closure's `watchWords`, if any, plus the content words of the rest object's name as `restObject` resolves it (the curated `watch`, or the arrival threshold's `watching`). Exempt words are never listed as worn. Rest views count like any other own-voice entry, so grooves inside a series are still caught, and the word list never empties during a long rest. (session-settled: user-directed — chosen over leaving the current rest's views out of the word counts: that version empties the word list after about 30 rest days and hides grooves within the series.) Governs R3.
- KTD4. **The moves are a fixed list of four regular expressions:**
  - negation: "nothing", "no one", "nobody", "not", "never", "doesn't"
  - "ask" in any form
  - the duck as its own subject ("the duck")
  - two or more sentences
  Each is reported as a count out of the last 30 entries. Governs R2.
- KTD5. **The command prints plain text meant for the drafting agent to read, not JSON.** It has a header, the worn words, the moves, and the last ten entries. Governs R4.

### Assumptions

- The stopword list is a short fixed list in `src/motifs.ts` (articles, prepositions, auxiliaries, pronouns). It is tuned by its tests, not by an external list.

---

## Implementation Units

### U1. The tally

**Goal:** compute what is worn from the duck's own words.

**Requirements:** R1, R2, R3, AE1, AE2, AE3.

**Dependencies:** none.

**Files:** `src/motifs.ts` (new), `test/motifs.test.ts` (new).

**Approach:**
1. Filter entries to own voice: offerings, thresholds, and `isRestView`.
2. Sort them newest first and take the last 30 as the window.
3. Count words per KTD2, applying the KTD3 exemptions when a rest is in progress.
4. Count moves per KTD4 over the window.
5. Return the worn words, the move counts, and the last ten bodies with their dates.

**Patterns to follow:** `restViews` and `isRestView` in `src/rest.ts`. The entry fixtures in `test/rest.test.ts`.

**Test scenarios:**
- Covers AE3: a pool-line meditation (no `heard`) changes no count.
- A word used twice in one entry counts once for that entry.
- "the", "and" and "duck" are never listed as words. "The duck sits" counts toward the duck-as-subject move.
- Only words used in at least 3 entries of the window are listed, highest recent count first, with all-time counts beside them.
- The window is the 30 newest own-voice entries, and older entries count only toward all-time.
- Covers AE2: resting at Nachi with exemptions falls, water and white, "falls" and "water" never appear even when they are frequent, but "rain" still can.
- During a rest, a word that is not exempt, such as "mist", repeated across rest views is listed as worn.
- Moves: an entry with "Nothing moves." counts as negation, "without asking" counts as ask, and a one-sentence entry does not count as two-or-more sentences.

**Verification:** on today's entries the result matches AE1. "gate" tops the words at 6 of 30, and negation is 14 of 30.

### U2. Exemption data and the `./duck tally` command

**Goal:** the tally is one command away for the daily run.

**Requirements:** R2, R3, R4, AE1, AE2.

**Dependencies:** U1.

**Files:**
- `src/types.ts`: optional `watchWords` on `Closure`.
- `closures/kumano-kodo.json` and `routes/kumano-kodo-nakahechi.json`: Nachi watch words.
- `closures/shikoku-88.json` and `routes/shikoku-88.json`: Okunoin watch words.
- `duck.ts`: the `tally` subcommand and its usage line.
- `test/rest.test.ts`: a check that the stored Kumano route carries its watch words.

**Approach:**
1. `./duck tally` loads state, route and entries.
2. While resting, it passes the exempt words from KTD3 to the tally: the closure's `watchWords` plus the words of `restObject(...).name`.
3. It prints the KTD5 text.

**Patterns to follow:** `cmdRestContext` in `duck.ts`. The `watch` and `watchJa` fields added by the rest series.

**Test scenarios:**
- The stored Kumano route's closure has watch words including falls and water.

**Verification:** run on today's state, `./duck tally` prints "gate" first, shows no "falls" or "water", and lists the Nachi arrival as the newest entry.

### U3. Daily instructions

**Goal:** every draft reads the tally first.

**Requirements:** R4, R5, AE4.

**Dependencies:** U2.

**Files:** `.claude/commands/walk-day.md`, `CLAUDE.md`.

**Approach:**
1. In `walk-day.md` step 6, every drafting branch runs `./duck tally` before drafting: walk-with-line, covering offerings and both arrival and departure thresholds, and watch. They rest what it shows as worn and find another concrete thing, but may still use a worn word when it is the truest one.
2. In `CLAUDE.md`, step 4 of the daily flow and the self-review checklist gain a line on reading the tally, framed as a nudge, not a rule.

**Test expectation:** none. These are instruction documents, checked by reading them cold.

**Verification:** read cold, every drafting branch (offerings, thresholds, rest views) tells a fresh agent to run `./duck tally` first, and nothing anywhere forbids a word.

---

## Verification Contract

- `npm test` passes, including the new tally tests.
- `npx tsc -p .` reports no errors.
- `./duck tally` in the worktree prints output matching AE1 and AE2 against today's real entries and state.
- Voice-lint passes on every existing entry, unchanged.

## Definition of Done

- U1–U3 are merged to `main` and pushed before the next 07:03 local run. The main checkout is on `main`, clean, and level with `origin/main`.
- This plan is committed with the work.
- The worktree is removed.
