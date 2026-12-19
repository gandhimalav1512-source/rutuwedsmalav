import 'server-only';
import { randomBytes, createHmac, createCipheriv, createDecipheriv } from 'node:crypto';
import { store, type Invitation } from './store';
import { readCookie, serializeCookie } from './http';

// __Host- makes browsers refuse this cookie unless it is Secure, host-only and Path=/,
// so no other subdomain can plant a session for a different party.
export const SESSION_COOKIE = '__Host-rm_session';
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

// The session is a sealed cookie (AES-256-GCM): opaque to the browser, impossible to
// forge or edit, and checkable by any server instance without shared memory. It names
// the invitation and the link version it was opened with, so revoking or reissuing a
// link (which bumps the version) ends every session made from the old link at once.
type Sealed = { i: string; v: number; e: number };

function key(): Buffer {
  return createHmac('sha256', store().pepper).update('rm-session-v1').digest();
}

function seal(data: Sealed): string {
  // AES-GCM takes a 96-bit nonce; draw it from a full 32-byte random block.
  const iv = randomBytes(32).subarray(0, 12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([c.update(JSON.stringify(data), 'utf8'), c.final()]);
  return Buffer.concat([iv, body, c.getAuthTag()]).toString('base64url');
}

function unseal(token: string): Sealed | null {
  try {
    const raw = Buffer.from(token, 'base64url');
    if (raw.length < 12 + 16 + 2) return null;
    const d = createDecipheriv('aes-256-gcm', key(), raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(raw.length - 16));
    const json = Buffer.concat([d.update(raw.subarray(12, raw.length - 16)), d.final()]).toString('utf8');
    const v = JSON.parse(json) as Sealed;
    return typeof v.i === 'string' && Number.isInteger(v.v) && Number.isFinite(v.e) ? v : null;
  } catch {
    return null;
  }
}

function options(maxAgeSeconds: number) {
  // Secure is honoured by browsers on https and on localhost.
  return { httpOnly: true as const, secure: true, sameSite: 'Strict' as const, path: '/', maxAge: maxAgeSeconds };
}

// A short-lived session bound to one invitation and its current link version.
export function startSession(inv: Invitation, now = Date.now()): string {
  const token = seal({ i: inv.id, v: inv.linkVersion, e: now + SESSION_TTL_MS });
  return serializeCookie(SESSION_COOKIE, token, options(SESSION_TTL_MS / 1000));
}

export function clearSessionCookie(): string {
  return serializeCookie(SESSION_COOKIE, '', options(0));
}

// The party always comes from a validated session, never from anything the browser claims.
export function sessionInvitation(req: Request, now = Date.now()): Invitation | null {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token || token.length > 512) return null;
  const rec = unseal(token);
  if (!rec || rec.e <= now) return null;
  const inv = store().invitations.get(rec.i);
  if (!inv || inv.revoked || inv.linkVersion !== rec.v) return null;
  return inv;
}
