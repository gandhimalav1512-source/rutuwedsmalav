import { describe, it, expect, beforeEach } from 'vitest';
import { buildIcs, googleCalendarUrl } from '@/server/ics';
import { eventSpan, currentOrNext, timeLine, rowWhen, OPEN_ENDED_HOURS } from '@/server/schedule';
import { exchange, calendarFile } from '@/server/handlers';
import { store, type EventDef } from '@/server/store';
import { freshStore, request, cookieFrom } from './helpers';

const TZ = 'Asia/Kolkata';
const event = (code: string) => store().events.find(e => e.code === code) as EventDef;

let secrets: Record<string, string>;
beforeEach(() => { secrets = freshStore(); });

describe('calendar files and times', () => {
  it('T-ICS-TIMEZONE: calendar files carry the venue time zone and only permitted events', async () => {
    const ics = buildIcs([event('wedding')], TZ, new Date('2026-12-01T00:00:00Z'));
    expect(ics).toContain('BEGIN:VTIMEZONE\r\nTZID:Asia/Kolkata');
    expect(ics).toContain('TZOFFSETTO:+0530');
    expect(ics).toContain('DTSTART;TZID=Asia/Kolkata:20270218T160000');
    expect(ics).toContain(`DTEND;TZID=Asia/Kolkata:20270218T${String(16 + OPEN_ENDED_HOURS).padStart(2, '0')}0000`);
    expect(ics).toContain('LOCATION:Evara Greens\\, ');
    expect(ics.split('\r\n').every(l => Buffer.byteLength(l, 'utf8') <= 75)).toBe(true);

    // Google gets the same instant in UTC: 4 pm in Ahmedabad is 10:30 UTC.
    const g = new URL(googleCalendarUrl(event('wedding'), TZ));
    expect(g.searchParams.get('dates')).toBe('20270218T103000Z/20270218T143000Z');
    expect(g.searchParams.get('ctz')).toBe(TZ);

    // RM004 is invited to the Sangeet and Wedding only.
    const res = await exchange(request('/api/session', { body: { secret: secrets.RM004 } }));
    const cookie = cookieFrom(res);
    const ok = calendarFile(request('/api/calendar/sangeet.ics', { method: 'GET', cookie }), 'sangeet.ics');
    expect(ok.status).toBe(200);
    expect(ok.headers.get('content-type')).toMatch(/text\/calendar/);
    expect(ok.headers.get('cache-control')).toMatch(/no-store/);
    expect(await ok.text()).toContain('DTSTART;TZID=Asia/Kolkata:20270217T193000');
    for (const denied of ['reception.ics', 'mehndi.ics', '../wedding.ics', 'wedding.txt']) {
      expect(calendarFile(request(`/api/calendar/${denied}`, { method: 'GET', cookie }), denied).status, denied).toBe(404);
    }
    // No session, no file.
    expect(calendarFile(request('/api/calendar/wedding.ics', { method: 'GET' }), 'wedding.ics').status).toBe(404);
  });

  it('a forwarded calendar link explains how to get the entry, and still gives nothing away', async () => {
    const res = calendarFile(request('/api/calendar/wedding.ics', { method: 'GET' }), 'wedding.ics');
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toMatch(/text\/html/);
    const page = await res.text();
    expect(page).toContain('Calendar entries open only from your own invitation link.');
    for (const w of ['Wedding', 'Evara', 'February', 'Sangeet']) expect(page).not.toContain(w);
    // A file this guest may not see reads exactly like one that does not exist.
    const other = calendarFile(request('/api/calendar/nothing.ics', { method: 'GET' }), 'nothing.ics');
    expect(await other.text()).toBe(page);
  });

  it('T-MIDNIGHT-CROSSING: events that run past midnight are handled in the venue time zone', () => {
    // End times are stored as local times; an end on the clock before the start means the next day.
    const crossing: EventDef = { code: 'late', name: 'Late', start: '2027-02-17T22:00', end: '2027-02-17T01:30', venue: null, about: null };
    const span = eventSpan(crossing, TZ);
    expect(span.start.toISOString()).toBe('2027-02-17T16:30:00.000Z');
    expect(span.end.toISOString()).toBe('2027-02-17T20:00:00.000Z');
    expect(timeLine(crossing, TZ)).toBe('10 pm to 1:30 am');
    expect(rowWhen(crossing, TZ)).toBe('Wednesday 17 February, 10 pm to 1:30 am');

    const ics = buildIcs([crossing], TZ, new Date('2026-12-01T00:00:00Z'));
    expect(ics).toContain('DTSTART;TZID=Asia/Kolkata:20270217T220000');
    expect(ics).toContain('DTEND;TZID=Asia/Kolkata:20270218T013000');

    // An open-ended 9:30 pm start runs into the next day too.
    const open: EventDef = { ...crossing, start: '2027-02-17T21:30', end: null };
    expect(buildIcs([open], TZ)).toContain('DTEND;TZID=Asia/Kolkata:20270218T013000');

    // At 12:45 am on the 18th in Ahmedabad (19:15 UTC on the 17th) the late event is still on.
    const at = new Date('2027-02-17T19:15:00Z');
    expect(currentOrNext([crossing, event('wedding')], TZ, at)).toEqual({ event: crossing, state: 'now' });
    // After it ends, the wedding is next.
    expect(currentOrNext([crossing, event('wedding')], TZ, new Date('2027-02-17T21:00:00Z'))?.event.code).toBe('wedding');
    // Before the celebration starts there is no "on the day" card.
    expect(currentOrNext([crossing], TZ, new Date('2027-02-10T00:00:00Z'))).toBeNull();
  });
});
