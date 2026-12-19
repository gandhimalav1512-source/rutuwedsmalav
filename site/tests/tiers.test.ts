import { describe, it, expect, beforeEach } from 'vitest';
import { exchange } from '@/server/handlers';
import { store, permittedEvents } from '@/server/store';
import { venuesFor, countdownTarget } from '@/server/view';
import { planVisit } from '@/server/content';
import places from '../content/places.json';
import story from '../content/story.json';
import { freshStore, request } from './helpers';

let secrets: Record<string, string>;
beforeEach(() => { secrets = freshStore(); });

async function open(id: string) {
  const res = await exchange(request('/api/session', { body: { secret: secrets[id] } }));
  const text = await res.text();
  return { text, view: JSON.parse(text) };
}

const inv = (id: string) => store().invitations.get(id)!;
const at = (iso: string) => new Date(iso);

describe('the opening line', () => {
  it('is the same for every guest, whether one person, a couple or a family', async () => {
    for (const id of ['RM001', 'RM002', 'RM003', 'RM004']) {
      const { view } = await open(id);
      expect(view.welcome, id).toBe('We are pleased to invite you to the wedding of');
    }
  });
});

describe('two tiers, decided on the server', () => {
  it('T-TIER-INVITE-ONLY: an invite-only response holds no story, guide or countdown', async () => {
    const { text, view } = await open('RM003');
    expect(view.experience).toBe('invite');
    expect(view.full).toBeNull();
    for (const k of ['"story"', '"guide"', '"countdownTo"', '"month"']) expect(text, `invite-only response carries ${k}`).not.toContain(k);
    for (const item of story.items) expect(text).not.toContain(item.heading);
  });

  it('T-TIER-FULL: a full response holds the story, guide and countdown', async () => {
    const { view } = await open('RM001');
    expect(view.experience).toBe('full');
    expect(view.name).toBe('Mehta family');
    expect(view.full.days).toEqual(['16', '17', '18']);
    expect(view.full.month).toBe('February 2027');
    expect(view.full.story.length).toBeGreaterThanOrEqual(4);
    expect(view.full.story.length).toBeLessThanOrEqual(5);
    expect(view.full.story.at(-1).art).toBe('cereus');
    expect(view.full.guide.phrases.length).toBeGreaterThan(0);
    expect(typeof view.full.countdownTo === 'string' || view.full.countdownTo === null).toBe(true);
  });
});

describe('venues and countdown', () => {
  it('lists each venue once with only that guest\'s functions, and leaves out a venue still to be announced', () => {
    const v = venuesFor(permittedEvents(inv('RM004')));
    expect(v).toHaveLength(1);
    expect(v[0].name).toBe('Evara Greens');
    expect(v[0].events).toEqual(['Wedding']);
    expect(v[0].maps.startsWith('https://www.google.com/maps/search/?api=1&query=')).toBe(true);
  });

  it('counts down to the next function that has not started, and stops after the last one', () => {
    const events = permittedEvents(inv('RM001'));
    expect(countdownTarget(events, 'Asia/Kolkata', at('2027-02-17T12:00:00+05:30'))).toBe('2027-02-17T19:30:00+05:30');
    expect(countdownTarget(events, 'Asia/Kolkata', at('2027-02-19T00:00:00+05:30'))).toBeNull();
  });
});

describe('your days in Ahmedabad', () => {
  it('T-VISIT-ONLY-IF-VISITING: a guest not coming from outside gets no places plan, a visiting guest gets one that fits around their functions', async () => {
    const mira = await open('RM002');
    expect(mira.view.visit).toBeNull();
    expect(mira.text).not.toContain('"places"');

    const { view } = await open('RM001');
    const days = view.visit.days as { label: string; places: { slot: string; name: string }[] }[];
    expect(days.map(d => d.label)).toEqual(['Tue 16 Feb', 'Wed 17 Feb', 'Thu 18 Feb']);
    const slots = (i: number) => days[i].places.map(p => p.slot);
    expect(slots(0)).not.toContain('Evening');
    expect(slots(1)).not.toContain('Evening');
    expect(slots(2)).not.toContain('Afternoon');
    expect(slots(2)).not.toContain('Evening');
    const names = days.flatMap(d => d.places.map(p => p.name));
    expect(new Set(names).size).toBe(names.length);
    for (const d of days) expect(d.places.length).toBeLessThanOrEqual(2);
  });

  it('fills a free day between two functions, and links every place to Google Maps', () => {
    const plan = planVisit(permittedEvents(inv('RM003')), 'Asia/Kolkata', places.items);
    expect(plan.days.map(d => d.label)).toEqual(['Tue 16 Feb', 'Wed 17 Feb', 'Thu 18 Feb']);
    expect(plan.days[1].anchors).toEqual([]);
    expect(plan.days[1].places.length).toBe(2);
    for (const d of plan.days) for (const p of d.places) expect(p.maps.startsWith('https://www.google.com/maps/search/?api=1&query=')).toBe(true);
  });
});
