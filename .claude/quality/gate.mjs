#!/usr/bin/env node
// The quality gate. One command answers: does the invitation follow every instruction in BRIEF.md?
//
//   node .claude/quality/gate.mjs                 dev mode: unbuilt features are "na", sign-offs are "waiting"
//   node .claude/quality/gate.mjs --mode launch   launch mode: everything must pass, including your sign-offs
//   --static-only   file checks only (no build, no browser, no tests)
//   --file <path>   check one file (used after every edit)
//   --json          machine-readable output
//   --site <dir>    check another site folder (used by the self-test)
//   --no-cache      ignore cached results
//
// Exit codes: 0 all pass · 1 something fails · 2 nothing fails but sign-offs are still waiting on you.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync, execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ROOT, SITE, SITE_OVERRIDDEN, QUALITY_DIR, STATE_DIR, walk, fileInfo, hashFiles, readJSON, writeJSON, result } from './lib.mjs';
import { RULES, TREE_RULES, makeCtx, runFileRules } from './static-rules.mjs';

const CONTRACT = readJSON(path.join(QUALITY_DIR, 'contract.json'));
const SIGNOFF = path.join(QUALITY_DIR, 'SIGNOFF.md');
const REQUIRED_SIGNOFFS = ['SO-GUJARATI', 'SO-ENGLISH', 'SO-HOSTS', 'SO-EVENTS', 'SO-RM004', 'SO-STORY', 'SO-TRIVIA', 'SO-FAQ', 'SO-ART', 'SO-DEVICE', 'SO-PROD-TEST', 'SO-PAID', 'SO-DNS', 'SO-PUBLISH'];
export const DEFAULT_GUJARATI = 'ઋતુ અને માલવ';

// ---------------------------------------------------------------- files
export function collectFiles(siteRoot = SITE) {
  return [...walk(siteRoot)]
    .filter(a => !a.endsWith(`${path.sep}.demo-links.json`))
    .map(a => fileInfo(a, siteRoot));
}

const fmt = viol => `${viol.file}:${viol.line}  ${viol.msg}`;

export function checkFile(abs, siteRoot = SITE) {
  const rel = path.relative(siteRoot, abs);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return [];
  if (rel.split(path.sep).some(p => ['node_modules', '.next', '.git'].includes(p))) return [];
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) return [];
  const f = fileInfo(abs, siteRoot);
  return runFileRules(f).map(viol => ({ ...viol, quote: RULES.find(r => r.id === viol.rule)?.quote }));
}

// ---------------------------------------------------------------- static
function staticResults(files, ctx) {
  const out = [];
  const byRule = new Map(RULES.map(r => [r.id, []]));
  for (const f of files) for (const viol of runFileRules(f)) byRule.get(viol.rule).push(viol);
  for (const r of RULES) {
    const vs = byRule.get(r.id);
    if (!ctx.hasSite) { out.push(result(r.id, 'na', r.title, ['site/ has not been created yet'], { quote: r.quote })); continue; }
    out.push(result(r.id, vs.length ? 'fail' : 'pass', r.title, vs.map(fmt), { quote: r.quote }));
  }
  for (const r of TREE_RULES) {
    let applies = false;
    try { applies = r.applies(ctx); } catch {}
    if (!applies) { out.push(result(r.id, 'na', r.title, ['feature not built yet'], { quote: r.quote })); continue; }
    let d;
    try { d = r.check(ctx); } catch (e) { d = [`check crashed: ${e.message}`]; }
    out.push(result(r.id, d.length ? 'fail' : 'pass', r.title, d, { quote: r.quote }));
  }
  return out;
}

// ---------------------------------------------------------------- required tests
function runTestSuite(siteRoot) {
  const pkg = readJSON(path.join(siteRoot, 'package.json'));
  if (!pkg?.scripts?.test) return { error: 'site/package.json has no "test" script' };
  const outFile = path.join(STATE_DIR, 'tests-out.json');
  fs.mkdirSync(STATE_DIR, { recursive: true });
  try { fs.unlinkSync(outFile); } catch {}
  const cmd = CONTRACT.test.map(a => a.replace('{out}', outFile));
  const r = spawnSync(cmd[0], cmd.slice(1), { cwd: siteRoot, encoding: 'utf8', env: { ...process.env, ...CONTRACT.env, NODE_ENV: 'test' }, timeout: 600000 });
  const report = readJSON(outFile);
  if (!report) return { error: `test run produced no report:\n${`${r.stdout || ''}\n${r.stderr || ''}`.slice(-3000)}` };
  const tests = [];
  for (const file of report.testResults || []) {
    for (const a of file.assertionResults || []) tests.push({ name: a.fullName || a.title, status: a.status, file: path.relative(siteRoot, file.name || '') , msg: (a.failureMessages || []).join('\n').slice(0, 400) });
    if (file.status === 'failed' && !(file.assertionResults || []).length) tests.push({ name: `(file) ${path.relative(siteRoot, file.name || '')}`, status: 'failed', msg: (file.message || '').slice(0, 400) });
  }
  return { tests };
}

function requiredTestResults(ctx, mode) {
  const req = readJSON(path.join(QUALITY_DIR, 'required-tests.json')).tests;
  const triggered = req.filter(t => ctx.hasSite && t.when.some(p => ctx.exists(p)));
  const out = [];
  let suite = null;
  if (triggered.length) suite = runTestSuite(ctx.siteRoot);
  for (const t of req) {
    if (!triggered.includes(t)) { out.push(result(t.id, 'na', t.title, [`feature not built yet (${t.when.join(' or ')})`], { quote: t.quote })); continue; }
    if (suite.error) { out.push(result(t.id, 'fail', t.title, [suite.error], { quote: t.quote })); continue; }
    const mine = suite.tests.filter(x => x.name.includes(t.id));
    if (!mine.length) { out.push(result(t.id, 'fail', t.title, [`no automated test named "${t.id} …" exists yet`], { quote: t.quote })); continue; }
    const bad = mine.filter(x => x.status !== 'passed');
    out.push(result(t.id, bad.length ? 'fail' : 'pass', t.title, bad.map(x => `${x.file}: "${x.name}" ${x.status === 'failed' ? 'failed' : `was ${x.status} (skipping is not allowed)`}${x.msg ? `\n        ${x.msg.split('\n')[0]}` : ''}`), { quote: t.quote }));
  }
  if (suite && !suite.error) {
    const bad = suite.tests.filter(x => x.status !== 'passed');
    out.push(result('T-SUITE', bad.length ? 'fail' : 'pass', 'Every automated test passes (none skipped)', bad.map(x => `${x.file}: "${x.name}" ${x.status}`)));
  }
  return out;
}

// ---------------------------------------------------------------- sign-offs
export function readSignoffs() {
  let text = '';
  try { text = fs.readFileSync(SIGNOFF, 'utf8'); } catch { return { missing: true, items: {}, guNames: DEFAULT_GUJARATI }; }
  const items = {};
  for (const m of text.matchAll(/^\s*-\s*\[( |x|X)\]\s*(SO-[A-Z0-9-]+)\s*:?\s*(.*)$/gm)) items[m[2]] = { ticked: m[1].toLowerCase() === 'x', text: m[3].trim() };
  const gu = items['SO-GUJARATI']?.text.match(/`([^`]+)`/)?.[1]?.normalize('NFC') ?? DEFAULT_GUJARATI;
  return { items, guNames: gu };
}

function signoffResults(mode) {
  const s = readSignoffs();
  const out = [];
  if (s.missing) return [result('SO-SHEET', 'fail', 'Sign-off sheet exists', ['.claude/quality/SIGNOFF.md is missing'])];
  for (const id of REQUIRED_SIGNOFFS) {
    const it = s.items[id];
    if (!it) { out.push(result(id, 'fail', id, [`the ${id} line was removed from SIGNOFF.md`])); continue; }
    const title = it.text.replace(/`/g, '"');
    if (it.ticked) out.push(result(id, 'pass', title));
    else out.push(result(id, mode === 'launch' ? 'fail' : 'pending', title, ['waiting for Rutu & Malav to tick this on github.com']));
  }
  if (mode === 'launch') {
    const d = [];
    const rel = path.relative(ROOT, SIGNOFF);
    try {
      const dirty = execFileSync('git', ['status', '--porcelain', '--', rel], { cwd: ROOT, encoding: 'utf8' }).trim();
      if (dirty) d.push('SIGNOFF.md has local changes; only ticks committed through github.com count');
      const who = execFileSync('git', ['log', '-1', '--format=%ce', '--', rel], { cwd: ROOT, encoding: 'utf8' }).trim();
      if (who !== 'noreply@github.com') d.push(`the last change to SIGNOFF.md was committed by ${who || 'nobody'}, not through github.com`);
    } catch (e) { d.push(`could not read git history: ${e.message}`); }
    out.push(result('SO-PROVENANCE', d.length ? 'fail' : 'pass', 'Ticks were made by you on github.com', d));
  }
  return out;
}

// ---------------------------------------------------------------- run
function cacheKey(siteRoot, mode, staticOnly) {
  const site = collectFiles(siteRoot).map(f => f.abs);
  const quality = [...walk(QUALITY_DIR)].filter(p => !p.includes(`${path.sep}.state${path.sep}`) && !p.includes(`${path.sep}selftest${path.sep}`));
  const h = crypto.createHash('sha256');
  h.update(`${mode}|${staticOnly}|${siteRoot}|`);
  h.update(hashFiles([...site, ...quality]));
  if (mode === 'launch') { try { h.update(execFileSync('git', ['log', '-1', '--format=%H %ce', '--', path.relative(ROOT, SIGNOFF)], { cwd: ROOT, encoding: 'utf8' })); } catch {} }
  return h.digest('hex');
}

export async function runGate({ mode = 'dev', siteRoot = SITE, staticOnly = false, noCache = false } = {}) {
  const key = cacheKey(siteRoot, mode, staticOnly);
  const cacheFile = path.join(STATE_DIR, `gate-${mode}${staticOnly ? '-static' : ''}${siteRoot === SITE ? '' : '-' + crypto.createHash('md5').update(siteRoot).digest('hex').slice(0, 8)}.json`);
  const cached = readJSON(cacheFile);
  if (!noCache && cached?.key === key) return { ...cached, cached: true };

  const files = collectFiles(siteRoot);
  const ctx = makeCtx(siteRoot, files, mode);
  let results = staticResults(files, ctx);
  results.push(...signoffResults(mode));
  if (!staticOnly) {
    results.push(...requiredTestResults(ctx, mode));
    if (fs.existsSync(path.join(siteRoot, 'package.json')) && siteRoot === SITE) {
      const { runtimeChecks } = await import('./runtime.mjs');
      try { results.push(...await runtimeChecks({ mode, guNames: readSignoffs().guNames })); }
      catch (e) { results.push(result('R-SITE', 'fail', 'Browser checks ran', [e.stack?.slice(0, 1500) || String(e)])); }
    } else {
      results.push(result('R-SITE', 'na', 'Browser checks (build, start, Playwright)', ['site/package.json does not exist yet']));
    }
  }
  if (mode === 'launch' && (SITE_OVERRIDDEN || siteRoot !== path.join(ROOT, 'site'))) results.push(result('LAUNCH-REAL-SITE', 'fail', 'Launch checks run on the real site/ folder', ['launch mode was pointed at another folder']));
  if (mode === 'launch') results = results.map(r => r.status === 'na' ? { ...r, status: 'fail', details: [`not built yet, so it cannot be verified: ${r.details.join('; ')}`] } : r);
  const counts = { pass: 0, fail: 0, pending: 0, na: 0 };
  for (const r of results) counts[r.status]++;
  const out = { key, mode, staticOnly, at: new Date().toISOString(), counts, results };
  writeJSON(cacheFile, out);
  return out;
}

export function exitCode(g) { return g.counts.fail ? 1 : g.counts.pending ? 2 : 0; }

export function summarize(g, { maxDetails = 10, showPass = false } = {}) {
  const c = g.counts;
  const lines = [`Quality gate (${g.mode} mode${g.staticOnly ? ', files only' : ''}): ${c.fail} failing · ${c.pending} waiting on Rutu & Malav · ${c.pass} passing · ${c.na} not built yet${g.cached ? ' (cached)' : ''}`];
  const block = (label, rs) => {
    if (!rs.length) return;
    lines.push('', label);
    for (const r of rs) {
      lines.push(`  ${r.id}  ${r.title}`);
      if (r.quote && r.status === 'fail') lines.push(`      Brief: “${r.quote}”`);
      const d = r.details || [];
      for (const x of d.slice(0, maxDetails)) lines.push(`      - ${x}`);
      if (d.length > maxDetails) lines.push(`      … and ${d.length - maxDetails} more`);
    }
  };
  block('FAILING (Claude must fix these):', g.results.filter(r => r.status === 'fail'));
  block('WAITING ON RUTU & MALAV:', g.results.filter(r => r.status === 'pending').map(r => ({ ...r, details: [] })));
  if (showPass) block('PASSING:', g.results.filter(r => r.status === 'pass').map(r => ({ ...r, details: [] })));
  return lines.join('\n');
}

// ---------------------------------------------------------------- CLI
const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const a = process.argv.slice(2);
  const opt = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : undefined; };
  const mode = opt('--mode') || 'dev';
  if (!['dev', 'launch'].includes(mode)) { console.error('--mode must be dev or launch'); process.exit(64); }
  const siteRoot = opt('--site') ? path.resolve(opt('--site')) : SITE;
  if (opt('--file')) {
    const vs = checkFile(path.resolve(opt('--file')), siteRoot);
    if (a.includes('--json')) console.log(JSON.stringify(vs, null, 2));
    else console.log(vs.length ? vs.map(x => `${x.rule}  ${fmt(x)}`).join('\n') : 'ok');
    process.exit(vs.length ? 1 : 0);
  }
  const g = await runGate({ mode, siteRoot, staticOnly: a.includes('--static-only'), noCache: a.includes('--no-cache') });
  console.log(a.includes('--json') ? JSON.stringify(g, null, 2) : summarize(g, { showPass: a.includes('--verbose') }));
  process.exit(exitCode(g));
}
