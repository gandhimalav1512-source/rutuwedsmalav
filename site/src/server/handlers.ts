import 'server-only';
import { store, findByDigest, permittedEvents } from './store';
import { digestSecret, isWellFormedSecret } from './links';
import { startSession, clearSessionCookie, sessionInvitation } from './session';
import { isSameOrigin, rateLimit, noteFailure } from './guard';
import { json, readJsonBody, PRIVATE_HEADERS } from './http';
import { buildView } from './view';
import { buildIcs } from './ics';

const refused = () => json({ ok: false, reason: 'invalid' }, { status: 403 });
// A refused or slowed-down exchange still ends whatever party this device held before.
const refusedExchange = () => json({ ok: false, reason: 'invalid' }, { status: 403, headers: { 'Set-Cookie': clearSessionCookie() } });

// POST /api/session — swap a link secret (sent in the body, never the URL) for a session.
// Invalid links get the same calm answer as revoked ones and lose any previous session.
export async function exchange(req: Request): Promise<Response> {
  if (req.method !== 'POST') return json({ ok: false }, { status: 405, headers: { Allow: 'POST' } });
  if (!isSameOrigin(req)) return refusedExchange();
  const limit = rateLimit(req);
  if (!limit.ok) return json({ ok: false, reason: 'slow-down' }, { status: 429, headers: { 'Retry-After': String(limit.retryAfter), 'Set-Cookie': clearSessionCookie() } });
  const body = await readJsonBody(req);
  const secret = body?.secret;
  // Whatever this device held before is replaced: a new session, or a cleared cookie.
  const inv = isWellFormedSecret(secret) ? findByDigest(digestSecret(secret, store().pepper)) : null;
  if (!inv) {
    noteFailure(req);
    return json({ ok: false, reason: 'invalid' }, { headers: { 'Set-Cookie': clearSessionCookie() } });
  }
  return json(buildView(inv), { headers: { 'Set-Cookie': startSession(inv) } });
}

// POST /api/view — revalidate on return from history, reload or another section.
export async function currentView(req: Request): Promise<Response> {
  if (req.method !== 'POST') return json({ ok: false }, { status: 405, headers: { Allow: 'POST' } });
  if (!isSameOrigin(req)) return refused();
  const inv = sessionInvitation(req);
  // No cookie change here: a slow answer from another tab must not wipe a session issued meanwhile.
  if (!inv) return json({ ok: false, reason: 'none' });
  return json(buildView(inv));
}

// GET /api/calendar/<event>.ics — only for an event this session's invitation may see.
export function calendarFile(req: Request, file: string): Response {
  const inv = sessionInvitation(req);
  const code = /^([a-z0-9-]{1,40})\.ics$/.exec(file)?.[1];
  const event = inv && code ? permittedEvents(inv).find(e => e.code === code) : undefined;
  if (!event) return new Response('Not found', { status: 404, headers: { ...PRIVATE_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' } });
  return new Response(buildIcs([event], store().timeZone), {
    headers: {
      ...PRIVATE_HEADERS,
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="rutu-malav-${event.code}.ics"`,
    },
  });
}
