#!/usr/bin/env bash
# SessionStart: make git run the repository's pre-push gate, and tell Claude the gate exists.
cd "${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel 2>/dev/null)}" 2>/dev/null || exit 0
git config core.hooksPath .githooks 2>/dev/null
chmod +x .githooks/pre-push 2>/dev/null
cat <<'J'
{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"Quality gate is active for the invitation in site/. Every edit is checked against .claude/quality/BRIEF.md; a turn cannot end while `node .claude/quality/gate.mjs` reports failures; publishing needs `--mode launch` to pass, which includes Rutu & Malav's ticks in .claude/quality/SIGNOFF.md (only they may edit it, on github.com)."}}
J
