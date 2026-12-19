import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import itinerary from '../../fixtures/events.json';
import { digestSecret, newLinkSecret } from './links';

export type Venue = { name: string; address: string; map: string; confirmed: boolean };
export type EventDef = {
  code: string;
  name: string;
  start: string;
  end: string | null;
  venue: Venue | null;
  about: string | null;
  changed?: { at: string; text: string } | null;
};
export type Invitation = {
  id: string;
  salutation: string;
  partySize: number;
  note: string;
  grants: Record<string, number>;
  linkVersion: number;
  linkDigest: string | null;
  revoked: boolean;
};
export type SessionRecord = { inviteId: string; linkVersion: number; expires: number };

export type Store = {
  pepper: string;
  timeZone: string;
  city: string;
  events: EventDef[];
  invitations: Map<string, Invitation>;
  byDigest: Map<string, string>;
  sessions: Map<string, SessionRecord>;
};

type StoreFile = { pepper: string; invitations: Invitation[] };

// One store per server process. globalThis keeps every route bundle on the same copy.
const holder = globalThis as unknown as { __rmStore?: Store };

function build(file: StoreFile | null): Store {
  const s: Store = {
    pepper: file?.pepper ?? randomBytes(32).toString('base64url'),
    timeZone: itinerary.timeZone,
    city: itinerary.city,
    events: (itinerary.events as EventDef[]).map(e => ({ ...e, changed: e.changed ?? null })),
    invitations: new Map(),
    byDigest: new Map(),
    sessions: new Map(),
  };
  for (const inv of file?.invitations ?? []) {
    s.invitations.set(inv.id, { ...inv });
    if (inv.linkDigest && !inv.revoked) s.byDigest.set(inv.linkDigest, inv.id);
  }
  return s;
}

function loadFromDisk(): Store {
  // DATA_MODE=demo reads the fictional seed. Any other mode has no guest data until
  // the approved database is connected, so every link is refused (deny by default).
  if ((process.env.DATA_MODE ?? 'demo') !== 'demo') return build(null);
  try {
    const raw = fs.readFileSync(path.join(process.cwd(), '.demo-store.json'), 'utf8');
    return build(JSON.parse(raw) as StoreFile);
  } catch {
    return build(null);
  }
}

export function store(): Store {
  return (holder.__rmStore ??= loadFromDisk());
}

export function isDemo(): boolean {
  return (process.env.DATA_MODE ?? 'demo') !== 'production';
}

// Tests build their own store from fixtures.
export function replaceStore(file: StoreFile | null): Store {
  holder.__rmStore = build(file);
  return holder.__rmStore;
}

export function findByDigest(digest: string): Invitation | null {
  const s = store();
  const id = s.byDigest.get(digest);
  const inv = id ? s.invitations.get(id) : undefined;
  if (!inv || inv.revoked || inv.linkDigest !== digest) return null;
  return inv;
}

function endSessionsFor(inviteId: string) {
  const s = store();
  for (const [k, rec] of s.sessions) if (rec.inviteId === inviteId) s.sessions.delete(k);
}

// Revoking ends the link and every session opened with it, at once.
export function revokeLink(inviteId: string): void {
  const s = store();
  const inv = s.invitations.get(inviteId);
  if (!inv) return;
  if (inv.linkDigest) s.byDigest.delete(inv.linkDigest);
  inv.revoked = true;
  inv.linkDigest = null;
  inv.linkVersion += 1;
  endSessionsFor(inviteId);
}

// Reissuing makes a new secret, shown once to the host; the old link and its sessions stop working.
export function rotateLink(inviteId: string): string {
  const s = store();
  const inv = s.invitations.get(inviteId);
  if (!inv) throw new Error('unknown invitation');
  if (inv.linkDigest) s.byDigest.delete(inv.linkDigest);
  const secret = newLinkSecret();
  inv.linkVersion += 1;
  inv.linkDigest = digestSecret(secret, s.pepper);
  inv.revoked = false;
  s.byDigest.set(inv.linkDigest, inv.id);
  endSessionsFor(inviteId);
  return secret;
}

// Events an invitation may see: only explicit grants with at least one place.
// An event added later has no grants, so it starts private for everyone.
export function permittedEvents(inv: Invitation): EventDef[] {
  return store().events.filter(e => (inv.grants[e.code] ?? 0) > 0);
}
