import 'server-only';
import { randomBytes, createHmac } from 'node:crypto';

// A link secret is 32 random bytes from the operating system's CSPRNG, written as
// base64url (43 characters). It carries no name, number, ID or event list.
export const SECRET_BYTES = 32;

export function newLinkSecret(): string {
  return randomBytes(32).toString('base64url');
}

// Only this keyed digest is ever stored. Without the server-only pepper a leaked
// table of digests cannot be turned back into working links.
export function digestSecret(secret: string, pepper: string): string {
  return createHmac('sha256', pepper).update(secret, 'utf8').digest('base64url');
}

export function isWellFormedSecret(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
}
