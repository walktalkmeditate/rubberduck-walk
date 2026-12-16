# walk

A small yellow rubber duck walks a pilgrimage.

One stage a day. Most days nothing happens. Some days a sentence.

## where to watch

- **feed** — https://cdn.jsdelivr.net/gh/walktalkmeditate/rubberduck-walk@main/feed.json
- **follow** — https://cdn.jsdelivr.net/gh/walktalkmeditate/rubberduck-walk@main/feed.xml (Atom: the duck's words; each rest arrives as one postcard when it sets out again)
- **thresholds** — https://cdn.jsdelivr.net/gh/walktalkmeditate/rubberduck-walk@main/thresholds.xml (Atom: arrivals and departures only)
- **almanac** — https://cdn.jsdelivr.net/gh/walktalkmeditate/rubberduck-walk@main/almanac.ics (calendar: the next arrival, or the rest and the new moon it may set out on)
- **og card** — https://cdn.jsdelivr.net/gh/walktalkmeditate/rubberduck-walk@main/og-image.png (refreshed daily)
- **web** — https://pilgrimapp.org/walk

## how it works

A cron fires once a day. The duck advances one stage on `state.json`, or, after its rest, sets out on a new route.
On about half of walking days it drafts a small entry (≤20 words, no "I",
present tense, no exclamation marks) and saves it to `entries/`. Then
`feed.json` rebuilds, the OG card re-renders, the commit goes out as
`the duck walks`, and the duck is silent again.

## house rules

- no "I", "me", "my", "we"
- ≤20 words per entry
- present tense
- no exclamation marks
- no numbers in prose
- concrete nouns over abstractions — stones, bells, rain, not *presence* or *journey*
- never advice, never a conclusion, never a lesson
- glyph from a palette of 27 (child-mode, fool-mode, sage-mode)

A linter enforces the hard rules. A bad draft never reaches the feed —
the duck goes silent instead.

## the routes

The duck walked the Shikoku 88 first (~1,200 km, finished at Kōya-san on
2026-07-29). After each pilgrimage it rests one lunar cycle, then sets out
on the new moon along a route it chooses itself from
[open-pilgrimages](https://github.com/walktalkmeditate/open-pilgrimages):
somewhere it has not walked, open in that season, nearest to where it stands.
New routes added there are found on their own.

See [`CLAUDE.md`](./CLAUDE.md) for the full playbook (voice, checklist, flow).

---

*The duck has no name. The duck is not explained.*
