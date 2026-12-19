import 'server-only';

// Same-origin check for every state-changing request (CSRF defence on top of SameSite cookies).
export function isSameOrigin(req: Request): boolean {
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return false;
  const origin = req.headers.get('origin');
  if (!origin) return false;
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

// Request limits per client: a few wrong links are forgiven, guessing is not.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILURES = 8;
const MAX_REQUESTS = 600; // generous: a family or a venue Wi-Fi can share one address
type Bucket = { start: number; failures: number; requests: number };
const buckets = (globalThis as unknown as { __rmLimits?: Map<string, Bucket> }).__rmLimits ??= new Map();

function clientKey(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  return (fwd ? fwd.split(',')[0].trim() : req.headers.get('x-real-ip')) || 'local';
}

function bucket(req: Request, now: number): Bucket {
  const key = clientKey(req);
  let b = buckets.get(key);
  if (!b || now - b.start > WINDOW_MS) {
    b = { start: now, failures: 0, requests: 0 };
    buckets.set(key, b);
  }
  return b;
}

export function rateLimit(req: Request, now = Date.now()): { ok: true } | { ok: false; retryAfter: number } {
  const b = bucket(req, now);
  b.requests += 1;
  if (b.failures >= MAX_FAILURES || b.requests > MAX_REQUESTS) {
    return { ok: false, retryAfter: Math.ceil((b.start + WINDOW_MS - now) / 1000) };
  }
  return { ok: true };
}

export function noteFailure(req: Request, now = Date.now()): void {
  bucket(req, now).failures += 1;
}

export function resetLimits(): void {
  buckets.clear();
}
