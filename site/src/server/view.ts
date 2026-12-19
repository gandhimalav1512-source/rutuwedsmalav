import 'server-only';
import type { InvitationView, EventDetail, TodayCard } from '@/lib/types';
import { store, permittedEvents, isDemo, type Invitation, type EventDef } from './store';
import { dayLabel, eventSpan, rowWhen, timeLine, datesLine, currentOrNext } from './schedule';
import { googleCalendarUrl } from './ics';

// Draft opening lines, pending Rutu and Malav's approval (sign-off SO-HOSTS).
const WELCOME_GROUP = 'We invite you all to celebrate our wedding with us.';
const WELCOME_SOLO = 'We invite you to celebrate our wedding with us. It would mean so much to have you there.';

const directions = (e: EventDef) =>
  e.venue ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(e.venue.map)}` : null;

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
  return {
    ok: true,
    salutation: inv.salutation,
    welcome: inv.partySize > 1 ? WELCOME_GROUP : WELCOME_SOLO,
    note: inv.note.trim() || null,
    whenWhere: datesLine(events, s.timeZone, s.city),
    events: events.map(e => detail(e, s.timeZone)),
    single: events.length === 1 ? `View ${events[0].name.toLowerCase()} details` : null,
    today,
    sample: isDemo(),
  };
}
