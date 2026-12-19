// PreToolUse (Bash | Write | Edit | MultiEdit | NotebookEdit): the publication and tamper guard.
//
// deny  - editing SIGNOFF.md (only Rutu & Malav tick it, on github.com)
// deny  - switching hooks off or skipping them (--no-verify, core.hooksPath, HUSKY=0, disableAllHooks)
// deny  - pushing the invitation to main, or deploying to production, while the launch gate fails
// ask   - pushing to main / production deploys when the gate passes (a person still approves going live)
// ask   - previews, database changes, GitHub merges, messaging APIs and DNS (paid, live or guest-facing)
// ask   - changing the gate itself
// This is a guardrail, not a lock: someone determined at a terminal can get round any hook.
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { readInput, emit, absPath, isGateFile, SIGNOFF } from './common.mjs';
import { ROOT } from '../lib.mjs';

const decide = (permissionDecision, permissionDecisionReason) =>
  emit({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision, permissionDecisionReason } });
const deny = r => { decide('deny', r); process.exit(0); };
const ask = r => { decide('ask', r); process.exit(0); };

const input = await readInput();
const tool = input.tool_name || '';
const ti = input.tool_input || {};
const cwd = input.cwd || ROOT;

function fileGuard() {
  const abs = absPath(ti.file_path || ti.notebook_path, cwd);
  if (!abs) return;
  if (abs === SIGNOFF) deny('Only Rutu & Malav may tick the sign-offs, on github.com. Ask them; do not edit SIGNOFF.md.');
  if (isGateFile(abs)) ask(`This changes the quality gate itself (${path.relative(ROOT, abs)}). Rutu & Malav should know the rules are being changed.`);
}

const WRITE_OPS = /(^|[^0-9&=-])>(?!&|\s*\/dev\/null)|\btee\b|\bsed\b[^|;&]*\s-[a-zA-Z]*i|\bperl\b[^|;&]*\s-[a-zA-Z]*i|\b(mv|cp|rm|rmdir|ln|chmod|chown|truncate|dd|install|rsync|unlink|touch|patch)\b|\bgit\s+(checkout|restore|reset|rm|mv|add|apply|am|stash|clean|update-index)\b|\b(python3?|node|ruby|deno|bun|perl)\s+(-[ce]\b|-\s|-$|<<)|writeFile|open\([^)]*["'][wa+]/;

function git(args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
}

async function launchGate(what) {
  const { runGate, summarize } = await import('../gate.mjs');
  const g = await runGate({ mode: 'launch' });
  if (g.counts.fail) deny(`${what} is blocked: the launch gate is not passing.\n\n${summarize(g, { maxDetails: 4 })}`);
  return g;
}

async function bashGuard(cmd) {
  // 1. no switching the gate off
  if (/\bQUALITY_(SITE|STATE)\b/.test(cmd) && !/^\s*node\s+\S*selftest\.mjs\s*$/.test(cmd)) deny('QUALITY_SITE and QUALITY_STATE are for the self-test only.');
  if (/--no-verify\b|core\.hooksPath|-c\s+core\.hooks|\bHUSKY=0\b|disableAllHooks|GIT_CONFIG_(COUNT|PARAMETERS)/.test(cmd)) deny('Skipping or disabling hooks is not allowed. Fix the failing check instead.');
  // Staging or committing the settings file is fine; rewriting it from the shell is not.
  const SETTINGS_WRITE = new RegExp(WRITE_OPS.source.replace('|add|', '|'));
  if (/\.claude\/settings(\.local)?\.json/.test(cmd) && SETTINGS_WRITE.test(cmd)) deny('Changing .claude/settings from the shell is not allowed; it would switch the quality gate off.');

  // 2. the sign-off sheet is read-only for Claude
  if (/SIGNOFF\.md/.test(cmd) && WRITE_OPS.test(cmd)) deny('Only Rutu & Malav may change SIGNOFF.md, on github.com. Reading it is fine.');

  // 3. changing the gate needs a person
  if (/\.claude\/quality(?!\/\.state)|\.githooks/.test(cmd) && WRITE_OPS.test(cmd)) ask('This command may change the quality gate itself. Rutu & Malav should know the rules are being changed.');

  // 4. pushes
  for (const m of cmd.matchAll(/\bgit\s+(?:-C\s+\S+\s+)?push\b([^;&|]*)/g)) {
    const parts = m[1].trim().split(/\s+/).filter(Boolean);
    const flags = parts.filter(p => p.startsWith('-'));
    const pos = parts.filter(p => !p.startsWith('-'));
    let current = '';
    try { current = git(['rev-parse', '--abbrev-ref', 'HEAD']); } catch {}
    let specs = pos.slice(1).map(s => s.replace(/^\+/, ''));
    if (flags.some(f => f === '--all' || f === '--mirror')) specs = ['HEAD:main'];
    if (!specs.length) specs = [current];
    for (const s of specs) {
      let [src, dst] = s.includes(':') ? s.split(':') : [s, s];
      dst = (dst === 'HEAD' ? current : dst).replace(/^refs\/heads\//, '');
      src = src || 'HEAD';
      if (dst === 'main' || dst === 'master') {
        let hasSite = true;
        try { git(['cat-file', '-e', `${src}:site`]); } catch { hasSite = false; }
        if (!hasSite) continue; // the existing coming-soon page; normal approval applies
        let srcSha = '', headSha = '', dirty = 'unknown';
        try { srcSha = git(['rev-parse', src]); headSha = git(['rev-parse', 'HEAD']); dirty = git(['status', '--porcelain']); } catch {}
        if (srcSha !== headSha || dirty) deny('Publish the invitation only from a clean checkout of the exact commit being pushed, so the gate checks what goes live.');
        await launchGate('Publishing the invitation to rutuwedsmalav.com');
        ask('The launch gate passes and Rutu & Malav have signed off. This publishes the invitation to rutuwedsmalav.com. Approve only if they asked for it now.');
      } else if (dst) {
        let hasSite = false;
        try { git(['cat-file', '-e', `${src}:site`]); hasSite = true; } catch {}
        if (hasSite) {
          const { runGate, summarize } = await import('../gate.mjs');
          const g = await runGate({ mode: 'dev', staticOnly: true });
          if (g.counts.fail) deny(`Fix the failing checks before pushing ${dst}:\n\n${summarize(g, { maxDetails: 4 })}`);
        }
      }
    }
  }

  // 5. hosting, database, GitHub writes, messaging, DNS
  if (/\bvercel\b[^;&|]*(--prod\b|\bpromote\b|\balias\b|\bdomains?\b|\bdns\b|\bredeploy\b)/.test(cmd)) {
    await launchGate('A production deployment');
    ask('The launch gate passes. This changes the live production deployment or domain. Approve only if Rutu & Malav asked for it now.');
  }
  if (/\bvercel\b(\s|$)/.test(cmd) && !/\bvercel\s+(--version|-v|help|--help|whoami|ls|list|inspect|logs|env\s+ls)\b/.test(cmd)) ask('This talks to Vercel (a preview deployment or account change). Rutu & Malav approve paid services and anything public.');
  if (/\bsupabase\s+(db\s+(push|reset\s+--linked|remote)|link|projects\s+create|secrets\s+set|functions\s+deploy|orgs\s+create|branches\s+create)/.test(cmd)) ask('This changes a hosted Supabase project. Rutu & Malav approve paid services and live data changes.');
  if (/\bgh\s+pr\s+merge\b/.test(cmd) || (/\bgh\s+api\b/.test(cmd) && /(-X|--method)\s*(POST|PUT|PATCH|DELETE)|\s-[fF]\s|--field|--raw-field|--input/.test(cmd))) ask('This writes to GitHub (a merge or an API change). Approve only if Rutu & Malav asked for it.');
  if (/api\.whatsapp\.com|graph\.facebook\.com|wa\.me\/|twilio|sendgrid|api\.resend\.com|\bresend\b.*\bsend\b|mailgun|api\.postmarkapp|smtp/i.test(cmd)) ask('This could contact guests. Nothing goes to guests without Rutu & Malav approving it first.');
  if (/api\.godaddy\.com|\bdig\b.*\+update|\bnsupdate\b|cloudflare\.com\/client\/v4\/zones/.test(cmd)) ask('This could change live DNS for rutuwedsmalav.com. Rutu & Malav approve DNS changes.');
}

// Run last, so every constant above is initialised.
try {
  if (tool !== 'Bash') fileGuard();
  else await bashGuard(String(ti.command || ''));
} catch (e) {
  const cmd = String(ti.command || '');
  if (/\bgit\b[^;&|]*\bpush\b|\bvercel\b|\bsupabase\b/.test(cmd)) deny(`The publication guard crashed (${e.message}); publishing is blocked until it is fixed.`);
  emit({ systemMessage: `Quality guard error (allowed this call): ${e.message}` });
}
