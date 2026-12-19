import 'server-only';
import type { EventDef } from './store';

// All times are wall-clock times at the venue, in the venue's IANA time zone.
// Open-ended events ("7:30 pm onwards") get a 4-hour slot only for calendars and "on the day".
export const OPEN_ENDED_HOURS = 4;

function offsetMinutes(utc: Date, tz: string): number {
  const p = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(utc);
  const n = (t: string) => Number(p.find(x => x.type === t)?.value);
  return (Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second')) - utc.getTime()) / 60000;
}

export function zonedToUtc(local: string, tz: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) throw new Error(`bad local time ${local}`);
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  let utc = guess - offsetMinutes(new Date(guess), tz) * 60000;
  const second = guess - offsetMinutes(new Date(utc), tz) * 60000;
  if (second !== utc) utc = second;
  return new Date(utc);
}

export function eventSpan(e: EventDef, tz: string): { start: Date; end: Date; openEnded: boolean } {
  const start = zonedToUtc(e.start, tz);
  const end = e.end ? zonedToUtc(e.end, tz) : new Date(start.getTime() + OPEN_ENDED_HOURS * 3600000);
  // An end before the start means the event runs past midnight into the next day.
  const fixedEnd = end <= start ? new Date(end.getTime() + 24 * 3600000) : end;
  return { start, end: fixedEnd, openEnded: !e.end };
}

function parts(d: Date, tz: string) {
  const p = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz, hourCycle: 'h23', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).formatToParts(d);
  const g = (t: string) => p.find(x => x.type === t)?.value ?? '';
  return { weekday: g('weekday'), day: Number(g('day')), month: g('month'), year: Number(g('year')), hour: Number(g('hour')), minute: Number(g('minute')) };
}

export function localDate(d: Date, tz: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

export function clock(d: Date, tz: string): string {
  const { hour, minute } = parts(d, tz);
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const suffix = hour < 12 ? 'am' : 'pm';
  return minute === 0 ? `${h12} ${suffix}` : `${h12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

export function dayLabel(d: Date, tz: string, withYear = false): string {
  const p = parts(d, tz);
  return `${p.weekday} ${p.day} ${p.month}${withYear ? ` ${p.year}` : ''}`;
}

export function timeLine(e: EventDef, tz: string): string {
  const { start, end, openEnded } = eventSpan(e, tz);
  return openEnded ? `${clock(start, tz)} onwards` : `${clock(start, tz)} to ${clock(end, tz)}`;
}

export function rowWhen(e: EventDef, tz: string): string {
  return `${dayLabel(eventSpan(e, tz).start, tz)}, ${timeLine(e, tz)}`;
}

// "Thursday 18 February 2027 · Ahmedabad", "17–18 February 2027 · Ahmedabad", "16 & 18 February 2027 · Ahmedabad"
export function datesLine(events: EventDef[], tz: string, city: string): string {
  const days = [...new Map(events.map(e => {
    const p = parts(eventSpan(e, tz).start, tz);
    return [`${p.year}-${p.month}-${p.day}`, p] as const;
  })).values()];
  if (!days.length) return city;
  if (days.length === 1) return `${days[0].weekday} ${days[0].day} ${days[0].month} ${days[0].year} · ${city}`;
  const sameMonth = days.every(d => d.month === days[0].month && d.year === days[0].year);
  const consecutive = days.every((d, i) => i === 0 || d.day === days[i - 1].day + 1);
  const last = days[days.length - 1];
  if (sameMonth && consecutive) return `${days[0].day}–${last.day} ${last.month} ${last.year} · ${city}`;
  if (sameMonth) return `${days.slice(0, -1).map(d => d.day).join(', ')} & ${last.day} ${last.month} ${last.year} · ${city}`;
  return `${days.map(d => `${d.day} ${d.month}`).join(', ')} ${last.year} · ${city}`;
}

// On the day: the event happening now, or the next one, but only during the celebration
// (from midnight before the first event until the last one ends). Uses absolute instants,
// so an event that crosses midnight at the venue stays "now" until it really ends.
export function currentOrNext(events: EventDef[], tz: string, now: Date): { event: EventDef; state: 'now' | 'next' } | null {
  const spans = events.map(e => ({ e, ...eventSpan(e, tz) })).sort((a, b) => a.start.getTime() - b.start.getTime());
  if (!spans.length) return null;
  const dayStart = zonedToUtc(`${localDate(spans[0].start, tz)}T00:00`, tz);
  const lastEnd = Math.max(...spans.map(s => s.end.getTime()));
  const t = now.getTime();
  if (t < dayStart.getTime() || t > lastEnd) return null;
  const current = spans.find(s => t >= s.start.getTime() && t < s.end.getTime());
  if (current) return { event: current.e, state: 'now' };
  const next = spans.find(s => s.start.getTime() > t);
  return next ? { event: next.e, state: 'next' } : null;
}
