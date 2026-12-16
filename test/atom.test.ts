import { test } from "node:test";
import assert from "node:assert/strict";
import { toAtom } from "../src/atom.ts";
import type { FollowItem } from "../src/follow.ts";

const FEED = {
  id: "tag:pilgrimapp.org,2026:walk/feed",
  selfUrl: "https://cdn.jsdelivr.net/gh/walktalkmeditate/rubberduck-walk@main/feed.xml",
};

const items: FollowItem[] = [
  {
    id: "tag:pilgrimapp.org,2026:walk/2026-12-16/threshold",
    date: "2026-12-16",
    title: "⛩️ Kumano Nachi Taisha",
    link: "https://pilgrimapp.org/walk",
    paragraphs: ["White water falls behind the red pagoda."],
  },
  {
    id: "tag:pilgrimapp.org,2026:walk/2026-12-12/offering",
    date: "2026-12-12",
    title: "🪨 Rocks & <things>",
    link: "https://pilgrimapp.org/walk",
    paragraphs: ["A \"stone\" & a <door>.", "Second paragraph."],
  },
];

test("toAtom writes a feed with id, title, author, links and newest updated date", () => {
  const xml = toAtom({ ...FEED, items });
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">'));
  assert.ok(xml.includes(`<id>${FEED.id}</id>`));
  assert.ok(xml.includes("<title>duck tabi</title>"));
  assert.ok(xml.includes("<author><name>duck tabi</name></author>"));
  assert.ok(xml.includes('<link rel="alternate" href="https://pilgrimapp.org/walk"/>'));
  assert.ok(xml.includes(`<link rel="self" href="${FEED.selfUrl}"/>`));
  assert.ok(xml.includes("<updated>2026-12-16T00:00:00Z</updated>"));
});

test("toAtom escapes titles and renders paragraphs as escaped html", () => {
  const xml = toAtom({ ...FEED, items });
  assert.ok(xml.includes("<title>🪨 Rocks &amp; &lt;things&gt;</title>"));
  assert.ok(
    xml.includes(
      '<content type="html">&lt;p&gt;A &amp;quot;stone&amp;quot; &amp;amp; a &amp;lt;door&amp;gt;.&lt;/p&gt;&lt;p&gt;Second paragraph.&lt;/p&gt;</content>',
    ),
  );
});

test("toAtom with no items is still a complete feed", () => {
  const xml = toAtom({ ...FEED, items: [] });
  assert.ok(xml.includes("<updated>"));
  assert.ok(xml.trimEnd().endsWith("</feed>"));
  assert.equal(xml.includes("<entry>"), false);
});

test("toAtom is byte-identical for the same input", () => {
  assert.equal(toAtom({ ...FEED, items }), toAtom({ ...FEED, items }));
});

test("toAtom output is well-formed: every opened element closes", () => {
  const xml = toAtom({ ...FEED, items });
  const stack: string[] = [];
  for (const m of xml.matchAll(/<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g)) {
    const [, closing, name, selfClosing] = m;
    if (selfClosing) continue;
    if (closing) assert.equal(stack.pop(), name);
    else stack.push(name);
  }
  assert.deepEqual(stack, []);
});
