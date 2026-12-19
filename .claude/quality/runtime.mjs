// Browser checks: build the site, start it, and test what a guest actually sees.
// Every check returns pass | fail | na. "na" means the feature does not exist yet;
// in launch mode the gate treats na as a failure.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawn, spawnSync, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { ROOT, SITE, STATE_DIR, QUALITY_DIR, readJSON, writeJSON, hashFiles, walk, contrast, result } from './lib.mjs';

const C = readJSON(path.join(QUALITY_DIR, 'contract.json'));

function loadPlaywright() {
  const req = createRequire(import.meta.url);
  try { return req('playwright'); } catch {}
  const g = execSync('npm root -g', { encoding: 'utf8' }).trim();
  return req(path.join(g, 'playwright'));
}

// ---------------------------------------------------------------- PNG decode (for contrast on painted backgrounds)
export function decodePNG(buf) {
  let p = 8, w = 0, h = 0, ct = 6; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); ct = data[9]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const bpp = { 6: 4, 2: 3, 0: 1, 4: 2 }[ct] ?? 4, stride = w * bpp, out = new Uint8Array(w * h * 3);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], line = Uint8Array.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? line[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      let val = line[x];
      if (f === 1) val += a; else if (f === 2) val += b; else if (f === 3) val += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); val += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      line[x] = val & 255;
    }
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 3;
      if (bpp >= 3) { out[o] = line[x * bpp]; out[o + 1] = line[x * bpp + 1]; out[o + 2] = line[x * bpp + 2]; }
      else { out[o] = out[o + 1] = out[o + 2] = line[x * bpp]; }
    }
    prev = line;
  }
  return { w, h, data: out };
}

// ---------------------------------------------------------------- server lifecycle
function siteHash() {
  const files = [...walk(SITE)].filter(f => !f.includes(`${path.sep}.demo-links.json`));
  return hashFiles(files);
}

function run(cmd, opts) {
  const r = spawnSync(cmd[0], cmd.slice(1), { cwd: SITE, encoding: 'utf8', env: { ...process.env, ...C.env }, timeout: 600000, ...opts });
  return { ok: r.status === 0, out: `${r.stdout || ''}\n${r.stderr || ''}`.slice(-4000) };
}

export async function withServer(fn) {
  const pkg = readJSON(path.join(SITE, 'package.json'));
  if (!pkg) return { na: 'site/package.json does not exist yet' };
  if (!fs.existsSync(path.join(SITE, 'node_modules'))) {
    const r = run(C.install);
    if (!r.ok) return { error: `npm ci failed:\n${r.out}` };
  }
  const h = siteHash();
  const stamp = readJSON(path.join(STATE_DIR, 'build.json'), {});
  if (stamp.hash !== h || !fs.existsSync(path.join(SITE, '.next'))) {
    const r = run(C.build);
    if (!r.ok) return { error: `build failed:\n${r.out}` };
    writeJSON(path.join(STATE_DIR, 'build.json'), { hash: siteHash() });
  }
  if (pkg.scripts?.seed) {
    const r = run(['npm', 'run', 'seed', '--silent']);
    if (!r.ok) return { error: `seed failed:\n${r.out}` };
  }
  const port = C.port;
  // Never test a server left over from an earlier run: it would hold old links and old code.
  try { await fetch(`http://localhost:${port}/`); return { error: `port ${port} is already in use; stop that server first` }; } catch {}
  const args = C.start.map(a => a.replace('{port}', String(port)));
  const child = spawn(args[0], args.slice(1), { cwd: SITE, env: { ...process.env, ...C.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  let log = '';
  child.stdout.on('data', d => { log += d; });
  child.stderr.on('data', d => { log += d; });
  const base = `http://localhost:${port}`;
  const t0 = Date.now();
  let up = false;
  while (Date.now() - t0 < 60000) {
    try { const r = await fetch(base + '/'); if (r.status < 500) { up = true; break; } } catch {}
    await new Promise(r => setTimeout(r, 400));
  }
  try {
    if (!up) return { error: `server did not start:\n${log.slice(-3000)}` };
    return { value: await fn(base) };
  } finally {
    // npm starts next-server as a grandchild; signal the whole group so no server is left on the port.
    try { process.kill(-child.pid, 'SIGTERM'); } catch { child.kill('SIGTERM'); }
  }
}

// ---------------------------------------------------------------- page helpers
const INIT = () => {
  window.__qa = { cls: 0, lcp: 0, events: [] };
  try {
    new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__qa.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver(l => { for (const e of l.getEntries()) window.__qa.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver(l => { for (const e of l.getEntries()) window.__qa.events.push({ name: e.name, d: e.duration, id: e.interactionId || 0 }); }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
  } catch {}
};

function sampler() {
  const op = el => {
    if (!el) return 0;
    let o = 1;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden') return 0;
      o *= parseFloat(cs.opacity);
    }
    return o;
  };
  const q = id => document.querySelector(`[data-testid="${id}"]`);
  const r = el => { if (!el) return null; const b = el.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(v => Math.round(v)); };
  return {
    t: performance.now(),
    gu: op(q('names-gu')), en: op(q('names-en')),
    guText: q('names-gu')?.textContent?.trim() ?? null,
    enText: q('names-en')?.textContent?.trim() ?? null,
    sal: op(q('salutation')), action: op(q('event-action') || q('single-event-action')),
    namesRect: r(q('names')), actionRect: r(q('event-action') || q('single-event-action')),
    text: document.body?.innerText?.slice(0, 4000) ?? '',
  };
}

async function samples(page, ms, step = 50) {
  const out = [];
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try { out.push(await page.evaluate(sampler)); } catch {}
    await page.waitForTimeout(step);
  }
  return out;
}

async function openInvite(page, base, secret) {
  await page.goto(`${base}${C.routes.invite}#${secret}`, { waitUntil: 'commit' });
}

// ---------------------------------------------------------------- the checks
export async function runtimeChecks({ mode, guNames }) {
  let links = null;
  const res = await withServer(async base => {
    // Read after withServer re-seeds, or every link would be from the previous run.
    links = readJSON(path.join(ROOT, C.demoLinks));
    const { chromium } = loadPlaywright();
    const browser = await chromium.launch();
    const results = [];
    const errors = [], thirdParty = [], failed = [];
    const watch = (page, label) => {
      page.on('console', m => { if (m.type() === 'error') errors.push(`${label}: ${m.text()}`); });
      page.on('pageerror', e => errors.push(`${label}: ${e.message}`));
      page.on('request', r => { const u = new URL(r.url()); if (!['localhost', '127.0.0.1'].includes(u.hostname) && !u.protocol.startsWith('data') && !u.protocol.startsWith('blob')) thirdParty.push(`${label}: ${r.url()}`); });
      page.on('response', r => { if (r.status() >= 400 && !r.url().includes(C.exchangeEndpoint)) failed.push(`${label}: ${r.status()} ${r.url()}`); });
    };
    const ctx = async (opts = {}) => {
      const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, ...opts });
      await c.addInitScript(INIT);
      return c;
    };
    const add = (id, status, title, details = []) => results.push(result(id, status, title, details));
    const need = (id, title, cond, why) => { if (!cond) { add(id, 'na', title, [why]); return false; } return true; };

    try {
      // --- calling card and headers
      {
        const c = await ctx(); const p = await c.newPage(); watch(p, 'card');
        const r = await p.goto(base + C.routes.card);
        const text = await p.evaluate(() => document.body.innerText);
        const d = [];
        if (!text.includes('Please open the personal invitation we sent you.')) d.push('calling card is missing "Please open the personal invitation we sent you."');
        for (const word of ['Dear ', 'Sangeet', 'Reception', 'Mehta', 'Mira', 'Anya', 'Shah']) if (text.includes(word)) d.push(`calling card shows "${word}"`);
        if (await p.locator('input').count()) d.push('calling card has an input (no guest search or name entry)');
        add('R-CALLING-CARD', d.length ? 'fail' : 'pass', 'Bare domain is a generic calling card', d);
        const hd = [];
        for (const route of [C.routes.card, C.routes.invite]) {
          const resp = route === C.routes.card ? r : await p.goto(base + route);
          const h = resp.headers();
          if (!/no-store/.test(h['cache-control'] || '')) hd.push(`${route}: Cache-Control lacks no-store`);
          if (!/noindex/.test(h['x-robots-tag'] || '')) hd.push(`${route}: X-Robots-Tag lacks noindex`);
          if ((h['referrer-policy'] || '') !== 'no-referrer') hd.push(`${route}: Referrer-Policy is not no-referrer`);
          if (!/frame-ancestors/.test(h['content-security-policy'] || '')) hd.push(`${route}: CSP lacks frame-ancestors`);
          if ((h['x-content-type-options'] || '') !== 'nosniff') hd.push(`${route}: X-Content-Type-Options is not nosniff`);
          if (!h['permissions-policy']) hd.push(`${route}: Permissions-Policy missing`);
        }
        const get = await fetch(base + C.exchangeEndpoint, { method: 'GET' });
        if (get.status !== 405) hd.push(`GET ${C.exchangeEndpoint} returned ${get.status}; it must be 405 so previews never consume links`);
        add('R-HEADERS', hd.length ? 'fail' : 'pass', 'Private, no-store, noindex, no-referrer and secure headers on every page', hd);
        await c.close();
      }

      if (!need('R-INVITE', 'Demo invitations exist', links && links.RM001 && links.RM002, 'site/.demo-links.json with RM001..RM004 is not generated yet (npm run seed)')) {
        for (const id of ['R-FRAGMENT', 'R-FIRST-SECONDS', 'R-SECOND-VISIT', 'R-FOLD', 'R-EVENT-ROWS', 'R-MID-TRANSITION', 'R-ISOLATION', 'R-SALUTATIONS', 'R-REFLOW', 'R-FONTS', 'R-SIZES', 'R-CONTRAST', 'R-NAV', 'R-MOTION', 'R-REDUCED', 'R-NO-OVERLAY', 'R-DEMO-BANNER', 'R-INVALID-LINK', 'R-PERF']) add(id, 'na', id, ['no demo invitations yet']);
        return results;
      }

      // --- invalid link and network retry
      {
        const c = await ctx(); const p = await c.newPage(); watch(p, 'invalid');
        await openInvite(p, base, 'definitely-not-a-real-link-secret-000000000000');
        const ok = await p.getByTestId('invalid-link').waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false);
        const text = await p.evaluate(() => document.body.innerText);
        const d = [];
        if (!ok) d.push('no gentle invalid-link message (data-testid=invalid-link)');
        if (/error|exception|stack|undefined|null|404|401/i.test(text)) d.push('invalid-link page shows technical words');
        if (!/(contact|call|message|whatsapp|email)/i.test(text)) d.push('invalid-link page offers no way to contact the couple');
        await c.close();
        const c2 = await ctx(); const p2 = await c2.newPage();
        await p2.route('**' + C.exchangeEndpoint, r => r.abort('internetdisconnected'));
        await openInvite(p2, base, links.RM002);
        const retry = await p2.getByTestId('retry').waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false);
        if (!retry) d.push('a network failure during the exchange shows no retry (data-testid=retry)');
        await c2.close();
        add('R-INVALID-LINK', d.length ? 'fail' : 'pass', 'Bad links get a gentle message; network failure offers a retry', d);
      }

      // --- fragment handling
      {
        const c = await ctx(); const p = await c.newPage(); watch(p, 'fragment');
        const reqs = [];
        p.on('request', r => reqs.push({ url: r.url(), method: r.method(), ref: r.headers()['referer'] || '', body: r.postData() || '' }));
        await openInvite(p, base, links.RM001);
        await p.waitForTimeout(2500);
        const d = [];
        const href = await p.evaluate(() => location.href);
        if (href.includes(links.RM001) || href.includes('#')) d.push('the secret is still in the address bar');
        for (const r of reqs) {
          if (r.url.includes(links.RM001)) d.push(`secret appears in a request URL: ${r.method} ${r.url.split('#')[0]}`);
          if (r.ref.includes(links.RM001)) d.push('secret appears in a Referer header');
        }
        const posts = reqs.filter(r => r.method === 'POST' && r.body.includes(links.RM001));
        if (posts.length !== 1) d.push(`expected exactly one POST carrying the secret, saw ${posts.length}`);
        if (posts.some(r => !r.url.startsWith(base))) d.push('the secret was posted to another origin');
        const cookies = await c.cookies();
        const sess = cookies.filter(k => k.httpOnly);
        if (!sess.length) d.push('no HttpOnly session cookie was set');
        for (const k of cookies) {
          if (!k.httpOnly) d.push(`cookie ${k.name} is readable by scripts`);
          if (!['Strict', 'Lax'].includes(k.sameSite)) d.push(`cookie ${k.name} has SameSite=${k.sameSite}`);
          if (k.value.includes(links.RM001)) d.push(`cookie ${k.name} contains the raw link secret`);
        }
        const store = await p.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
        if (store.includes(links.RM001) || /Mehta|Sangeet|Wedding|Reception/.test(store)) d.push('browser storage holds the secret or party details');
        add('R-FRAGMENT', d.length ? 'fail' : 'pass', 'Secret read from #fragment, removed from history, exchanged once by same-origin POST', d);
        await c.close();
      }

      // --- the first seconds (fresh device)
      let firstSamples = [];
      {
        const c = await ctx(); const p = await c.newPage(); watch(p, 'first');
        await openInvite(p, base, links.RM001);
        firstSamples = await samples(p, 7000, 40);
        const s = firstSamples, d = [];
        const firstNames = s.find(x => x.gu > 0.05 || x.en > 0.05);
        if (!firstNames) d.push('names never became visible');
        else {
          if (firstNames.en > 0.05) d.push('English appeared before Gujarati (flash of English)');
          if (guNames && firstNames.guText !== guNames) d.push(`Gujarati line is "${firstNames.guText}", sign-off sheet says "${guNames}"`);
          const readable = s.find(x => x.gu > 0.95);
          const fadeStart = s.find(x => readable && x.t > readable.t && x.en > 0.05);
          const fadeEnd = s.find(x => fadeStart && x.t > fadeStart.t && x.en > 0.95 && x.gu < 0.05);
          if (!readable) d.push('Gujarati never reached full opacity');
          else if (!fadeStart) d.push('English never replaced Gujarati');
          else {
            const hold = fadeStart.t - readable.t;
            if (hold < C.timing.holdMinMs || hold > C.timing.holdMaxMs) d.push(`Gujarati held ${Math.round(hold)}ms once readable; brief asks about 1700ms`);
            if (fadeEnd) {
              const fade = fadeEnd.t - fadeStart.t;
              if (fade < C.timing.fadeMinMs || fade > C.timing.fadeMaxMs) d.push(`crossfade took ${Math.round(fade)}ms; brief asks about 800ms`);
            } else d.push('crossfade never completed');
          }
          const after = s.filter(x => fadeEnd && x.t > fadeEnd.t);
          if (after.some(x => x.gu > 0.05)) d.push('names cycled back to Gujarati (never cycle)');
          if (s.at(-1)?.enText !== C.englishNames) d.push(`English line reads "${s.at(-1)?.enText}", expected "${C.englishNames}"`);
        }
        const rects = s.map(x => JSON.stringify(x.namesRect)).filter(x => x !== 'null');
        if (new Set(rects).size > 1) d.push('the names heading moved or resized during the language change');
        const arects = s.map(x => JSON.stringify(x.actionRect)).filter(x => x !== 'null');
        if (new Set(arects).size > 1) d.push('the event buttons shifted during the first seconds');
        const ready = s.find(x => x.sal > 0.9 && x.action > 0.9);
        if (!ready || ready.t > (s[0]?.t ?? 0) + C.timing.contentReadyMs + 1000) d.push('salutation and event buttons were not usable promptly');
        const h1 = await p.locator('h1').count();
        if (h1 !== 1) d.push(`page has ${h1} h1 headings; keep one stable accessible heading`);
        const lang = await p.getByTestId('names-gu').getAttribute('lang').catch(() => null);
        if (lang !== 'gu') d.push('Gujarati names are not lang="gu"');
        const guStyle = await p.getByTestId('names-gu').evaluate(el => ({ ls: getComputedStyle(el).letterSpacing, kids: el.querySelectorAll('*').length })).catch(() => null);
        if (guStyle && guStyle.ls !== 'normal' && parseFloat(guStyle.ls) !== 0) d.push(`Gujarati has letter-spacing ${guStyle.ls}`);
        if (guStyle && guStyle.kids > 0) d.push('Gujarati line is split into child elements');
        const cls = await p.evaluate(() => window.__qa.cls);
        if (cls > C.perf.cls) d.push(`layout shift ${cls.toFixed(3)} > ${C.perf.cls}`);
        add('R-FIRST-SECONDS', d.length ? 'fail' : 'pass', 'Gujarati first, held ~1.7s, ~800ms crossfade to English, never cycles, nothing shifts', d);

        // second visit on the same device starts in English
        await p.reload({ waitUntil: 'commit' });
        await openInvite(p, base, links.RM001);
        const s2 = await samples(p, 1500, 40);
        const first2 = s2.find(x => x.gu > 0.05 || x.en > 0.05);
        const d2 = [];
        if (!first2) d2.push('names not visible on return visit');
        else if (first2.gu > 0.05) d2.push('return visit replayed the Gujarati transition');
        const ls = await p.evaluate(() => Object.keys(localStorage));
        if (ls.some(k => !/^rm\.(names-seen|motion)$/.test(k))) d2.push(`localStorage keys ${ls.join(', ')}: only the animation preference may be remembered`);
        add('R-SECOND-VISIT', d2.length ? 'fail' : 'pass', 'Later visits on that device start in English; only a non-identifying preference is stored', d2);
        await c.close();
      }

      // --- fold, rows, single event, mid-transition
      {
        const c = await ctx(); const p = await c.newPage(); watch(p, 'fold');
        await openInvite(p, base, links.RM001);
        await p.waitForTimeout(3500);
        const d = [];
        for (const id of ['names', 'salutation', 'welcome']) {
          const b = await p.getByTestId(id).boundingBox().catch(() => null);
          if (!b) d.push(`${id} not found`); else if (b.y < 0 || b.y + b.height > 844) d.push(`${id} is not fully in view at 390x844`);
        }
        const fa = await p.getByTestId('event-action').first().boundingBox().catch(() => null);
        if (!fa) d.push('no event action found'); else if (fa.y + fa.height > 844) d.push('first event action is below the fold at 390x844');
        add('R-FOLD', d.length ? 'fail' : 'pass', 'At 390x844 the names, greeting, welcome and first event action fit in view', d);

        const rows = await p.getByTestId('event-row').evaluateAll(els => els.map(el => {
          const cs = getComputedStyle(el);
          const line = Math.max(parseFloat(cs.borderTopWidth), parseFloat(cs.borderBottomWidth));
          const time = el.querySelector('[data-role="time"]')?.textContent?.trim() || '';
          return { text: el.innerText, line, time, arrow: /\u2192/.test(el.textContent) || !!el.querySelector('svg[data-arrow]') };
        }));
        const dr = [];
        const names = rows.map(r => C.events.RM001.find(n => r.text.includes(n)) || '?');
        if (JSON.stringify(names) !== JSON.stringify(C.events.RM001)) dr.push(`RM001 rows read ${names.join(', ')}; expected ${C.events.RM001.join(', ')} in order`);
        rows.forEach((r, i) => {
          if (!(r.line > 0 && r.line <= 1.5)) dr.push(`row ${i + 1} is not on a fine ruled line`);
          if (!r.arrow) dr.push(`row ${i + 1} has no discreet arrow`);
          if (!/(mon|tue|wed|thu|fri|sat|sun)/i.test(r.time) || !/\d{1,2}[:.]\d{2}|\d\s?(am|pm)/i.test(r.time)) dr.push(`row ${i + 1} lacks a day and time ("${r.time}")`);
        });
        await c.close();
        const c2 = await ctx(); const p2 = await c2.newPage(); watch(p2, 'solo');
        await openInvite(p2, base, links.RM002);
        await p2.waitForTimeout(3000);
        const solo = await p2.getByTestId('single-event-action').textContent().catch(() => null);
        if ((solo || '').trim() !== 'View wedding details') dr.push(`solo invitation action reads "${solo}"; expected "View wedding details"`);
        if (await p2.getByTestId('event-row').count() > 1) dr.push('solo invitation shows a list of events');
        add('R-EVENT-ROWS', dr.length ? 'fail' : 'pass', 'Events on fine ruled lines with arrow and day/time; one event gets "View wedding details"', dr);
        await c2.close();

        const c3 = await ctx(); const p3 = await c3.newPage(); watch(p3, 'mid');
        await openInvite(p3, base, links.RM001);
        await p3.getByTestId('event-action').first().waitFor({ state: 'visible', timeout: 4000 }).catch(() => {});
        await p3.waitForTimeout(400);
        const dm = [];
        try { await p3.getByTestId('event-action').first().click({ timeout: 1500 }); } catch { dm.push('event action could not be clicked during the name transition'); }
        const opened = await p3.getByTestId('event-detail').waitFor({ state: 'visible', timeout: 2000 }).then(() => true, () => false);
        if (!opened) dm.push('event detail did not open during the name transition');
        add('R-MID-TRANSITION', dm.length ? 'fail' : 'pass', 'Event buttons work immediately, even mid-transition', dm);
        await c3.close();
      }

      // --- RM001 then RM002 on the same phone
      {
        const c = await ctx(); const p = await c.newPage(); watch(p, 'isolation');
        await openInvite(p, base, links.RM001);
        await p.waitForTimeout(3000);
        const bodies = [];
        p.on('response', async r => { try { const ct = r.headers()['content-type'] || ''; if (/text|json|javascript|calendar/.test(ct)) bodies.push({ url: r.url(), body: await r.text() }); } catch {} });
        await openInvite(p, base, links.RM002);
        const s = await samples(p, 3000, 30);
        const d = [];
        if (s.some(x => /Mehta|Sangeet|Reception/.test(x.text))) d.push("the previous party's details were visible after opening RM002");
        const title = await p.title();
        const text = await p.evaluate(() => document.body.innerText);
        const leaks = C.mustNotLeakInto.RM002;
        for (const w of leaks) {
          if (text.includes(w)) d.push(`RM002 page shows "${w}"`);
          if (title.includes(w)) d.push(`RM002 page title shows "${w}"`);
          for (const b of bodies) if (b.body.includes(w)) { d.push(`network response ${new URL(b.url).pathname} contains "${w}"`); break; }
        }
        const ics = await p.locator('a[href$=".ics"], a[download]').evaluateAll(as => as.map(a => a.href)).catch(() => []);
        for (const href of ics) {
          const body = await p.evaluate(async u => (await fetch(u)).text(), href).catch(() => '');
          for (const w of leaks) if (body.includes(w)) d.push(`download ${href} contains "${w}"`);
        }
        const sal = (await p.getByTestId('salutation').textContent().catch(() => '')).trim();
        if (sal !== C.salutations.RM002) d.push(`RM002 salutation reads "${sal}"`);
        add('R-ISOLATION', d.length ? 'fail' : 'pass', 'RM001 then RM002 on one phone: RM002 sees only the Wedding, also in network responses, titles and downloads', d);
        await c.close();
      }

      // --- salutations verbatim
      {
        const d = [];
        for (const id of ['RM001', 'RM003', 'RM004']) {
          if (!links[id]) { d.push(`${id} link missing`); continue; }
          const c = await ctx(); const p = await c.newPage(); watch(p, id);
          await openInvite(p, base, links[id]);
          const sal = (await p.getByTestId('salutation').textContent({ timeout: 5000 }).catch(() => '')).trim();
          if (sal !== C.salutations[id]) d.push(`${id} salutation reads "${sal}", expected "${C.salutations[id]}"`);
          await c.close();
        }
        add('R-SALUTATIONS', d.length ? 'fail' : 'pass', 'Salutations appear verbatim', d);
      }

      // --- reflow at 320px and 200% zoom
      {
        const d = [];
        const secret = links.LONG || links.RM001;
        if (!links.LONG) d.push('no LONG demo invitation with a long salutation to test');
        for (const [w, h, label] of [[320, 640, '320px'], [195, 422, '200% zoom on a 390px phone']]) {
          const c = await ctx({ viewport: { width: w, height: h } }); const p = await c.newPage(); watch(p, label);
          await openInvite(p, base, secret);
          await p.waitForTimeout(3500);
          const m = await p.evaluate(() => {
            const over = [];
            for (const id of ['names', 'names-en', 'salutation', 'welcome', 'when-where']) {
              const el = document.querySelector(`[data-testid="${id}"]`);
              if (el && el.scrollWidth > el.clientWidth + 1) over.push(id);
            }
            return { sw: document.scrollingElement.scrollWidth, iw: innerWidth, over };
          });
          if (m.sw > m.iw) d.push(`${label}: page scrolls sideways (${m.sw}px wide)`);
          for (const o of m.over) d.push(`${label}: ${o} is clipped`);
          await c.close();
        }
        add('R-REFLOW', d.length ? 'fail' : 'pass', 'Long names reflow at 320px and 200% zoom without clipping or sideways scroll', d);
      }

      // --- fonts, sizes, contrast, nav, motion (RM001, settled)
      {
        const c = await ctx(); const p = await c.newPage(); watch(p, 'design');
        const fontReqs = [];
        p.on('request', r => { if (r.resourceType() === 'font') fontReqs.push(r.url()); });
        await openInvite(p, base, links.RM001);
        await p.waitForTimeout(1200);
        const guFont = await p.getByTestId('names-gu').evaluate(el => ({ f: getComputedStyle(el).fontFamily, w: getComputedStyle(el).fontWeight })).catch(() => null);
        await p.waitForTimeout(3000);
        const fonts = await p.evaluate(() => {
          const g = id => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const cs = getComputedStyle(el); return { f: cs.fontFamily, w: cs.fontWeight }; };
          return { en: g('names-en'), sal: g('salutation'), wel: g('welcome'), body: getComputedStyle(document.body).fontFamily, ready: [...document.fonts].filter(f => f.status === 'loaded').map(f => `${f.family}|${f.weight}`) };
        });
        const df = [];
        const first = s => (s || '').split(',')[0].replace(/["']/g, '').trim();
        if (first(guFont?.f) !== 'Noto Serif Gujarati' || guFont?.w !== '500') df.push(`Gujarati names use ${guFont?.f} ${guFont?.w}`);
        if (first(fonts.en?.f) !== 'Cormorant Garamond' || fonts.en?.w !== '600') df.push(`English names use ${fonts.en?.f} ${fonts.en?.w}`);
        for (const [k, val] of [['salutation', fonts.sal], ['welcome', fonts.wel]]) if (first(val?.f) !== 'Source Sans 3') df.push(`${k} uses ${val?.f}`);
        if (first(fonts.body) !== 'Source Sans 3') df.push(`body uses ${fonts.body}`);
        for (const u of fontReqs) if (!u.startsWith(base) || !u.endsWith('.woff2')) df.push(`font loaded from ${u}`);
        for (const fam of ['Noto Serif Gujarati', 'Cormorant Garamond', 'Source Sans 3']) if (!fonts.ready.some(x => x.startsWith(fam))) df.push(`${fam} never finished loading`);
        add('R-FONTS', df.length ? 'fail' : 'pass', 'Noto Serif Gujarati 500, Cormorant Garamond 600, Source Sans 3; all self-hosted WOFF2', df);

        const sizes = await p.evaluate(() => {
          const out = [];
          const px = el => parseFloat(getComputedStyle(el).fontSize);
          const vis = el => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
          const body = px(document.body);
          for (const el of document.querySelectorAll('button, a, [role="button"], [data-role="date"], [data-role="time"], [data-role="address"], input, select, textarea, label')) {
            if (vis(el) && px(el) < 16) out.push(`${el.tagName.toLowerCase()} "${(el.innerText || el.value || '').trim().slice(0, 30)}" is ${px(el)}px`);
          }
          for (const el of document.querySelectorAll('p, li, dd, dt, span, small')) {
            if (vis(el) && el.innerText?.trim() && px(el) < 16) out.push(`text "${el.innerText.trim().slice(0, 30)}" is ${px(el)}px`);
          }
          return { body, out };
        });
        const ds = [...new Set(sizes.out)];
        if (sizes.body < 17 || sizes.body > 20) ds.unshift(`body copy is ${sizes.body}px; brief asks around 18px`);
        add('R-SIZES', ds.length ? 'fail' : 'pass', 'Dates, addresses and buttons at least 16px; body around 18px', ds);

        // contrast on the painted background, with motion paused so petals do not interfere
        await p.getByTestId('pause-flowers').click().catch(() => {});
        await p.addStyleTag({ content: '[data-qa-hide],[data-qa-hide] *{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;caret-color:transparent!important}' });
        const dc = [];
        const targets = await p.evaluate(() => {
          const out = [];
          let i = 0;
          for (const el of document.querySelectorAll('[data-testid="names-en"], [data-testid="salutation"], [data-testid="welcome"], [data-testid="when-where"], [data-testid="event-row"], [data-testid="nav"] a, [data-testid="pause-flowers"], button, a')) {
            const b = el.getBoundingClientRect();
            if (b.width < 2 || b.height < 2 || b.bottom < 0 || b.top > innerHeight || !el.innerText?.trim()) continue;
            const cs = getComputedStyle(el);
            const m = cs.color.match(/\d+(\.\d+)?/g).map(Number);
            el.setAttribute('data-qa-i', String(i));
            // Rounded ends and borders of a filled control hold no text; sample only inside them.
            const r = Math.min(parseFloat(cs.borderTopLeftRadius) || 0, b.height / 2);
            const bw = parseFloat(cs.borderTopWidth) || 0;
            const ix = Math.min(r * 0.7 + bw, b.width / 4), iy = Math.min(bw, b.height / 4);
            const x0 = Math.max(0, b.x + ix), y0 = Math.max(0, b.y + iy);
            out.push({ i: i++, label: (el.dataset.testid || el.tagName.toLowerCase()) + ` "${el.innerText.trim().slice(0, 24)}"`, rgb: m.slice(0, 3), alpha: m[3] ?? 1, size: parseFloat(cs.fontSize), weight: parseInt(cs.fontWeight, 10), box: { x: x0, y: y0, width: Math.min(b.width - 2 * ix, innerWidth - x0), height: Math.min(b.height - 2 * iy, innerHeight - y0) } });
          }
          return out;
        });
        for (const t of targets) {
          await p.evaluate(i => document.querySelector(`[data-qa-i="${i}"]`)?.setAttribute('data-qa-hide', ''), t.i);
          const png = await p.screenshot({ clip: t.box });
          await p.evaluate(i => document.querySelector(`[data-qa-i="${i}"]`)?.removeAttribute('data-qa-hide'), t.i);
          const img = decodePNG(png);
          const ratios = [];
          for (let k = 0; k < img.data.length; k += 3 * 3) ratios.push(contrast(t.rgb, [img.data[k], img.data[k + 1], img.data[k + 2]]));
          ratios.sort((a, b) => a - b);
          const worst = ratios[Math.floor(ratios.length * 0.05)] ?? 21;
          const large = t.size >= 24 || (t.size >= 18.66 && t.weight >= 700);
          const needRatio = large ? 3 : 4.5;
          if (t.alpha < 1) dc.push(`${t.label}: text colour is translucent (alpha ${t.alpha}); contrast cannot be guaranteed`);
          if (worst < needRatio) dc.push(`${t.label}: contrast ${worst.toFixed(2)}:1 on the painted background, needs ${needRatio}:1`);
        }
        add('R-CONTRAST', dc.length ? 'fail' : 'pass', 'Reading contrast measured on the actual painted background', dc);
        await p.getByTestId('pause-flowers').click().catch(() => {});

        // navigation
        const dn = [];
        const navLinks = await p.getByTestId('nav').locator('a, button').allInnerTexts().catch(() => []);
        const allowed = ['Invitation', 'Our Story', 'Trivia'];
        const clean = navLinks.map(x => x.trim()).filter(Boolean);
        if (!clean.length) dn.push('no small text navigation (data-testid=nav)');
        if (clean.some(x => !allowed.includes(x))) dn.push(`navigation reads ${clean.join(' · ')}; allowed: ${allowed.join(' · ')}`);
        if (clean[0] && clean[0] !== 'Invitation') dn.push('Invitation must come first');
        const order = clean.map(x => allowed.indexOf(x));
        if (order.some((x, i) => i && x < order[i - 1])) dn.push('navigation is out of order');
        if (clean.length > 1) {
          await p.evaluate(() => window.scrollTo(0, 300));
          const y0 = await p.evaluate(() => scrollY);
          await p.getByTestId('nav').getByText(clean[1], { exact: true }).click();
          await p.waitForTimeout(800);
          await p.goBack();
          await p.waitForTimeout(1200);
          const y1 = await p.evaluate(() => scrollY);
          if (Math.abs(y1 - y0) > 8) dn.push(`browser Back did not preserve scroll (${y0} -> ${y1})`);
          if (!(await p.getByTestId('salutation').isVisible().catch(() => false))) dn.push('browser Back did not return to the invitation');
        }
        add('R-NAV', dn.length ? 'fail' : 'pass', 'Small text navigation: Invitation · Our Story · Trivia, Back works and keeps scroll', dn);

        // motion
        const dmo = [];
        await p.evaluate(() => window.scrollTo(0, 0));
        const pause = p.getByTestId('pause-flowers');
        if (!(await pause.isVisible().catch(() => false))) dmo.push('no visible "Pause flowers" control');
        else {
          const label = (await pause.innerText()).trim();
          if (!/pause flowers/i.test(label) && !/pause flowers/i.test(await pause.getAttribute('aria-label') || '')) dmo.push(`motion control reads "${label}"`);
          const pos = await pause.evaluate(el => { for (let n = el; n; n = n.parentElement) { const ps = getComputedStyle(n).position; if (ps === 'fixed' || ps === 'sticky') return ps; } return 'static'; });
          if (pos === 'static') dmo.push('"Pause flowers" is not persistent (fixed or sticky)');
        }
        const petalSamples = [];
        const anim = [];
        for (let k = 0; k < 20; k++) {
          petalSamples.push(await p.evaluate(() => {
            const vis = [...document.querySelectorAll('[data-petal]')].filter(el => { const b = el.getBoundingClientRect(); const o = parseFloat(getComputedStyle(el).opacity); return o > 0.05 && b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth; });
            const textBoxes = [...document.querySelectorAll('[data-testid="names"], [data-testid="salutation"], [data-testid="welcome"], [data-testid="when-where"], [data-testid="event-row"], [data-testid="single-event-action"]')].map(e => e.getBoundingClientRect());
            const crossing = vis.filter(el => { const b = el.getBoundingClientRect(); return textBoxes.some(t => b.left < t.right && b.right > t.left && b.top < t.bottom && b.bottom > t.top); }).length;
            return { n: vis.length, crossing };
          }));
          if (k === 0) anim.push(...await p.evaluate(() => document.getAnimations().map(a => {
            const t = a.effect?.target;
            const kf = a.effect?.getKeyframes?.() || [];
            return { petal: !!t?.closest?.('[data-petal]'), art: t?.closest?.('[data-art]')?.getAttribute('data-art') || null, dur: a.effect?.getTiming?.().duration, props: [...new Set(kf.flatMap(f => Object.keys(f)))], kf: kf.map(f => f.transform || '').join(' '), it: a.effect?.getTiming?.().iterations };
          })));
          await p.waitForTimeout(1000);
        }
        const maxN = Math.max(...petalSamples.map(x => x.n));
        if (maxN > 5) dmo.push(`up to ${maxN} petals visible at once on a phone; keep it to about 2-5`);
        if (maxN < 2) dmo.push(`at most ${maxN} petal visible over 20s; the brief asks for roughly 2-5`);
        const cross = petalSamples.reduce((a, x) => a + x.crossing, 0);
        if (cross) dmo.push(`petals crossed text ${cross} times in 20s; keep a quiet zone around text`);
        const badProps = anim.filter(a => a.props.some(k => !['offset', 'easing', 'composite', 'computedOffset', 'transform', 'opacity'].includes(k)));
        if (badProps.length) dmo.push(`animations change ${[...new Set(badProps.flatMap(a => a.props))].join(', ')}; only transform and opacity`);
        const petalDur = anim.filter(a => a.petal && typeof a.dur === 'number' && a.dur > 3000);
        for (const a of petalDur) if (a.dur < 10000 || a.dur > 22000) { dmo.push(`a petal descent lasts ${Math.round(a.dur / 1000)}s; use 10-22s`); break; }
        if (anim.some(a => a.petal && a.it === Infinity)) dmo.push('a petal loops forever; stagger entries so there is no visible loop reset');
        if (anim.length > 24) dmo.push(`${anim.length} animations running; keep a bounded number of layers`);
        const iris = anim.filter(a => a.art === 'iris');
        for (const a of iris) {
          const degs = [...a.kf.matchAll(/rotate\((-?[\d.]+)deg\)/g)].map(x => Math.abs(+x[1]));
          if (degs.length && Math.max(...degs) > 2) { dmo.push(`iris sways ${Math.max(...degs)}deg; keep it to 1-2deg`); break; }
        }
        // pause
        if (await pause.isVisible().catch(() => false)) {
          await pause.click();
          await p.waitForTimeout(400);
          const running = await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect?.target?.closest?.('[data-petal],[data-art]')).length);
          const state = await p.evaluate(() => document.documentElement.dataset.motion);
          const pressed = await pause.getAttribute('aria-pressed');
          if (running) dmo.push(`${running} flower animations keep running after "Pause flowers"`);
          if (state !== 'paused') dmo.push('html[data-motion] is not "paused" after pausing');
          if (pressed !== 'true') dmo.push('pause control does not report aria-pressed="true"');
          await pause.click();
          await p.waitForTimeout(300);
        }
        // hidden tab
        await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
        await p.waitForTimeout(400);
        const runningHidden = await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect?.target?.closest?.('[data-petal],[data-art]')).length);
        if (runningHidden) dmo.push(`${runningHidden} flower animations keep running on a hidden tab`);
        await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
        // calm while reading details
        const act = p.getByTestId('event-action').first();
        if (await act.isVisible().catch(() => false)) {
          await act.click();
          await p.waitForTimeout(600);
          const st = await p.evaluate(() => document.documentElement.dataset.motion);
          if (!['calm', 'paused'].includes(st)) dmo.push(`motion is "${st}" while reading event details; ease it down ("calm")`);
          if (!(await p.getByTestId('pause-flowers').isVisible().catch(() => false))) dmo.push('"Pause flowers" disappears in the event view');
        }
        add('R-MOTION', dmo.length ? 'fail' : 'pass', 'One quiet breeze: 2-5 petals, 10-22s, transform/opacity only, quiet zone, pause, hidden-tab stop, calm while reading', dmo);
        await c.close();
      }

      // --- reduced motion
      {
        const c = await ctx({ reducedMotion: 'reduce' }); const p = await c.newPage(); watch(p, 'reduced');
        await openInvite(p, base, links.RM001);
        const s = await samples(p, 4500, 40);
        const d = [];
        const mid = s.filter(x => (x.gu > 0.05 && x.gu < 0.95) || (x.en > 0.05 && x.en < 0.95));
        if (mid.length > 1) d.push('names crossfade in reduced motion; switch instantly');
        const firstEn = s.find(x => x.en > 0.95);
        const firstGu = s.find(x => x.gu > 0.95);
        if (!firstGu) d.push('Gujarati never shown in reduced motion');
        if (!firstEn) d.push('English never shown in reduced motion');
        if (firstGu && firstEn && firstEn.t - firstGu.t < C.timing.holdMinMs) d.push('reduced motion switched before the reading interval');
        const running = await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length);
        if (running) d.push(`${running} animations still run with reduced motion`);
        if (await p.locator('[data-petal]').count() && await p.locator('[data-petal]').evaluateAll(els => els.some(e => parseFloat(getComputedStyle(e).opacity) > 0.05))) d.push('loose petals are shown in reduced motion');
        if (!(await p.getByTestId('event-action').first().isVisible().catch(() => false))) d.push('event actions missing in reduced motion');
        const storyUrl = base + C.routes.story;
        const sr = await p.goto(storyUrl).catch(() => null);
        if (sr && sr.status() < 400) {
          const st = await p.locator('[data-art="cereus"]').getAttribute('data-state').catch(() => null);
          if (st !== 'open') d.push('the story does not show the fully open cereus in reduced motion');
        }
        add('R-REDUCED', d.length ? 'fail' : 'pass', 'Reduced motion: still art, one instant name change, open cereus, all content kept', d);
        await c.close();
      }

      // --- no overlay, demo banner
      {
        const c = await ctx(); const p = await c.newPage(); watch(p, 'overlay');
        await openInvite(p, base, links.RM002);
        await p.waitForTimeout(1500);
        const d = [];
        const blocked = await p.evaluate(() => {
          const el = document.querySelector('[data-testid="single-event-action"], [data-testid="event-action"]');
          if (!el) return 'no event action';
          const b = el.getBoundingClientRect();
          const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
          return hit && (hit === el || el.contains(hit)) ? '' : 'event action is covered by another layer';
        });
        if (blocked) d.push(blocked);
        if (await p.locator('audio, video, iframe').count()) d.push('audio, video or iframe on the invitation');
        if (await p.locator('[role="dialog"]:visible').count()) d.push('a dialog covers the invitation on load');
        if (/loading/i.test(await p.evaluate(() => document.body.innerText))) d.push('a "Loading" message is shown');
        add('R-NO-OVERLAY', d.length ? 'fail' : 'pass', 'No gate, overlay, sound or loading ritual over the invitation', d);
        const banner = await p.getByTestId('demo-banner').innerText().catch(() => '');
        add('R-DEMO-BANNER', /sample|demo/i.test(banner) ? 'pass' : 'fail', 'Demo data is clearly labelled as simulated', /sample|demo/i.test(banner) ? [] : ['no visible "Sample data" label while DATA_MODE=demo']);
        await c.close();
      }

      // --- performance on a throttled phone
      {
        const c = await ctx(); const p = await c.newPage(); watch(p, 'perf');
        const cdp = await c.newCDPSession(p);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        await cdp.send('Network.enable');
        await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 });
        await openInvite(p, base, links.RM001);
        await p.waitForTimeout(6000);
        await p.getByTestId('event-action').first().click().catch(() => {});
        await p.waitForTimeout(800);
        const m = await p.evaluate(() => window.__qa);
        const d = [];
        if (!(m.lcp > 0)) d.push('LCP was not measured');
        else if (m.lcp > C.perf.lcpMs) d.push(`LCP ${Math.round(m.lcp)}ms > ${C.perf.lcpMs}ms on slow 4G with 4x CPU`);
        if (m.cls > C.perf.cls) d.push(`CLS ${m.cls.toFixed(3)} > ${C.perf.cls}`);
        // INP counts real interactions only (taps, clicks, keys carry an interactionId); hover events do not.
        const inp = Math.max(0, ...m.events.filter(e => e.id > 0).map(e => e.d));
        if (inp > C.perf.inpMs) d.push(`slowest interaction ${Math.round(inp)}ms > ${C.perf.inpMs}ms`);
        add('R-PERF', d.length ? 'fail' : 'pass', 'Lab check: LCP ≤ 2.5s, CLS ≤ 0.1, INP ≤ 200ms (real devices still to test)', d);
        await c.close();
      }
    } finally {
      add('R-CONSOLE', errors.length ? 'fail' : 'pass', 'No console errors or page crashes', [...new Set(errors)].slice(0, 15));
      add('R-NO-THIRD-PARTY', thirdParty.length ? 'fail' : 'pass', 'No requests to any other host', [...new Set(thirdParty)].slice(0, 15));
      add('R-NO-FAILED-REQUESTS', failed.length ? 'fail' : 'pass', 'No failed requests', [...new Set(failed)].slice(0, 15));
      await browser.close();
    }
    return results;
  });

  if (res.na) return [result('R-SITE', 'na', 'Browser checks', [res.na])];
  if (res.error) return [result('R-SITE', 'fail', 'Site builds and starts', [res.error])];
  return res.value;
}
