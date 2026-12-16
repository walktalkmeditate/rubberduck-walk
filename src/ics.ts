import type { AlmanacEvent } from "./almanac.ts";

const MAX_OCTETS = 75;

function escapeText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** RFC 5545 line folding: at most 75 octets per line, continuation lines start with a space. */
function fold(line: string): string[] {
  const out: string[] = [];
  let current = "";
  let currentOctets = 0;
  for (const char of line) {
    const octets = Buffer.byteLength(char, "utf8");
    const limit = out.length === 0 ? MAX_OCTETS : MAX_OCTETS - 1;
    if (currentOctets + octets > limit) {
      out.push(current);
      current = "";
      currentOctets = 0;
    }
    current += char;
    currentOctets += octets;
  }
  out.push(current);
  return out.map((part, i) => (i === 0 ? part : ` ${part}`));
}

function compactDate(iso: string): string {
  return iso.replace(/-/g, "");
}

function eventLines(event: AlmanacEvent): string[] {
  return [
    "BEGIN:VEVENT",
    `UID:${event.uid}`,
    `DTSTAMP:${compactDate(event.stamp)}T000000Z`,
    `DTSTART;VALUE=DATE:${compactDate(event.start)}`,
    `DTEND;VALUE=DATE:${compactDate(event.endExclusive)}`,
    `SUMMARY:${escapeText(event.summary)}`,
    "TRANSP:TRANSPARENT",
    "END:VEVENT",
  ];
}

export function toIcs(events: AlmanacEvent[]): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//pilgrimapp.org//duck tabi almanac//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:duck tabi",
    ...events.flatMap(eventLines),
    "END:VCALENDAR",
  ];
  return lines.flatMap(fold).join("\r\n") + "\r\n";
}
