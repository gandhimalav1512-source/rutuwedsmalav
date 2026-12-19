// PostToolUse (Bash): a shell command may have written files under site/. Check everything changed since the last scan.
import fs from 'node:fs';
import path from 'node:path';
import { readInput, emit, violationsText, state, saveState } from './common.mjs';
import { SITE, walk } from '../lib.mjs';
import { checkFile } from '../gate.mjs';

await readInput();
const started = Date.now();
const last = state('last-scan.json', { t: 0 }).t;
const vs = [];
if (fs.existsSync(SITE)) {
  for (const abs of walk(SITE)) {
    let m = 0;
    try { m = fs.statSync(abs).mtimeMs; } catch { continue; }
    if (m >= last) vs.push(...checkFile(abs));
  }
}
saveState('last-scan.json', { t: started });
if (vs.length) {
  const shown = vs.slice(0, 40);
  emit({
    decision: 'block',
    reason: `The quality gate found problems in files under site/ that this command created or changed. Fix them before continuing:\n${violationsText(shown)}${vs.length > shown.length ? `\n… and ${vs.length - shown.length} more (run: node .claude/quality/gate.mjs --static-only)` : ''}`,
  });
}
