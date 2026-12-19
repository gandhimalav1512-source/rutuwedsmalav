#!/usr/bin/env node
// Proves the gate works: every rule must catch its "bad" example, a clean example site must pass,
// and every hook must give the right answer to a synthetic tool call.
// Fixtures are generated into a temporary folder, so nothing bad is ever committed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const Q = path.resolve(HERE, '..');
const ROOT = path.resolve(Q, '..', '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'rm-gate-'));
const BAD = path.join(TMP, 'bad'), GOOD = path.join(TMP, 'good'), STATE = path.join(TMP, 'state');
const env = { ...process.env, QUALITY_SITE: GOOD, QUALITY_STATE: STATE };
process.env.QUALITY_STATE = STATE; // keep the real cache untouched
const { checkFile, runGate } = await import('../gate.mjs');
const { RULES, TREE_RULES, DEMO_CSV } = await import('../static-rules.mjs');

let failures = 0;
const ok = (cond, msg) => { if (!cond) { failures++; console.log(`  ✗ ${msg}`); } else console.log(`  ✓ ${msg}`); };
const put = (root, rel, text) => { const p = path.join(root, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); return p; };

// Strings that would trip GitHub secret scanning or look like personal data are assembled at run time.
const JWT = ['eyJ', 'a'.repeat(24), '.', 'b'.repeat(24), '.', 'c'.repeat(12)].join('');
const PHONE = '98' + '76543210';
const EMAIL = 'mira' + '@' + 'gmail.com';
const GU = 'ઋતુ અને માલવ';

// ---------------------------------------------------------------- bad cases: [rule, file, content]
const bad = [
  ['ART-ONLY-SUBJECTS', 'src/components/HeartDivider.tsx', 'export const X = () => <div />;\n'],
  ['ART-ONLY-SUBJECTS', 'src/app/a.css', '.butterfly { opacity: 1; }\n'],
  ['ART-ONLY-SUBJECTS', 'src/app/b.tsx', 'export const X = () => <p>With love \u2764</p>;\n'],
  ['ART-ONLY-SUBJECTS', 'src/app/c.css', '@keyframes twinkle { to { opacity: 0; } }\n'],
  ['ART-ONLY-SUBJECTS', 'public/art/rose-1.webp', 'x'],
  ['ART-ONLY-SUBJECTS', 'src/app/d.tsx', 'export const X = () => <img alt="peony" src="/art/branch.webp" />;\n'],
  ['ART-ONLY-SUBJECTS', 'src/app/e.tsx', 'export const X = () => <span>\u2726</span>;\n'],
  ['ART-NO-PHOTOS', 'public/art/branch.jpg', 'x'],
  ['ART-NO-PHOTOS', 'public/art/source-painting.png', 'x'],
  ['ART-NO-STRETCH', 'src/app/f.css', 'img { object-fit: fill; }\n'],
  ['ART-NO-STRETCH', 'src/app/g.tsx', 'export const X = () => <svg preserveAspectRatio="none" />;\n'],
  ['DESIGN-PALETTE', 'src/app/h.css', '.a { color: #ffffff; }\n'],
  ['DESIGN-PALETTE', 'src/app/i.tsx', 'export const X = () => <p style={{ color: "#123456" }} />;\n'],
  ['DESIGN-PALETTE', 'src/app/j.css', '.a { color: rgb(1, 2, 3); }\n'],
  ['DESIGN-PALETTE', 'src/app/k.css', '.a { color: hsl(10 20% 30%); }\n'],
  ['DESIGN-PALETTE', 'src/app/l.css', '.a { background: white; }\n'],
  ['DESIGN-FONTS', 'src/app/m.css', '@import url(https://fonts.googleapis.com/css2?family=Inter);\n'],
  ['DESIGN-FONTS', 'src/app/n.css', '.a { font-family: Arial, sans-serif; }\n'],
  ['DESIGN-FONTS', 'src/app/o.css', '@font-face { font-family: "Source Sans 3"; src: url(/fonts/source-sans-3.ttf); }\n'],
  ['DESIGN-FONTS', 'src/app/p.css', '@font-face { font-family: "Noto Serif Gujarati"; font-weight: 400; src: url(/fonts/noto-serif-gujarati-400.woff2); }\n'],
  ['DESIGN-FONTS', 'src/app/q.tsx', 'import { Inter } from "next/font/google";\nexport const f = Inter;\n'],
  ['DESIGN-MIN-SIZE', 'src/app/r.css', '.note { font-size: 14px; }\n'],
  ['DESIGN-MIN-SIZE', 'src/app/s.css', 'body { font-size: 16px; }\n'],
  ['DESIGN-MIN-SIZE', 'src/app/t.css', '.fine { font-size: clamp(0.75rem, 2vw, 1.2rem); }\n'],
  ['DESIGN-MIN-SIZE', 'src/app/u.tsx', 'export const X = () => <p style={{ fontSize: 12 }} />;\n'],
  ['DESIGN-NO-GLASS-PANELS-ICONS', 'src/app/v.css', '.sheet { backdrop-filter: blur(4px); }\n'],
  ['DESIGN-NO-GLASS-PANELS-ICONS', 'src/app/w.tsx', 'import { MapPin } from "lucide-react";\nexport const X = MapPin;\n'],
  ['COPY-NO-SLOGANS', 'src/app/y.tsx', 'export const X = () => <h2>Save the Date</h2>;\n'],
  ['COPY-NO-SLOGANS', 'content/story.json', '{"items":[{"status":"draft","text":"Happily ever after"}]}\n'],
  ['COPY-NO-INVENTED-RELATIONSHIPS', 'src/lib/greet.ts', 'export const greeting = "Dear Aunty";\n'],
  ['FIRST-SECONDS-NO-GATE', 'src/app/z.tsx', 'export const X = () => <audio src="/song.mp3" />;\n'],
  ['FIRST-SECONDS-NO-GATE', 'src/app/z2.tsx', 'export const X = () => <iframe src="/map" />;\n'],
  ['FIRST-SECONDS-NO-GATE', 'src/app/z3.tsx', 'export const X = () => <button>Tap to enter</button>;\n'],
  ['FIRST-SECONDS-NO-GATE', 'src/app/z4.tsx', 'export const X = () => <div className="splash" />;\n'],
  ['GU-LANG', 'src/app/gu1.css', '.names-gu { letter-spacing: 0.1em; }\n'],
  ['GU-LANG', 'src/app/gu2.tsx', `export const X = () => <h1>${GU}</h1>;\n`],
  ['GU-LANG', 'src/app/gu3.tsx', 'export const letters = (s: string) => s.split("");\n'],
  ['MOTION-TRANSFORM-OPACITY', 'src/app/m1.css', '@keyframes drift { to { top: 10px; } }\n'],
  ['MOTION-TRANSFORM-OPACITY', 'src/app/m2.css', '.a { transition: all 1s; }\n'],
  ['MOTION-TRANSFORM-OPACITY', 'src/app/m3.css', '.a { transition: 1s ease; }\n'],
  ['MOTION-TRANSFORM-OPACITY', 'src/app/m4.css', '.a { will-change: top; }\n'],
  ['MOTION-TRANSFORM-OPACITY', 'src/app/m5.ts', 'export const go = (el: HTMLElement) => el.animate([{ left: "0px" }, { left: "9px" }], 100);\n'],
  ['MOTION-TRANSFORM-OPACITY', 'src/app/m6.ts', 'export const go = (el: HTMLElement) => { el.style.top = "1px"; };\n'],
  ['MOTION-TRANSFORM-OPACITY', 'src/app/m7.ts', 'import Lenis from "lenis";\nexport const s = new Lenis();\n'],
  ['MOTION-TRANSFORM-OPACITY', 'src/app/m8.css', 'html { overflow: hidden; }\n'],
  ['MOTION-TRANSFORM-OPACITY', 'src/app/m9.css', '.story { scroll-snap-type: y mandatory; }\n'],
  ['MOTION-IRIS-CEREUS', 'src/app/ic1.css', '@keyframes iris-sway { from { transform: rotate(-5deg); } to { transform: rotate(5deg); } }\n'],
  ['MOTION-IRIS-CEREUS', 'src/app/ic2.css', '.cereus-outer { animation: cereus-open 4s ease-out infinite; }\n'],
  ['MOTION-IRIS-CEREUS', 'src/app/ic3.css', '.cereus-outer { animation: cereus-open 8s ease-out 1; }\n'],
  ['SEC-NO-THIRD-PARTY', 'src/app/t1.tsx', 'import posthog from "posthog-js";\nexport const p = posthog;\n'],
  ['SEC-NO-THIRD-PARTY', 'src/app/t2.tsx', 'export const X = () => <script src="https://cdn.example.com/a.js" />;\n'],
  ['SEC-NO-THIRD-PARTY', 'src/app/t3.css', '.a { background-image: url("https://cdn.example.com/a.png"); }\n'],
  ['SEC-NO-THIRD-PARTY', 'src/app/t4.ts', 'export const go = () => fetch("https://api.example.com/x");\n'],
  ['SEC-SECRETS', 'src/app/s1.ts', 'export const k = process.env.NEXT_PUBLIC_SUPABASE_SERVICE_KEY;\n'],
  ['SEC-SECRETS', 'src/app/s2.ts', `export const k = "${JWT}";\n`],
  ['SEC-SECRETS', 'src/app/s3.ts', 'export const k = process.env.SUPABASE_SERVICE_ROLE_KEY;\n'],
  ['SEC-SECRETS', 'src/server/db.ts', 'export const db = 1;\n'],
  ['SEC-SECRETS', 'src/app/s4.tsx', '"use client";\nimport { db } from "@/server/db";\nexport const X = () => db;\n'],
  ['SEC-SECRETS', 'src/server/links.ts', 'import "server-only";\nexport const make = () => Math.random().toString(36);\n'],
  ['SEC-SECRETS', 'src/server/links2.ts', 'import "server-only";\nimport { randomBytes } from "node:crypto";\nexport const make = () => randomBytes(16);\n'],
  ['SEC-LINK-HANDLING', 'src/app/l1.ts', 'export const save = (p: string) => localStorage.setItem("party", p);\n'],
  ['SEC-LINK-HANDLING', 'src/app/l2.ts', 'export const save = (p: string) => sessionStorage.setItem("x", p);\n'],
  ['SEC-LINK-HANDLING', 'src/app/l3.ts', 'export const url = (s: string) => "/i?token=" + s;\n'],
  ['SEC-LINK-HANDLING', 'src/app/l4.ts', 'export const read = (u: URL) => u.searchParams.get("token");\n'],
  ['SEC-LINK-HANDLING', 'src/app/l5.ts', 'export const go = (s: string) => console.log(s);\n'],
  ['SEC-LINK-HANDLING', 'src/app/api/session/route.ts', 'export async function GET() { return new Response("ok"); }\n'],
  ['SEC-DATABASE', 'supabase/migrations/0001_a.sql', 'create table invitations (id uuid primary key);\n'],
  ['SEC-DATABASE', 'supabase/migrations/0002_b.sql', 'create table links (id uuid, token text);\nalter table links enable row level security;\n'],
  ['SEC-DATABASE', 'supabase/migrations/0003_c.sql', 'grant select on invitations to anon;\n'],
  ['SEC-DATABASE', 'supabase/migrations/0004_d.sql', 'create policy p on invitations for select using (true);\n'],
  ['DATA-NO-REAL-GUESTS', 'guests.csv', 'invite_id,salutation\nX1,"Dear Patel family,"\n'],
  ['DATA-NO-REAL-GUESTS', 'tests/fixtures/import.csv', 'invite_id,salutation\nMEHTA,"Dear Mehta family,"\n'],
  ['DATA-NO-REAL-GUESTS', 'src/app/d1.ts', `export const help = "${PHONE}";\n`],
  ['DATA-NO-REAL-GUESTS', 'src/app/d2.ts', `export const help = "${EMAIL}";\n`],
];

console.log('\n1. Every rule catches its bad examples');
const seenRules = new Set();
for (const [rule, rel, text] of bad) {
  const abs = put(BAD, rel, text);
  const vs = checkFile(abs, BAD);
  const hit = vs.some(v => v.rule === rule);
  if (hit) seenRules.add(rule);
  ok(hit, `${rule} catches ${rel}${hit ? '' : `  (got: ${vs.map(v => v.rule).join(', ') || 'nothing'})`}`);
}
for (const r of RULES) ok(seenRules.has(r.id), `rule ${r.id} has at least one bad example`);

// ---------------------------------------------------------------- good site
const good = {
  'package.json': JSON.stringify({ name: 'selftest-good', private: true }, null, 2),
  '.env.example': 'DATA_MODE=demo\nSUPABASE_URL=\nSUPABASE_SERVICE_ROLE_KEY=\nLINK_PEPPER=\n',
  'next.config.ts': `const headers = [
  { key: "Cache-Control", value: "private, no-store" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Content-Security-Policy", value: "default-src 'self'; frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
];
export default { async headers() { return [{ source: "/:path*", headers }]; } };
`,
  'fixtures/demo-invitations.csv': DEMO_CSV,
  'fixtures/template.csv': 'invite_id,salutation,party_size,personal_note,sangeet,wedding,reception\n',
  'tests/fixtures/import.csv': 'invite_id,salutation,party_size\nRM001,"Dear Mehta family,",4\nTEST-GU,"પ્રિય શાહ પરિવાર,",2\n',
  'public/fonts/noto-serif-gujarati-500.woff2': 'x',
  'public/fonts/cormorant-garamond-600.woff2': 'x',
  'public/fonts/source-sans-3-400.woff2': 'x',
  'public/fonts/OFL.txt': 'Noto Serif Gujarati, Cormorant Garamond and Source Sans 3 are licensed under the SIL Open Font License 1.1.\n',
  'public/art/branch-cherry.webp': 'x',
  'public/art/petal-1.webp': 'x',
  'public/art/cereus-outer.webp': 'x',
  'content/story.json': JSON.stringify({ items: [{ status: 'fixture', text: 'Sample passage for layout only.' }] }),
  'src/app/card.css': '.event-card { border-radius: 28px; color: #86672F; }\n',
  'src/app/c.tsx': 'export const C = () => <section data-testid="countdown" className="countdown" />;\n',
  'src/app/globals.css': `@font-face { font-family: "Noto Serif Gujarati"; font-weight: 500; src: url(/fonts/noto-serif-gujarati-500.woff2) format("woff2"); font-display: swap; }
@font-face { font-family: "Cormorant Garamond"; font-weight: 600; src: url(/fonts/cormorant-garamond-600.woff2) format("woff2"); font-display: swap; }
@font-face { font-family: "Source Sans 3"; font-weight: 400; src: url(/fonts/source-sans-3-400.woff2) format("woff2"); font-display: swap; }
:root { --paper: #FCF5E9; --ink: #302638; --cherry: #E9ABAE; --iris: #66518B; --twilight: #343451; --luminous: #FFFCF4; }
body { font-family: "Source Sans 3", sans-serif; font-size: 18px; color: var(--ink); background: var(--paper); }
.names-gu { font-family: "Noto Serif Gujarati", serif; letter-spacing: normal; }
.names-en { font-family: "Cormorant Garamond", serif; font-size: clamp(2.4rem, 9vw, 4rem); transition: opacity 800ms ease; }
.event-row { border-bottom: 1px solid var(--ink); font-size: 18px; }
.pause-flowers { border-radius: 999px; font-size: 16px; }
[data-petal] { will-change: transform, opacity; }
@keyframes petal-fall { from { transform: translate3d(0, -10vh, 0) rotate(0deg); opacity: 0; } to { transform: translate3d(4vw, 110vh, 0) rotate(240deg); opacity: 0; } }
@keyframes iris-sway { from { transform: rotate(-1.5deg); } to { transform: rotate(1.5deg); } }
.cereus-outer { animation: cereus-open 2.4s ease-out 1 both; }
@keyframes cereus-open { from { transform: scale(0.6); opacity: 0; } to { transform: none; opacity: 1; } }
@media (prefers-reduced-motion: reduce) { [data-petal] { display: none; } }
`,
  'src/app/i/page.tsx': `"use client";
import { useEffect, useState } from "react";
export default function Invitation() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const secret = location.hash.slice(1);
    history.replaceState(null, "", location.pathname);
    fetch("/api/session", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ secret }) }).then(() => setReady(true));
    localStorage.setItem("rm.names-seen", "1");
    const stop = () => document.documentElement.dataset.motion = document.hidden ? "paused" : "on";
    document.addEventListener("visibilitychange", stop);
    const io = new IntersectionObserver(() => {});
    return () => { document.removeEventListener("visibilitychange", stop); io.disconnect(); };
  }, []);
  return (
    <main>
      <h1 data-testid="names"><span lang="gu" className="names-gu" data-testid="names-gu">${GU}</span><span lang="en" className="names-en" data-testid="names-en">Rutu &amp; Malav</span></h1>
      {ready && <p data-testid="welcome">We’re getting married, and we’d love to have you all with us.</p>}
      <button className="pause-flowers" data-testid="pause-flowers" aria-pressed="false">Pause flowers</button>
    </main>
  );
}
`,
  'src/app/api/session/route.ts': `import { cookies } from "next/headers";
const hits = new Map<string, number>();
export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin) return new Response(null, { status: 403 });
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  const n = (hits.get(ip) ?? 0) + 1; hits.set(ip, n);
  if (n > 20) return new Response(null, { status: 429 }); // rate limit
  (await cookies()).set("rm_session", "opaque", { httpOnly: true, sameSite: "strict", secure: true, path: "/" });
  return new Response(null, { status: 204 });
}
`,
  'src/server/links.ts': `import "server-only";
import { randomBytes, createHmac } from "node:crypto";
export const newSecret = () => randomBytes(32).toString("base64url");
export const digest = (s: string) => createHmac("sha256", process.env.LINK_PEPPER ?? "").update(s).digest();
export const serviceKey = () => process.env.SUPABASE_SERVICE_ROLE_KEY;
`,
  'supabase/migrations/0001_init.sql': `create table invitations (id uuid primary key, salutation text not null);
alter table invitations enable row level security;
create table invitation_links (id uuid primary key, invitation_id uuid references invitations, token_digest bytea not null unique, version int not null);
alter table invitation_links enable row level security;
revoke all on invitations, invitation_links from anon, authenticated;
`,
};
console.log('\n2. A clean example site passes every file and tree check');
for (const [rel, text] of Object.entries(good)) put(GOOD, rel, text);
let goodViolations = [];
for (const rel of Object.keys(good)) goodViolations.push(...checkFile(path.join(GOOD, rel), GOOD));
ok(goodViolations.length === 0, `no file violations in the clean site${goodViolations.length ? ':\n      ' + goodViolations.map(v => `${v.rule} ${v.file}:${v.line} ${v.msg}`).join('\n      ') : ''}`);
const g = await runGate({ mode: 'dev', siteRoot: GOOD, staticOnly: true, noCache: true });
const fails = g.results.filter(r => r.status === 'fail');
ok(fails.length === 0, `dev gate on the clean site has no failures${fails.length ? ': ' + fails.map(r => `${r.id} (${r.details.slice(0, 2).join('; ')})`).join(' | ') : ''}`);
for (const r of TREE_RULES) {
  const res = g.results.find(x => x.id === r.id);
  ok(res && res.status === 'pass', `tree rule ${r.id} runs and passes on the clean site (${res?.status})`);
}
const gl = await runGate({ mode: 'launch', siteRoot: GOOD, staticOnly: true, noCache: true });
ok(gl.results.find(r => r.id === 'CONTENT-APPROVAL')?.status === 'fail', 'launch mode refuses fixture content in the story');
ok(gl.results.find(r => r.id === 'LAUNCH-REAL-SITE')?.status === 'fail', 'launch mode refuses to run on anything but the real site/');
ok(gl.results.some(r => r.id.startsWith('SO-') && r.status === 'fail'), 'launch mode fails while sign-offs are unticked');

console.log('\n3. Tree rules catch a missing piece');
const brokenCtx = path.join(TMP, 'broken');
for (const [rel, text] of Object.entries(good)) put(brokenCtx, rel, text);
put(brokenCtx, 'fixtures/demo-invitations.csv', DEMO_CSV.replace('RM004', 'RM005'));
put(brokenCtx, 'next.config.ts', 'export default {};\n');
put(brokenCtx, 'src/app/i/page.tsx', good['src/app/i/page.tsx'].replace('history.replaceState(null, "", location.pathname);', '').replace('Pause flowers', 'Stop'));
const gb = await runGate({ mode: 'dev', siteRoot: brokenCtx, staticOnly: true, noCache: true });
for (const id of ['DATA-DEMO-CSV', 'SEC-HEADERS-CONFIG', 'SEC-FRAGMENT-FLOW', 'MOTION-CONTROLS']) ok(gb.results.find(r => r.id === id)?.status === 'fail', `${id} fails when its piece is missing`);

// ---------------------------------------------------------------- hooks
console.log('\n4. Hooks answer synthetic tool calls correctly');
const hook = (name, input) => {
  const r = spawnSync('node', [path.join(Q, 'hooks', name)], { input: JSON.stringify(input), encoding: 'utf8', env, cwd: ROOT });
  let out = null;
  try { out = r.stdout.trim() ? JSON.parse(r.stdout) : null; } catch { out = { unparsable: r.stdout }; }
  return { code: r.status, out, err: r.stderr };
};
const decision = h => h.out?.hookSpecificOutput?.permissionDecision ?? null;

const badEdit = put(GOOD, 'src/app/oops.css', '.a { color: #ffffff; font-size: 12px; }\n');
let h = hook('post-edit.mjs', { tool_name: 'Edit', tool_input: { file_path: badEdit }, cwd: ROOT });
ok(h.code === 0 && h.out?.decision === 'block' && /DESIGN-PALETTE/.test(h.out.reason) && /DESIGN-MIN-SIZE/.test(h.out.reason), 'post-edit blocks a bad CSS edit and names both rules');
fs.writeFileSync(badEdit, '.a { color: var(--ink); font-size: 18px; }\n');
h = hook('post-edit.mjs', { tool_name: 'Edit', tool_input: { file_path: badEdit }, cwd: ROOT });
ok(h.code === 0 && h.out === null, 'post-edit stays silent once the edit is fixed');
h = hook('post-edit.mjs', { tool_name: 'Write', tool_input: { file_path: path.join(ROOT, 'README.md') }, cwd: ROOT });
ok(h.out === null, 'post-edit ignores files outside site/');

fs.mkdirSync(STATE, { recursive: true });
fs.writeFileSync(path.join(STATE, 'last-scan.json'), JSON.stringify({ t: Date.now() - 1000 }));
put(GOOD, 'src/app/shell.tsx', 'export const X = () => <h2>Save the date</h2>;\n');
h = hook('post-bash.mjs', { tool_name: 'Bash', tool_input: { command: 'cat > site/src/app/shell.tsx' }, cwd: ROOT });
ok(h.out?.decision === 'block' && /COPY-NO-SLOGANS/.test(h.out.reason), 'post-bash catches a bad file written by a shell command');
fs.writeFileSync(path.join(GOOD, 'src/app/shell.tsx'), 'export const X = () => <h2>Rutu &amp; Malav</h2>;\n');
h = hook('post-bash.mjs', { tool_name: 'Bash', tool_input: { command: 'ls' }, cwd: ROOT });
ok(h.out === null, 'post-bash stays silent when nothing new is wrong');

const g1 = (cmd) => hook('guard.mjs', { tool_name: 'Bash', tool_input: { command: cmd }, cwd: ROOT });
const gf = (tool, file) => hook('guard.mjs', { tool_name: tool, tool_input: { file_path: file }, cwd: ROOT });
ok(decision(gf('Edit', path.join(Q, 'SIGNOFF.md'))) === 'deny', 'guard denies editing SIGNOFF.md');
ok(decision(gf('Write', path.join(Q, 'SIGNOFF.md'))) === 'deny', 'guard denies rewriting SIGNOFF.md');
ok(decision(g1("sed -i 's/\\[ \\]/[x]/' .claude/quality/SIGNOFF.md")) === 'deny', 'guard denies ticking sign-offs with sed');
ok(decision(g1('echo "- [x] SO-ART" >> .claude/quality/SIGNOFF.md')) === 'deny', 'guard denies ticking sign-offs with a redirect');
ok(decision(g1('cat .claude/quality/SIGNOFF.md')) === null, 'guard allows reading SIGNOFF.md');
ok(decision(g1('git log -1 -- .claude/quality/SIGNOFF.md')) === null, 'guard allows git log on SIGNOFF.md');
ok(decision(gf('Edit', path.join(Q, 'static-rules.mjs'))) === 'ask', 'guard asks before the rules are changed');
ok(decision(gf('Edit', path.join(ROOT, '.claude', 'settings.json'))) === 'ask', 'guard asks before settings.json is changed');
ok(decision(g1("sed -i 's/a/b/' .claude/quality/gate.mjs")) === 'ask', 'guard asks before the gate is changed from the shell');
ok(decision(g1('cd .claude/quality && sed -i s/a/b/ gate.mjs')) === 'ask', 'guard asks even after cd into the gate folder');
ok(decision(g1('node .claude/quality/gate.mjs')) === null, 'guard allows running the gate');
ok(decision(g1('git commit --no-verify -m x')) === 'deny', 'guard denies --no-verify');
ok(decision(g1('git config core.hooksPath /dev/null')) === 'deny', 'guard denies switching git hooks off');
ok(decision(g1('git -c core.hooksPath=/dev/null push origin main')) === 'deny', 'guard denies one-off hook bypass');
ok(decision(g1('HUSKY=0 git push')) === 'deny', 'guard denies HUSKY=0');
ok(decision(g1('jq ".disableAllHooks=true" .claude/settings.json > x')) === 'deny', 'guard denies disableAllHooks');
ok(decision(g1('echo {} > .claude/settings.local.json')) === 'deny', 'guard denies rewriting settings from the shell');
ok(decision(g1("sed -i 's/Stop//' .claude/settings.json")) === 'deny', 'guard denies editing settings with sed');
ok(decision(g1('git add .claude/settings.json')) !== 'deny', 'guard lets the settings file be staged for a commit');
ok(decision(g1('QUALITY_SITE=/tmp/x git push origin main')) === 'deny', 'guard denies pointing the gate at another folder');
ok(decision(g1('npx vercel --prod')) === 'deny', 'guard denies a production deploy while the launch gate fails');
ok(decision(g1('vercel deploy')) === 'ask', 'guard asks before a Vercel preview');
// the open sample address: fictional guests only, from site/, linked to the sample project
const reasonOf = h => h.out?.hookSpecificOutput?.permissionDecisionReason || '';
const CLI = '/opt/vc/node_modules/.bin/vercel';
const sampleCmd = `cd ${GOOD} && ${CLI} deploy --prod --yes --token t --env DATA_MODE=demo --build-env DATA_MODE=demo > out.json 2> err.txt`;
put(GOOD, '.vercel/project.json', JSON.stringify({ projectId: 'prj_x', orgId: 'team_x', projectName: 'rutuwedsmalav-invitation' }));
h = g1(sampleCmd);
ok(decision(h) === 'ask' && /open sample address/.test(reasonOf(h)), 'guard asks before updating the open sample address with fictional guests');
ok(decision(g1(`cd ${GOOD} && npx vercel@68.6.0 deploy --prod --env=DATA_MODE=demo`)) === 'ask', 'guard accepts a pinned npx CLI for the sample');
ok(decision(g1(`cd ${GOOD} && ${CLI} deploy --prod --yes`)) === 'deny', 'guard denies a sample update without DATA_MODE=demo');
ok(decision(g1(`cd ${GOOD} && ${CLI} deploy --prod --env DATA_MODE=demo --env DATA_MODE=production`)) === 'deny', 'guard denies a sample update carrying real-data settings');
ok(decision(g1(`V=${CLI} && cd ${GOOD} && $V deploy --prod --env DATA_MODE=demo`)) === 'deny', 'guard denies a production deploy hidden behind a variable');
ok(decision(g1(`${CLI} deploy --prod --env DATA_MODE=demo`)) === 'deny', 'guard denies a sample update from outside site/');
ok(decision(g1(`cd ${GOOD} && ${CLI} alias set x.vercel.app rutuwedsmalav.com`)) === 'deny', 'guard denies pointing a domain at a deployment');
put(GOOD, '.vercel/project.json', JSON.stringify({ projectName: 'something-else' }));
ok(decision(g1(sampleCmd)) === 'deny', 'guard denies a --prod deploy to any other Vercel project');
fs.rmSync(path.join(GOOD, '.vercel'), { recursive: true, force: true });
ok(decision(g1('supabase db push')) === 'ask', 'guard asks before changing a hosted database');
ok(decision(g1('gh pr merge 3 --merge')) === 'ask', 'guard asks before merging on GitHub');
ok(decision(g1('gh api -X PUT repos/o/r/pulls/3/merge')) === 'ask', 'guard asks before GitHub API writes');
ok(decision(g1('curl -X POST https://graph.facebook.com/v19.0/1/messages')) === 'ask', 'guard asks before contacting guests on WhatsApp');
ok(decision(g1('curl -X PUT https://api.godaddy.com/v1/domains/x/records')) === 'ask', 'guard asks before changing DNS');
ok(decision(g1('git status')) === null, 'guard stays out of the way for ordinary commands');

// pushes: simulated against the real repository's refs
let hasSiteOnHead = spawnSync('git', ['cat-file', '-e', 'HEAD:site'], { cwd: ROOT }).status === 0;
if (!hasSiteOnHead) {
  ok(decision(g1('git push origin HEAD:main')) === null, 'guard leaves a push of the coming-soon page (no site/) to normal approval');
} else {
  ok(decision(g1('git push origin HEAD:main')) === 'deny', 'guard denies pushing the invitation to main while the launch gate fails');
}

const stopState = path.join(STATE, 'stop.json');
const STOPSITE = path.join(TMP, 'stopsite');
const sh = () => { const r = spawnSync('node', [path.join(Q, 'hooks', 'stop.mjs')], { input: JSON.stringify({ hook_event_name: 'Stop', stop_hook_active: false }), encoding: 'utf8', env: { ...env, QUALITY_SITE: STOPSITE }, cwd: ROOT }); let out = null; try { out = r.stdout.trim() ? JSON.parse(r.stdout) : null; } catch { out = { unparsable: r.stdout }; } return { code: r.status, out }; };
put(STOPSITE, 'styles/oops2.css', '.a { color: #ffffff; }\n');
h = sh();
ok(h.out?.decision === 'block' && /DESIGN-PALETTE/.test(h.out.reason), 'stop blocks finishing while a check fails');
for (let i = 0; i < 8; i++) h = sh();
ok(!h.out?.decision && /after 8 attempts/.test(h.out?.systemMessage || ''), 'stop lets the turn end after 8 blocks on the same failure, with a message');
fs.writeFileSync(path.join(STOPSITE, 'styles/oops2.css'), '.a { color: var(--ink); }\n');
h = sh();
ok(!h.out?.decision, 'stop allows finishing once the failure is fixed');
ok(JSON.parse(fs.readFileSync(stopState, 'utf8')).count === 0, 'stop resets its counter after a pass');

// pre-push (git hook) syntax and the coming-soon allowance
const pp = spawnSync('bash', ['-n', path.join(ROOT, '.githooks', 'pre-push')]);
ok(pp.status === 0, '.githooks/pre-push is valid bash');
const ss = spawnSync('bash', [path.join(Q, 'hooks', 'session-start.sh')], { encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: ROOT } });
let ssOut = null; try { ssOut = JSON.parse(ss.stdout); } catch {}
ok(ss.status === 0 && /Quality gate is active/.test(ssOut?.hookSpecificOutput?.additionalContext || ''), 'session-start prints valid context');
const hp = spawnSync('git', ['config', '--get', 'core.hooksPath'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
ok(hp === '.githooks', `session-start points git at .githooks (core.hooksPath=${hp || 'unset'})`);

console.log('\n5. The contrast meter reads real screenshots correctly');
try {
  const { decodePNG } = await import('../runtime.mjs');
  const { contrast } = await import('../lib.mjs');
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  let pw; try { pw = req('playwright'); } catch { pw = req(path.join(spawnSync('npm', ['root', '-g'], { encoding: 'utf8' }).stdout.trim(), 'playwright')); }
  const b = await pw.chromium.launch(); const p = await b.newPage({ viewport: { width: 64, height: 32 } });
  await p.setContent('<body style="margin:0;background:#FCF5E9"><div style="width:32px;height:32px;background:#302638"></div></body>');
  const img = decodePNG(await p.screenshot());
  const px = (x, y) => [...img.data.slice((y * img.w + x) * 3, (y * img.w + x) * 3 + 3)];
  ok(img.w === 64 && img.h === 32, `decoded a ${img.w}x${img.h} screenshot`);
  ok(px(48, 16).join() === '252,245,233', `paper pixel reads #FCF5E9 (${px(48, 16).join()})`);
  ok(px(8, 16).join() === '48,38,56', `ink pixel reads #302638 (${px(8, 16).join()})`);
  const c = contrast([48, 38, 56], [252, 245, 233]);
  ok(c > 13 && c < 15, `ink on paper measures ${c.toFixed(2)}:1`);
  ok(contrast([233, 171, 174], [252, 245, 233]) < 3, 'cherry on paper is correctly flagged as too faint for text');
  await b.close();
} catch (e) { ok(false, `contrast meter crashed: ${e.message}`); }

console.log(`\n${failures ? `${failures} self-test failure(s)` : 'All self-tests passed'}  (fixtures in ${TMP})`);
process.exit(failures ? 1 : 0);
