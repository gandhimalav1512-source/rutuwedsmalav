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

// A calendar link forwarded on its own (or opened without the invitation) gets this page.
// It is the same for every file name, so it never says whether a function exists.
const CALENDAR_ONLY_FROM_LINK = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Rutu &amp; Malav</title><style>
@font-face{font-family:'Source Sans 3';font-weight:400;src:url(/fonts/source-sans-3-latin-400-normal.woff2) format('woff2')}
body{margin:0;min-height:100svh;display:grid;place-items:center;background:#FCF5E9;color:#302638;font:18px/1.5 'Source Sans 3',sans-serif;text-align:center}
main{max-width:26rem;padding:24px}
</style></head><body><main>
<p>Calendar entries open only from your own invitation link.</p>
<p>Please open the invitation link from your message, then tap Apple Calendar or Google Calendar there.</p>
</main></body></html>`;

// GET /api/calendar/<event>.ics — only for an event this session's invitation may see.
export function calendarFile(req: Request, file: string): Response {
  const inv = sessionInvitation(req);
  const code = /^([a-z0-9-]{1,40})\.ics$/.exec(file)?.[1];
  const event = inv && code ? permittedEvents(inv).find(e => e.code === code) : undefined;
  if (!event) return new Response(CALENDAR_ONLY_FROM_LINK, { status: 404, headers: { ...PRIVATE_HEADERS, 'Content-Type': 'text/html; charset=utf-8' } });
  return new Response(buildIcs([event], store().timeZone), {
    headers: {
      ...PRIVATE_HEADERS,
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="rutu-malav-${event.code}.ics"`,
    },
  });
}
