import { describe, it, expect, beforeEach } from 'vitest';
import { exchange } from '@/server/handlers';
import { cardLines, saveTarget } from '@/app/i/saveImage';
import type { InvitationView } from '@/lib/types';
import { freshStore, request } from './helpers';

let secrets: Record<string, string>;
beforeEach(() => { secrets = freshStore(); });

async function view(id: string): Promise<InvitationView> {
  const res = await exchange(request('/api/session', { body: { secret: secrets[id] } }));
  return (await res.json()) as InvitationView;
}

const file = new File([new Uint8Array([137, 80, 78, 71])], 'rutu-malav-invitation.png', { type: 'image/png' });

describe('T-SAVE-IMAGE-PERMITTED: the saved invitation image holds only the guest\'s own functions, and saving works without a share sheet', () => {
  it('draws only the functions this guest is invited to', async () => {
    const lines = cardLines(await view('RM002'));
    expect(lines.events.map(e => e.name)).toEqual(['Wedding']);
    const text = JSON.stringify(lines);
    for (const other of ['Sangeet', 'Reception', 'Engagement', 'Mehndi', 'Mango', 'Primo']) expect(text).not.toContain(other);
    expect(lines.heading[0]).toBe('Dear Mira,');
    expect(lines.footnote).toBe('Saved copies do not update. Your invitation link always has the latest.');
  });

  it('reads like the opening screen: the guest, the invitation line, then the names', async () => {
    const lines = cardLines(await view('RM001'));
    expect(lines.heading).toEqual(['Dear Mehta family,', 'We are pleased to invite you to the wedding of', 'Rutu & Malav']);
  });

  it('says "to be announced" where a venue is not known yet', async () => {
    const lines = cardLines(await view('RM004'));
    expect(lines.events.map(e => e.name)).toEqual(['Sangeet', 'Wedding']);
    expect(lines.events[0].venue).toBe('Venue to be announced');
    expect(lines.events[1].venue).toBe('Evara Greens');
  });

  it('shares only where the browser can share files, and downloads everywhere else', () => {
    expect(saveTarget(null, file)).toBe('download');
    expect(saveTarget({}, file)).toBe('download');
    expect(saveTarget({ canShare: () => false }, file)).toBe('download');
    expect(saveTarget({ canShare: () => true }, file)).toBe('share');
    expect(saveTarget({ canShare: () => { throw new Error('no'); } }, file)).toBe('download');
  });
});
