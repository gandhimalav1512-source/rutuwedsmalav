// Shared by the Claude Code hooks. Hooks read one JSON object on stdin and print one JSON object.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, QUALITY_DIR, STATE_DIR } from '../lib.mjs';

export async function readInput() {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { return {}; }
}
export const emit = obj => { process.stdout.write(JSON.stringify(obj)); };
export const SIGNOFF = path.join(QUALITY_DIR, 'SIGNOFF.md');
export const rel = p => path.relative(ROOT, p).split(path.sep).join('/');
export function absPath(p, cwd) { return p ? path.resolve(cwd || ROOT, p) : null; }
export function isGateFile(abs) {
  const r = rel(abs);
  if (r.startsWith('..')) return false;
  if (r.startsWith('.claude/quality/.state/')) return false;
  return r.startsWith('.claude/quality/') || r.startsWith('.githooks/') || /^\.claude\/settings(\.local)?\.json$/.test(r);
}
export function state(name, fallback) { try { return JSON.parse(fs.readFileSync(path.join(STATE_DIR, name), 'utf8')); } catch { return fallback; } }
export function saveState(name, v) { fs.mkdirSync(STATE_DIR, { recursive: true }); fs.writeFileSync(path.join(STATE_DIR, name), JSON.stringify(v)); }
export function violationsText(vs) {
  const seen = new Set();
  const lines = [];
  for (const v of vs) {
    lines.push(`- ${v.rule}  ${v.file}:${v.line}  ${v.msg}`);
    if (v.quote && !seen.has(v.rule)) { seen.add(v.rule); lines.push(`    Brief: “${v.quote}”`); }
  }
  return lines.join('\n');
}
