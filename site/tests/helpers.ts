import { replaceStore, type Invitation } from '@/server/store';
import { digestSecret, newLinkSecret } from '@/server/links';
import { resetLimits } from '@/server/guard';

// Fictional demo parties only (same IDs and salutations as fixtures/demo-invitations.csv).
const PARTIES: Array<Omit<Invitation, 'linkVersion' | 'linkDigest' | 'revoked'>> = [
  { id: 'RM001', salutation: 'Dear Mehta family,', partySize: 4, note: '', grants: { reception: 4, mehndi: 4, sangeet: 4, wedding: 4 }, experience: 'full', visiting: true },
  { id: 'RM002', salutation: 'Dear Mira,', partySize: 1, note: '', grants: { wedding: 1 }, experience: 'full', visiting: false },
  { id: 'RM003', salutation: 'Dear Anya and Dev,', partySize: 2, note: '', grants: { reception: 2, wedding: 2 }, experience: 'invite', visiting: true },
  { id: 'RM004', salutation: 'Dear Shah family,', partySize: 4, note: '', grants: { sangeet: 2, wedding: 4 }, experience: 'invite', visiting: false },
];

export const HOST = 'rutuwedsmalav.test';
export const ORIGIN = `https://${HOST}`;

let ip = 0;

// Builds a fresh store with one new secret per party and returns the raw secrets
// (the "shown once" view a host would get).
export function freshStore(): Record<string, string> {
  resetLimits();
  const pepper = newLinkSecret();
  const secrets: Record<string, string> = {};
  const invitations = PARTIES.map(p => {
    const secret = newLinkSecret();
    secrets[p.id] = secret;
    return { ...p, grants: { ...p.grants }, linkVersion: 1, linkDigest: digestSecret(secret, pepper), revoked: false };
  });
  replaceStore({ pepper, invitations });
  return secrets;
}

type Opts = { method?: string; body?: unknown; cookie?: string | null; origin?: string | null; site?: string | null; ip?: string };

export function request(path: string, o: Opts = {}): Request {
  const headers: Record<string, string> = { host: HOST, 'x-forwarded-for': o.ip ?? `198.51.100.${(ip++ % 250) + 1}` };
  if (o.origin !== null) headers.origin = o.origin ?? ORIGIN;
  if (o.site !== null) headers['sec-fetch-site'] = o.site ?? 'same-origin';
  if (o.cookie) headers.cookie = o.cookie;
  const method = o.method ?? 'POST';
  const init: RequestInit = { method, headers };
  if (o.body !== undefined && method !== 'GET' && method !== 'HEAD') {
    headers['content-type'] = 'application/json';
    init.body = JSON.stringify(o.body);
  }
  return new Request(`${ORIGIN}${path}`, init);
}

// "__Host-rm_session=abc; Path=/; ..." -> "__Host-rm_session=abc"
export function cookieFrom(res: Response): string | null {
  const set = res.headers.get('set-cookie');
  if (!set) return null;
  const pair = set.split(';')[0];
  return pair.endsWith('=') ? null : pair;
}
