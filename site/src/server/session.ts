import 'server-only';
import { randomBytes, createHash } from 'node:crypto';
import { store, type Invitation } from './store';
import { readCookie, serializeCookie } from './http';

export const SESSION_COOKIE = 'rm_session';
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

const key = (id: string) => createHash('sha256').update(id).digest('base64url');

function options(maxAgeSeconds: number) {
  // Secure is honoured by browsers on https and on localhost.
  return { httpOnly: true as const, secure: true, sameSite: 'Strict' as const, path: '/', maxAge: maxAgeSeconds };
}

// A short-lived session bound to one invitation and its current link version.
export function startSession(inv: Invitation, now = Date.now()): string {
  const id = randomBytes(32).toString('base64url');
  store().sessions.set(key(id), { inviteId: inv.id, linkVersion: inv.linkVersion, expires: now + SESSION_TTL_MS });
  return serializeCookie(SESSION_COOKIE, id, options(SESSION_TTL_MS / 1000));
}

export function clearSessionCookie(): string {
  return serializeCookie(SESSION_COOKIE, '', options(0));
}

export function endSession(req: Request): void {
  const id = readCookie(req, SESSION_COOKIE);
  if (id) store().sessions.delete(key(id));
}

// The party always comes from a validated session, never from anything the browser claims.
export function sessionInvitation(req: Request, now = Date.now()): Invitation | null {
  const id = readCookie(req, SESSION_COOKIE);
  if (!id || id.length > 64) return null;
  const s = store();
  const rec = s.sessions.get(key(id));
  if (!rec) return null;
  if (rec.expires <= now) {
    s.sessions.delete(key(id));
    return null;
  }
  const inv = s.invitations.get(rec.inviteId);
  if (!inv || inv.revoked || inv.linkVersion !== rec.linkVersion) {
    s.sessions.delete(key(id));
    return null;
  }
  return inv;
}
