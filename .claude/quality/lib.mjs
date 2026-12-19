// Shared helpers for the quality gate. No dependencies beyond Node itself.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const QUALITY_DIR = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(QUALITY_DIR, '..', '..');
// QUALITY_SITE / QUALITY_STATE exist only for the self-test. The guard refuses them in shell commands,
// and launch mode refuses to run with them set.
export const SITE_OVERRIDDEN = Boolean(process.env.QUALITY_SITE);
export const SITE = process.env.QUALITY_SITE ? path.resolve(process.env.QUALITY_SITE) : path.join(ROOT, 'site');
export const STATE_DIR = process.env.QUALITY_STATE ? path.resolve(process.env.QUALITY_STATE) : path.join(QUALITY_DIR, '.state');

export const SKIP_DIRS = new Set([
  'node_modules', '.next', '.git', 'coverage', 'test-results', 'playwright-report',
  '.vercel', '.turbo', '.cache', 'out', 'dist',
]);

export const TEXT_EXT = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.css', '.scss', '.html', '.svg',
  '.json', '.md', '.mdx', '.sql', '.csv', '.txt', '.yml', '.yaml', '.toml', '.example',
]);
export const IMAGE_EXT = new Set(['.png', '.webp', '.avif', '.jpg', '.jpeg', '.gif', '.heic', '.svg']);

// The six colours in the brief, plus the muted gold Malav approved on 19 Dec 2026.
// Nothing else may be written as a colour in code.
export const PALETTE = {
  paper: 'fcf5e9', ink: '302638', cherry: 'e9abae',
  iris: '66518b', twilight: '343451', luminous: 'fffcf4',
  gold: '86672f',
};
export const PALETTE_HEX = new Set(Object.values(PALETTE));
export const PALETTE_RGB = new Set(Object.values(PALETTE).map(h => hexToRgb(h).join(',')));

export const FONT_FAMILIES = ['Noto Serif Gujarati', 'Cormorant Garamond', 'Source Sans 3'];

export function hexToRgb(h) {
  h = h.replace('#', '');
  if (h.length === 3 || h.length === 4) h = h.slice(0, 3).split('').map(c => c + c).join('');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
}

export function relLum([r, g, b]) {
  const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
export function contrast(a, b) {
  const [x, y] = [relLum(a), relLum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

export function* walk(dir, base = dir) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue;
      yield* walk(path.join(dir, e.name), base);
    } else if (e.isFile()) {
      yield path.join(dir, e.name);
    }
  }
}

export function fileInfo(abs, siteRoot = SITE) {
  const ext = path.extname(abs).toLowerCase();
  const name = path.basename(abs);
  const rel = path.relative(ROOT, abs).split(path.sep).join('/');
  const relSite = path.relative(siteRoot, abs).split(path.sep).join('/');
  const isText = TEXT_EXT.has(ext) || name.startsWith('.env');
  let text = null;
  if (isText) {
    try { text = fs.readFileSync(abs, 'utf8'); } catch { text = null; }
  }
  const isTest = /(^|\/)(tests?|e2e|__tests__)\//.test(relSite) || /\.(test|spec)\.[cm]?[jt]sx?$/.test(name);
  return {
    abs, rel, relSite, ext, name, isText, text,
    isTest,
    isSrc: relSite.startsWith('src/') && !isTest,
    isServer: relSite.startsWith('src/server/'),
    isContent: relSite.startsWith('content/'),
    isFixture: relSite.startsWith('fixtures/') || /(^|\/)fixtures\//.test(relSite),
    isPublic: relSite.startsWith('public/'),
    isArt: relSite.startsWith('public/art/'),
    isLicence: /^(ofl|license|licence|licenses|licences)/i.test(name) || /(^|\/)fonts\/.*\.txt$/i.test(relSite),
  };
}

// Remove // and /* */ comments while respecting string literals. Good enough for lint-style scans.
export function stripComments(src, { css = false } = {}) {
  let out = '', i = 0, q = null;
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    if (q) {
      out += c;
      if (c === '\\') { out += n ?? ''; i += 2; continue; }
      if (c === q) q = null;
      i++; continue;
    }
    if (c === '"' || c === "'" || c === '`') { q = c; out += c; i++; continue; }
    if (c === '/' && n === '*') {
      const end = src.indexOf('*/', i + 2);
      const chunk = src.slice(i, end < 0 ? src.length : end + 2);
      out += chunk.replace(/[^\n]/g, ' ');
      i = end < 0 ? src.length : end + 2; continue;
    }
    if (!css && c === '/' && n === '/' && src[i - 1] !== ':') {
      const end = src.indexOf('\n', i);
      i = end < 0 ? src.length : end; continue;
    }
    out += c; i++;
  }
  return out;
}

export function lineOf(text, index) {
  return text.slice(0, index).split('\n').length;
}

// Split an identifier or path into lowercase words: "heroHeart-2.png" -> ["hero","heart","2","png"]
export function tokens(s) {
  return s
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map(t => t.toLowerCase());
}

export function hashFiles(paths) {
  const h = crypto.createHash('sha256');
  for (const p of [...paths].sort()) {
    h.update(p);
    try { h.update(fs.readFileSync(p)); } catch { h.update('missing'); }
  }
  return h.digest('hex');
}

export function readJSON(p, fallback = null) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return fallback; }
}
export function writeJSON(p, v) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(v, null, 2));
}

// Parse CSS into a flat list of { selector, body, start } blocks, plus @keyframes blocks.
export function cssBlocks(css) {
  const src = stripComments(css, { css: true });
  const blocks = [], keyframes = [];
  const stack = [];
  let buf = '', i = 0, start = 0;
  for (; i < src.length; i++) {
    const c = src[i];
    if (c === '{') {
      stack.push({ head: buf.trim(), start: i, inner: '' });
      buf = '';
    } else if (c === '}') {
      const top = stack.pop();
      if (!top) { buf = ''; continue; }
      const body = buf.trim();
      const parent = stack[stack.length - 1];
      if (/^@keyframes\s+/i.test(top.head)) {
        keyframes.push({ name: top.head.replace(/^@keyframes\s+/i, '').trim(), body: top.inner + body, start: top.start });
      } else if (parent && /^@keyframes/i.test(parent.head)) {
        parent.inner += `${top.head}{${body}}`;
      } else if (!top.head.startsWith('@')) {
        blocks.push({ selector: top.head, body, start: top.start, media: stack.map(s => s.head).join(' ') });
      }
      buf = '';
    } else {
      buf += c;
    }
  }
  return { blocks, keyframes, src };
}

export function declarations(body) {
  return body.split(';').map(d => {
    const k = d.indexOf(':');
    if (k < 0) return null;
    return { prop: d.slice(0, k).trim().toLowerCase(), value: d.slice(k + 1).trim() };
  }).filter(Boolean);
}

// Smallest pixel size a CSS length expression can produce, or null if unknown.
export function minPx(value) {
  const v = value.trim().toLowerCase();
  const kw = { 'xx-small': 9, 'x-small': 10, small: 13, smaller: 13 };
  if (kw[v] != null) return kw[v];
  const fn = v.match(/^(clamp|min|max)\((.*)\)$/);
  if (fn) {
    const parts = splitTop(fn[2]);
    const mins = parts.map(minPx);
    if (fn[1] === 'clamp') return mins[0];
    if (mins.some(m => m == null)) return fn[1] === 'max' ? Math.max(...mins.filter(m => m != null)) : null;
    return fn[1] === 'min' ? Math.min(...mins) : Math.max(...mins);
  }
  const m = v.match(/^(-?[\d.]+)(px|rem)$/);
  if (m) return parseFloat(m[1]) * (m[2] === 'rem' ? 16 : 1);
  return null;
}
function splitTop(s) {
  const out = []; let depth = 0, cur = '';
  for (const c of s) {
    if (c === '(') depth++;
    if (c === ')') depth--;
    if (c === ',' && depth === 0) { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur);
  return out.map(x => x.trim());
}

export function result(id, status, title, details = [], extra = {}) {
  return { id, status, title, details, ...extra };
}
