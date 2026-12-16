import { WALK_URL, type FollowItem } from "./follow.ts";

/** The day the duck began walking; the `updated` date of a feed that has no items yet. */
const DUCK_BEGAN = "2026-04-22";

export interface AtomFeed {
  id: string;
  selfUrl: string;
  items: FollowItem[];
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function timestamp(isoDate: string): string {
  return `${isoDate}T00:00:00Z`;
}

function contentHtml(paragraphs: string[]): string {
  return paragraphs.map((p) => `<p>${escapeXml(p)}</p>`).join("");
}

function entryXml(item: FollowItem): string {
  return [
    "  <entry>",
    `    <id>${escapeXml(item.id)}</id>`,
    `    <title>${escapeXml(item.title)}</title>`,
    `    <updated>${timestamp(item.date)}</updated>`,
    `    <link rel="alternate" href="${escapeXml(item.link)}"/>`,
    `    <content type="html">${escapeXml(contentHtml(item.paragraphs))}</content>`,
    "  </entry>",
  ].join("\n");
}

export function toAtom(feed: AtomFeed): string {
  const newest = feed.items.reduce((max, i) => (i.date > max ? i.date : max), DUCK_BEGAN);
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    `  <id>${escapeXml(feed.id)}</id>`,
    "  <title>duck tabi</title>",
    "  <author><name>duck tabi</name></author>",
    `  <link rel="alternate" href="${WALK_URL}"/>`,
    `  <link rel="self" href="${escapeXml(feed.selfUrl)}"/>`,
    `  <updated>${timestamp(newest)}</updated>`,
    ...feed.items.map(entryXml),
    "</feed>",
    "",
  ].join("\n");
}
