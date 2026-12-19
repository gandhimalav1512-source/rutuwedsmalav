import { describe, it, expect, beforeEach } from 'vitest';
import { exchange } from '@/server/handlers';
import { cardLines, cardHeight, saveTarget } from '@/app/i/saveImage';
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

  it('uses the share sheet only on iPhone and iPad (where it offers Save Image), and downloads everywhere else', () => {
    const iphone = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15', maxTouchPoints: 5, platform: 'iPhone' };
    const ipad = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15', maxTouchPoints: 5, platform: 'MacIntel' };
    const android = { userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36', maxTouchPoints: 5, platform: 'Linux armv81' };
    const windows = { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36', maxTouchPoints: 0, platform: 'Win32' };
    const can = { canShare: () => true };
    expect(saveTarget({ ...iphone, ...can }, file)).toBe('share');
    expect(saveTarget({ ...ipad, ...can }, file)).toBe('share');
    expect(saveTarget({ ...android, ...can }, file)).toBe('download');
    expect(saveTarget({ ...windows, ...can }, file)).toBe('download');
    expect(saveTarget({ ...iphone, canShare: () => false }, file)).toBe('download');
    expect(saveTarget({ ...iphone, canShare: () => { throw new Error('no'); } }, file)).toBe('download');
    expect(saveTarget(null, file)).toBe('download');
    expect(saveTarget({}, file)).toBe('download');
  });

  it('grows the picture instead of shrinking its words: four functions and a long greeting keep full-size type', () => {
    expect(cardHeight({ salutationLines: 1, welcomeLines: 1, whenWhereLines: 1, events: 1 })).toBe(1350);
    const four = cardHeight({ salutationLines: 1, welcomeLines: 1, whenWhereLines: 1, events: 4 });
    const fourLong = cardHeight({ salutationLines: 4, welcomeLines: 1, whenWhereLines: 1, events: 4 });
    expect(four).toBeGreaterThan(1350);
    expect(fourLong).toBe(four + 3 * 66);
  });
});
