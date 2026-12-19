import 'server-only';
import type { InvitationView, EventDetail, TodayCard, VenueCard } from '@/lib/types';
import { store, permittedEvents, isDemo, type Invitation, type EventDef } from './store';
import { dayLabel, eventSpan, rowWhen, timeLine, datesLine, currentOrNext } from './schedule';
import { googleCalendarUrl } from './ics';
import { countdownTarget, loadFull, planVisit, type Place } from './content';
import places from '../../content/places.json';

export { countdownTarget };

// Draft opening lines, pending Rutu and Malav's approval (sign-off SO-HOSTS).
const WELCOME_GROUP = 'We invite you all to celebrate our wedding with us.';
const WELCOME_SOLO = 'We invite you to celebrate our wedding with us. It would mean so much to have you there.';

// Google Maps links to each venue's own listing (place ID), with the name and address as the query.
const placeParam = (key: string, id?: string) => (id ? `&${key}=${encodeURIComponent(id)}` : '');
const directions = (e: EventDef) =>
  e.venue ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(e.venue.map)}${placeParam('destination_place_id', e.venue.placeId)}` : null;
const mapsLink = (v: NonNullable<EventDef['venue']>) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v.map)}${placeParam('query_place_id', v.placeId)}`;

// Each distinct venue once, in time order, with only this guest's functions there.
// A function whose venue is still to be announced adds nothing here.
export function venuesFor(events: EventDef[]): VenueCard[] {
  const out = new Map<string, VenueCard>();
  for (const e of events) {
    if (!e.venue) continue;
    const card = out.get(e.venue.name) ?? { name: e.venue.name, address: e.venue.address, confirmed: e.venue.confirmed, maps: mapsLink(e.venue), events: [] };
    card.events.push(e.name);
    out.set(e.venue.name, card);
  }
  return [...out.values()];
}

// The name used in personal lines: the salutation without "Dear " and its closing comma.
const nameOf = (salutation: string) => salutation.replace(/^dear\s+/i, '').replace(/,\s*$/, '').trim();

function detail(e: EventDef, tz: string): EventDetail {
  const { start } = eventSpan(e, tz);
  return {
    code: e.code,
    name: e.name,
    when: rowWhen(e, tz),
    dateLine: dayLabel(start, tz, true),
    timeLine: timeLine(e, tz),
    venue: e.venue ? { name: e.venue.name, address: e.venue.address, confirmed: e.venue.confirmed, directions: directions(e) as string } : null,
    about: e.about,
    calendar: { ics: `/api/calendar/${e.code}.ics`, google: googleCalendarUrl(e, tz) },
    changed: e.changed ?? null,
  };
}

// Everything here is derived from the validated invitation: only its granted events,
// its verbatim salutation and note. Counts, categories and other functions never appear.
export function buildView(inv: Invitation, now = new Date()): InvitationView {
  const s = store();
  const events = permittedEvents(inv).sort((a, b) => a.start.localeCompare(b.start));
  const soon = currentOrNext(events, s.timeZone, now);
  const today: TodayCard | null = soon
    ? { state: soon.state, name: soon.event.name, timeLine: rowWhen(soon.event, s.timeZone), directions: directions(soon.event) }
    : null;
  const full = inv.experience === 'full';
  return {
    ok: true,
    experience: full ? 'full' : 'invite',
    name: nameOf(inv.salutation),
    salutation: inv.salutation,
    welcome: inv.partySize > 1 ? WELCOME_GROUP : WELCOME_SOLO,
    note: inv.note.trim() || null,
    whenWhere: datesLine(events, s.timeZone, s.city),
    events: events.map(e => detail(e, s.timeZone)),
    venues: venuesFor(events),
    today,
    full: full ? loadFull(events, s.timeZone, now) : null,
    visit: inv.visiting === true ? planVisit(events, s.timeZone, places.items as Place[]) : null,
    sample: isDemo(),
  };
}
