import 'server-only';
import type { FullContent, StoryArt, StoryCard, VisitDay, VisitPlan, VisitSlot } from '@/lib/types';
import type { EventDef } from './store';
import { clock, eventSpan, localDate, zonedToUtc } from './schedule';
import story from '../../content/story.json';
import guide from '../../content/guide.json';

type StoryItem = { status: string; label: string; heading: string; text: string; art: StoryArt };
type GuideItem = { status: string; kind: 'phrase' | 'rule'; gu?: string; say?: string; means?: string; title?: string; text?: string };
export type Place = { status: string; name: string; area: string; slots: string[]; text: string };

const mapsSearch = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

function dayParts(d: Date, tz: string) {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).formatToParts(d);
  const g = (t: string) => p.find(x => x.type === t)?.value ?? '';
  return { weekday: g('weekday'), day: g('day'), month: g('month'), year: g('year') };
}

// The next function that has not started yet, as local time with its offset ("2027-02-17T19:30:00+05:30").
export function countdownTarget(events: EventDef[], tz: string, now: Date): string | null {
  const next = events
    .map(e => ({ e, start: eventSpan(e, tz).start }))
    .filter(x => x.start.getTime() > now.getTime())
    .sort((a, b) => a.start.getTime() - b.start.getTime())[0];
  if (!next) return null;
  const off = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' })
    .formatToParts(next.start).find(x => x.type === 'timeZoneName')?.value.replace('GMT', '') || '+00:00';
  return `${next.e.start}:00${off === '' ? '+00:00' : off}`;
}

export function loadFull(events: EventDef[], tz: string, now: Date): FullContent {
  const starts = events.map(e => eventSpan(e, tz).start);
  const days = [...new Set(starts.map(d => String(Number(dayParts(d, tz).day))))];
  const months = [...new Set(starts.map(d => new Intl.DateTimeFormat('en-GB', { timeZone: tz, month: 'long', year: 'numeric' }).format(d)))];
  const items = story.items as StoryItem[];
  const g = guide.items as GuideItem[];
  return {
    days,
    month: months.join(' – '),
    countdownTo: countdownTarget(events, tz, now),
    story: items.map((it): StoryCard => ({ label: it.label, heading: it.heading, text: it.text, art: it.art, placeholder: it.status === 'fixture' })),
    guide: {
      phrases: g.filter(x => x.kind === 'phrase').map(x => ({ gu: x.gu!, say: x.say!, means: x.means! })),
      rules: g.filter(x => x.kind === 'rule').map(x => ({ title: x.title!, text: x.text! })),
    },
  };
}

// Free time is looked for in three windows of the day; a window is free when none of that
// day's functions (open-ended ones count four hours) overlaps it.
const WINDOWS: Record<VisitSlot, [string, string]> = { Morning: ['08:00', '11:00'], Afternoon: ['14:00', '17:00'], Evening: ['19:00', '23:00'] };
// A full free day gets a morning and an evening; otherwise the first two free windows in this order.
const PRIORITY: VisitSlot[] = ['Morning', 'Evening', 'Afternoon'];
const ORDER: VisitSlot[] = ['Morning', 'Afternoon', 'Evening'];

export function planVisit(events: EventDef[], tz: string, places: Place[]): VisitPlan {
  if (!events.length) return { days: [] };
  const spans = events.map(e => ({ e, ...eventSpan(e, tz) })).sort((a, b) => a.start.getTime() - b.start.getTime());
  const first = localDate(spans[0].start, tz), last = localDate(spans.at(-1)!.start, tz);
  const used = new Set<string>();
  const days: VisitDay[] = [];
  for (let date = first; date <= last; date = nextDate(date)) {
    const today = spans.filter(s => localDate(s.start, tz) === date);
    const free = ORDER.filter(slot => {
      const [a, b] = WINDOWS[slot].map(t => zonedToUtc(`${date}T${t}`, tz).getTime());
      return !today.some(s => s.start.getTime() < b && s.end.getTime() > a);
    });
    const chosen = PRIORITY.filter(s => free.includes(s)).slice(0, 2).sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y));
    const picks = [];
    for (const slot of chosen) {
      const p = places.find(x => x.slots.includes(slot) && !used.has(x.name));
      if (!p) continue;
      used.add(p.name);
      picks.push({ slot, name: p.name, area: p.area, text: p.text, maps: mapsSearch(`${p.name}, ${p.area.split(',')[0]}, Ahmedabad`) });
    }
    const d = dayParts(zonedToUtc(`${date}T12:00`, tz), tz);
    days.push({
      date,
      label: `${d.weekday} ${d.day} ${d.month}`,
      anchors: today.map(s => `${clock(s.start, tz)} · ${s.e.name}`),
      places: picks,
    });
  }
  return { days };
}

function nextDate(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

