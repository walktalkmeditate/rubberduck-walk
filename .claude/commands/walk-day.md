---
description: The duck's daily walk — advance, decide kind, write entry, build feed, render og, commit, push, purge
---

Daily walk pipeline. All steps are shell commands; no inline tsx scripts needed.

1. **Advance.** `./duck advance` — always runs, idempotent on `lastAdvancedAt`. On a resting duck's departure day it may set out on a new route chosen from open-pilgrimages (writes `routes/<id>.json`, mode becomes `beginning`); if the catalog can't be fetched it stays resting — carry on as a resting day.

2. **Entry-exists guard.** Check `entries/<today>-*.md` exists (today = UTC date via `date -u +%Y-%m-%d`). If a file matches: read its `heardId` from frontmatter and call `./duck record-usage <heardId> <kind>` (where kind = "heard" if the frontmatter has a `heard` field, else "meditation"). Then skip ahead to step 7. (Reconciles a partial prior run.)

3. **Pick day kind.** `./duck pick-kind` — prints JSON `{"dayKind": "walk-with-line"|"meditate"|"watch", "entryKind": "offering"|"threshold"|"meditation"}`. It returns `threshold` on the departure day (mode `beginning` entered today) as well as on arrival, and `watch` on every resting day after arrival.

4. **Pick line.** `./duck pick-line` — prints `{"id": "...", "text": "..."}` or `null`. If `null`, treat as empty pool: force `dayKind=walk-with-line` and omit heard from the entry.

5. **Weather + km.** `npm run weather 2>/dev/null || echo unknown`. Look up `kmFromStart` from `routes/<state.route>.json` for the stage whose `name` equals `state.stageName` (search `stages`, then `closure.transitStages`; indexes collide, names do not). Omit `kmFromStart` if that stage has none.

6. **Write entry by dayKind.** Before drafting in the duck's own voice (walk-with-line: offerings and both thresholds; watch: rest views), run `./duck tally`. It shows what the duck has worn lately: words, habitual moves, and its last ten entries. Rest what it shows and find another concrete thing. A worn word may still be used when it is the truest one; nothing is forbidden, and voice-lint is unchanged.

   - **walk-with-line:** read the 3 most recent files in `entries/` for voice context. Draft body per CLAUDE.md voice rules. Write the entry file at `entries/<today>-<slug>.md` (slug from state.stageName) via the Write tool. Include frontmatter fields: `date, route, stage, stageName, coords, kind: offering` (or `threshold` if dayKind=walk-with-line + entryKind=threshold), `glyph, weather, kmFromStart, heard, heardId`. On an arrival threshold (mode `resting`, entered today), if the route's `closure` has no `watch`, choose one concrete thing at the rest site for the duck to watch through its rest and add it as `watching: <noun phrase>` in the frontmatter.

   - **meditate:** `./duck meditate <heardId> <line text>`. The duck CLI writes the file with slug=meditation, body=line, date-seeded glyph, heardId.

   - **watch:** run `./duck rest-context`. If `object` is `null`, use the meditate branch instead. Otherwise draft one view of that object in the duck's voice (CLAUDE.md voice rules): what the object is doing today, in this weather and light. Read every entry in `views` first; the new view must notice something none of them did. Pick a glyph from the palette. Write it with `./duck watch <heardId> <glyph> <view text>`. The CLI writes a meditation with slug=meditation, `heard`, `heardId`. If it refuses the view as a repeat, redraft; a refused repeat counts as one of the three drafts in step 7.

7. **Self-review + voice-lint** (walk-with-line and watch). Self-review against CLAUDE.md checklist; redraft up to 2x. Then run `npm run voice-lint -- entries/<file>.md`. If lint still fails after the third draft: delete the failed file, fall back to meditate via `./duck meditate <heardId> <line text>`.

8. **Record line usage.** `./duck record-usage <id> heard` on walk-with-line and watch days, `meditation` when the line became the body. Idempotent by date.

9. **Build feed.** `./duck build-feed`.

10. **OG card.** `bash bin/render-og.sh`. Fail soft.

11. **Now.json.** Regenerate per `docs/now-voice.md`. Fail soft.

12. **Commit + push + purge.**
    ```bash
    git add -A
    git commit -m "the duck walks" || echo "(nothing to commit)"
    git push
    bash scripts/purge.sh
    ```

    On a departure day the commit also carries the new `routes/<id>.json`; on resting days it carries `archive/<route>.json`.

Glyph palette, voice rules, banned-abstraction list, self-review checklist all live in `CLAUDE.md`.

Report back with:
- What duck did (advanced to X, kind, line text, lint pass/fail)
- og-image.png regen status
- Any deviation from playbook
