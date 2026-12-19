// Stop: Claude may not finish a turn while the gate fails. After 8 blocks on the very same failure
// it lets the turn end and tells you, so a problem that needs a human cannot loop forever.
import { readInput, emit, state, saveState } from './common.mjs';
import { runGate, summarize } from '../gate.mjs';

const CAP = 8;
await readInput();
let g;
try { g = await runGate({ mode: 'dev' }); }
catch (e) { emit({ decision: 'block', reason: `The quality gate crashed; fix it before finishing:\n${e.stack || e}` }); process.exit(0); }

if (!g.counts.fail) { saveState('stop.json', { key: null, count: 0 }); process.exit(0); }

const s = state('stop.json', { key: null, count: 0 });
const count = s.key === g.key ? s.count + 1 : 1;
saveState('stop.json', { key: g.key, count });
if (count > CAP) {
  emit({ systemMessage: `Quality gate: still ${g.counts.fail} failing after ${CAP} attempts at the same problem, so this turn was allowed to end. Nothing failing can be published. Run "node .claude/quality/gate.mjs" to see what is left.` });
  process.exit(0);
}
emit({
  decision: 'block',
  reason: `You cannot finish yet: the invitation does not follow the brief (attempt ${count} of ${CAP}).\n\n${summarize(g)}\n\nFix every failing item, then finish. If one truly needs Rutu & Malav, say exactly what and why.`,
});
