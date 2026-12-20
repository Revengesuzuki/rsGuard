import { RULE } from './rules.js';

const AGENT_FILE = /(?:^|\/)(?:AGENTS\.md|CLAUDE\.md|GEMINI\.md|\.cursorrules|\.windsurfrules|\.mcp\.json|copilot-instructions\.md)$|(?:^|\/)\.(?:claude|cursor|gemini|codex)\//i;

/**
 * Score the files changed by a pull request from an outsider.
 * @param {{filename: string, patch?: string}[]} files
 */
export function analyzeFiles(files) {
  const hits = new Set();
  for (const f of files) {
    const added = (f.patch ?? '').split('\n').filter((l) => l.startsWith('+')).join('\n');
    if (/(?:^|\/)(?:\.vscode\/tasks\.json|[^/]+\.code-workspace)$/i.test(f.filename) && /"runOn"\s*:\s*"folderOpen"/i.test(added)) hits.add('auto-run-task');
    if (AGENT_FILE.test(f.filename)) hits.add('agent-config');
  }
  const signals = [...hits].map((id) => ({ id, points: RULE[id].points, text: RULE[id].text }));
  return { score: Math.min(100, signals.reduce((n, s) => n + s.points, 0)), signals, cautionary: false };
}
