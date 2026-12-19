import 'server-only';
import type { EventDef } from './store';
import { eventSpan } from './schedule';

// RFC 5545 calendar file. Times are written as venue wall-clock time with a TZID and a
// matching VTIMEZONE, so Apple, Google and Outlook all show the same moment.

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

function fold(line: string): string {
  const bytes = Buffer.from(line, 'utf8');
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let cur = '';
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch, 'utf8') > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = ch;
    } else cur += ch;
  }
  out.push(cur);
  return out.join('\r\n ');
}

function wall(d: Date, tz: string): string {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(d);
  const g = (t: string) => p.find(x => x.type === t)?.value ?? '00';
  return `${g('year')}${g('month')}${g('day')}T${g('hour')}${g('minute')}${g('second')}`;
}

const utcStamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

function offset(tz: string, at: Date): string {
  const local = wall(at, tz);
  const asUtc = Date.UTC(+local.slice(0, 4), +local.slice(4, 6) - 1, +local.slice(6, 8), +local.slice(9, 11), +local.slice(11, 13));
  const mins = Math.round((asUtc - Math.floor(at.getTime() / 60000) * 60000) / 60000);
  const sign = mins >= 0 ? '+' : '-';
  const a = Math.abs(mins);
  return `${sign}${String(Math.floor(a / 60)).padStart(2, '0')}${String(a % 60).padStart(2, '0')}`;
}

function vtimezone(tz: string, year: number): string[] {
  const jan = offset(tz, new Date(Date.UTC(year, 0, 15)));
  const jul = offset(tz, new Date(Date.UTC(year, 6, 15)));
  if (jan !== jul) throw new Error(`${tz} observes daylight saving; add its rules before issuing calendar files`);
  return ['BEGIN:VTIMEZONE', `TZID:${tz}`, 'BEGIN:STANDARD', 'DTSTART:19700101T000000', `TZOFFSETFROM:${jan}`, `TZOFFSETTO:${jan}`, 'END:STANDARD', 'END:VTIMEZONE'];
}

export const CALENDAR_NOTE = 'Calendar copies do not update themselves. If anything changes, your invitation link will show it.';

export function buildIcs(events: EventDef[], tz: string, now = new Date()): string {
  const year = events.length ? Number(events[0].start.slice(0, 4)) : now.getUTCFullYear();
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//rutuwedsmalav.com//Invitation//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...vtimezone(tz, year)];
  for (const e of events) {
    const { start, end } = eventSpan(e, tz);
    const where = e.venue ? `${e.venue.name}, ${e.venue.address}` : '';
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.code}-${year}@rutuwedsmalav.com`,
      `DTSTAMP:${utcStamp(now)}`,
      `DTSTART;TZID=${tz}:${wall(start, tz)}`,
      `DTEND;TZID=${tz}:${wall(end, tz)}`,
      `SUMMARY:${esc(`${e.name} · Rutu & Malav`)}`,
      ...(where ? [`LOCATION:${esc(where)}`] : []),
      `DESCRIPTION:${esc([e.about, CALENDAR_NOTE].filter(Boolean).join('\n\n'))}`,
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

// Google Calendar option, using UTC instants plus the venue zone for display.
export function googleCalendarUrl(e: EventDef, tz: string): string {
  const { start, end } = eventSpan(e, tz);
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${e.name} · Rutu & Malav`,
    dates: `${utcStamp(start)}/${utcStamp(end)}`,
    ctz: tz,
    details: [e.about, CALENDAR_NOTE].filter(Boolean).join('\n\n'),
  });
  if (e.venue) q.set('location', `${e.venue.name}, ${e.venue.address}`);
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}
