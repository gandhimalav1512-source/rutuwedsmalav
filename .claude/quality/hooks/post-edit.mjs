// PostToolUse (Write | Edit | MultiEdit | NotebookEdit): check the file that was just written.
import { readInput, emit, absPath, violationsText, rel } from './common.mjs';
import { checkFile } from '../gate.mjs';

const input = await readInput();
const t = input.tool_input || {};
const abs = absPath(t.file_path || t.notebook_path || input.tool_response?.filePath, input.cwd);
const vs = abs ? checkFile(abs) : [];
if (vs.length) {
  emit({
    decision: 'block',
    reason: `The quality gate rejected ${rel(abs)}. Fix every item below before doing anything else:\n${violationsText(vs)}`,
  });
}
