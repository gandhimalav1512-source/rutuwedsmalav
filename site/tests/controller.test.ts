import { describe, it, expect } from 'vitest';
import { initialState, newLink, revalidate, settle } from '@/app/i/controller';
import type { InvitationView } from '@/lib/types';

const view = (salutation: string): InvitationView => ({
  ok: true, experience: 'invite', name: salutation.replace(/^Dear |,$/g, ''), salutation, welcome: 'We invite you all to celebrate our wedding with us.', note: null,
  whenWhere: '16–18 February 2027 · Ahmedabad', events: [], venues: [], today: null, full: null, visit: null, sample: true,
});

describe('invitation page state', () => {
  it('T-NEW-LINK-CLEARS-PREVIOUS-PARTY: a new link, even an invalid one, clears the previous party before rendering', () => {
    let s = settle(newLink(initialState(null)), 1, view('Dear Mehta family,'));
    expect(s.phase).toBe('ready');
    expect(s.view?.salutation).toBe('Dear Mehta family,');

    // A second link opens on the same phone: the first party is gone before any answer arrives.
    const firstSeq = s.seq;
    s = newLink(s);
    expect(s.view).toBeNull();
    expect(s.phase).toBe('waiting');

    // A late answer for the first link must not bring that party back.
    const late = settle(s, firstSeq, view('Dear Mehta family,'));
    expect(late.view).toBeNull();

    // The new link turns out to be invalid: still nothing from the first party.
    s = settle(s, s.seq, { ok: false, reason: 'invalid' });
    expect(s.phase).toBe('invalid');
    expect(s.view).toBeNull();

    // Losing the network while opening a new link shows retry, never the old party.
    let t = settle(newLink(initialState(view('Dear Mehta family,'))), 1, 'offline');
    expect(t.phase).toBe('offline');
    expect(t.view).toBeNull();

    // A revalidation of the same party that fails offline keeps what was already shown.
    t = revalidate(initialState(view('Dear Mira,')));
    t = settle(t, t.seq, 'offline');
    expect(t.view?.salutation).toBe('Dear Mira,');
  });
});
