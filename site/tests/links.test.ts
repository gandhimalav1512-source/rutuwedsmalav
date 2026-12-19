import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { exchange, currentView, calendarFile } from '@/server/handlers';
import { revokeLink, rotateLink, store } from '@/server/store';
import { newLinkSecret, digestSecret, isWellFormedSecret, SECRET_BYTES } from '@/server/links';
import { sessionInvitation, SESSION_TTL_MS } from '@/server/session';
import { freshStore, request, cookieFrom } from './helpers';

const LEAKS_FOR_RM002 = ['Sangeet', 'Reception', 'Engagement', 'Mehndi', 'Mango', 'Primo', 'Mehta', 'Anya', 'Shah', 'RM001', 'RM003', 'RM004'];

let secrets: Record<string, string>;
beforeEach(() => { secrets = freshStore(); });

async function open(id: string) {
  const res = await exchange(request('/api/session', { body: { secret: secrets[id] } }));
  return { res, body: await res.clone().text(), cookie: cookieFrom(res) };
}

describe('link exchange and party isolation', () => {
  it('T-RM002-ONLY-WEDDING: the solo guest sees only the Wedding in every response and calendar file', async () => {
    const { res, body, cookie } = await open('RM002');
    expect(res.status).toBe(200);
    const view = JSON.parse(body);
    expect(view.ok).toBe(true);
    expect(view.salutation).toBe('Dear Mira,');
    expect(view.events.map((e: { name: string }) => e.name)).toEqual(['Wedding']);
    expect(view.venues.map((v: { name: string }) => v.name)).toEqual(['Evara Greens']);
    for (const w of LEAKS_FOR_RM002) expect(body, `exchange leaks "${w}"`).not.toContain(w);

    const again = await currentView(request('/api/view', { cookie }));
    const againText = await again.text();
    for (const w of LEAKS_FOR_RM002) expect(againText, `revalidation leaks "${w}"`).not.toContain(w);

    const ics = calendarFile(request('/api/calendar/wedding.ics', { method: 'GET', cookie }), 'wedding.ics');
    expect(ics.status).toBe(200);
    const icsText = await ics.text();
    expect(icsText).toContain('Wedding');
    for (const w of LEAKS_FOR_RM002) expect(icsText, `calendar leaks "${w}"`).not.toContain(w);

    for (const other of ['sangeet.ics', 'reception.ics', 'mehndi.ics']) {
      const r = calendarFile(request(`/api/calendar/${other}`, { method: 'GET', cookie }), other);
      expect(r.status, other).toBe(404);
      const t = await r.text();
      for (const w of LEAKS_FOR_RM002) expect(t).not.toContain(w);
    }
  });

  it('T-REVOKED-LINK: a revoked link gets the gentle answer, no party data, and its session ends', async () => {
    const first = await open('RM003');
    expect(JSON.parse(first.body).ok).toBe(true);
    revokeLink('RM003');

    const { res, body } = await open('RM003');
    expect(res.status).toBe(200);
    expect(JSON.parse(body)).toEqual({ ok: false, reason: 'invalid' });
    expect(body).not.toContain('Anya');
    expect(res.headers.get('set-cookie')).toMatch(/Max-Age=0/);

    const old = await currentView(request('/api/view', { cookie: first.cookie }));
    expect(await old.json()).toEqual({ ok: false, reason: 'none' });
  });

  it('T-ROTATION-INVALIDATES-SESSIONS: reissuing a link ends the old link and its sessions immediately', async () => {
    const before = await open('RM001');
    expect(before.cookie).toBeTruthy();
    const fresh = rotateLink('RM001');
    expect(fresh).not.toBe(secrets.RM001);

    const oldSession = await currentView(request('/api/view', { cookie: before.cookie }));
    expect(await oldSession.json()).toEqual({ ok: false, reason: 'none' });

    const oldLink = await open('RM001');
    expect(JSON.parse(oldLink.body)).toEqual({ ok: false, reason: 'invalid' });

    const newLink = await exchange(request('/api/session', { body: { secret: fresh } }));
    const view = await newLink.json();
    expect(view.ok).toBe(true);
    expect(view.salutation).toBe('Dear Mehta family,');
  });

  it('T-EXPIRED-SESSION: an expired session is refused on the server and the cookie is cleared', async () => {
    const { cookie } = await open('RM004');
    const req = () => request('/api/view', { cookie });
    expect(sessionInvitation(req())?.id).toBe('RM004');
    expect(sessionInvitation(req(), Date.now() + SESSION_TTL_MS + 1000)).toBeNull();

    vi.useFakeTimers();
    try {
      vi.setSystemTime(Date.now() + SESSION_TTL_MS + 1000);
      const res = await currentView(req());
      expect(await res.json()).toEqual({ ok: false, reason: 'none' });
      // Revalidation never touches the cookie, so a slow answer cannot wipe a newer session.
      expect(res.headers.get('set-cookie')).toBeNull();
      const ics = calendarFile(request('/api/calendar/wedding.ics', { method: 'GET', cookie }), 'wedding.ics');
      expect(ics.status).toBe(404);
    } finally {
      vi.useRealTimers();
    }
  });

  it('T-EXPIRED-SESSION: a tampered or forged session cookie is refused', async () => {
    const { cookie } = await open('RM002');
    const [name, value] = (cookie as string).split('=');
    const flipped = value.slice(0, 20) + (value[20] === 'A' ? 'B' : 'A') + value.slice(21);
    for (const bad of [`${name}=${flipped}`, `${name}=RM001`, `${name}=${'x'.repeat(600)}`, `${name}=%E0%A4%A`]) {
      const r = await currentView(request('/api/view', { cookie: bad }));
      expect(await r.json()).toEqual({ ok: false, reason: 'none' });
    }
    // The cookie is opaque: it does not reveal the invitation ID or the salutation.
    const plain = Buffer.from(decodeURIComponent(value), 'base64url').toString('latin1');
    expect(plain).not.toContain('RM002');
    expect(plain).not.toContain('Mira');
  });

  it('T-GET-NEVER-CONSUMES: GET, HEAD and link previews never open an invitation or set a session', async () => {
    for (const method of ['GET', 'HEAD']) {
      const r = await exchange(request('/api/session', { method }));
      expect(r.status, method).toBe(405);
      expect(r.headers.get('set-cookie')).toBeNull();
      const t = await r.text();
      expect(t).not.toContain('Dear');
    }
    const preview = await exchange(request('/api/session', { method: 'GET', origin: null, site: null }));
    expect(preview.status).toBe(405);
    expect((await currentView(request('/api/view', { method: 'GET' }))).status).toBe(405);

    const route = await import('@/app/api/session/route');
    expect('GET' in route).toBe(false);
    const viewRoute = await import('@/app/api/view/route');
    expect('GET' in viewRoute).toBe(false);

    // The link still works afterwards: nothing was consumed.
    const after = await open('RM002');
    expect(JSON.parse(after.body).ok).toBe(true);
  });

  it('T-RATE-LIMIT: repeated wrong links from one client are slowed down, others are not', async () => {
    const ip = '203.0.113.9';
    for (let i = 0; i < 8; i++) {
      const r = await exchange(request('/api/session', { ip, body: { secret: newLinkSecret() } }));
      expect((await r.json()).reason).toBe('invalid');
    }
    const blocked = await exchange(request('/api/session', { ip, body: { secret: secrets.RM001 } }));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('retry-after')).toMatch(/^\d+$/);
    expect(await blocked.text()).not.toContain('Mehta');

    // A slowed-down exchange still ends the party this device held before.
    const held = await exchange(request('/api/session', { ip: '203.0.113.11', body: { secret: secrets.RM003 } }));
    const heldCookie = cookieFrom(held);
    for (let i = 0; i < 8; i++) await exchange(request('/api/session', { ip: '203.0.113.11', body: { secret: newLinkSecret() } }));
    const limited = await exchange(request('/api/session', { ip: '203.0.113.11', cookie: heldCookie, body: { secret: secrets.RM001 } }));
    expect(limited.status).toBe(429);
    expect(limited.headers.get('set-cookie')).toMatch(/Max-Age=0/);

    const other = await exchange(request('/api/session', { ip: '203.0.113.10', body: { secret: secrets.RM001 } }));
    expect((await other.json()).ok).toBe(true);
  });

  it('T-CSRF-ORIGIN: cross-origin or origin-less POSTs are refused without a session', async () => {
    const cases = [
      { origin: 'https://evil.example.com' },
      { origin: 'https://evil.example.com', site: 'cross-site' },
      { site: 'cross-site' },
      { origin: null },
    ];
    for (const c of cases) {
      const r = await exchange(request('/api/session', { ...c, body: { secret: secrets.RM001 } }));
      expect(r.status, JSON.stringify(c)).toBe(403);
      // No session is issued; any previous one on this device is cleared.
      expect(r.headers.get('set-cookie') ?? 'Max-Age=0').toMatch(/Max-Age=0/);
      expect(await r.text()).not.toContain('Mehta');
    }
    const { cookie } = await open('RM001');
    const cross = await currentView(request('/api/view', { cookie, origin: 'https://evil.example.com' }));
    expect(cross.status).toBe(403);
  });

  it('T-DIGEST-ONLY: secrets are 32 random bytes from the platform library and only an HMAC digest is stored', () => {
    expect(SECRET_BYTES).toBe(32);
    const seen = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      const s = newLinkSecret();
      expect(isWellFormedSecret(s)).toBe(true);
      expect(Buffer.from(s, 'base64url').length).toBe(32);
      seen.add(s);
    }
    expect(seen.size).toBe(2000);

    const s = store();
    const saved = JSON.stringify([...s.invitations.values()]);
    for (const secret of Object.values(secrets)) {
      expect(saved).not.toContain(secret);
      expect(saved).toContain(digestSecret(secret, s.pepper));
    }
    expect(digestSecret(secrets.RM001, 'another-pepper')).not.toBe(digestSecret(secrets.RM001, s.pepper));

    const src = fs.readFileSync(path.join(import.meta.dirname, '../src/server/links.ts'), 'utf8');
    expect(src).toMatch(/from 'node:crypto'/);
    expect(src).toMatch(/randomBytes\(32\)/);
    expect(src).toMatch(/createHmac\('sha256'/);
    expect(src).not.toMatch(/Math\.random/);
  });
});
