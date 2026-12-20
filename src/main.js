import { appendFileSync, readFileSync } from 'node:fs';
import { GitHub } from './github.js';
import { HIDEABLE, MARKER, inspectAll, itemFromEvent, recentItems, warningText } from './scan.js';

const input = (name) => (process.env[`INPUT_${name.toUpperCase()}`] ?? '').trim();
const number = (name, min, max) => {
  const n = Number(input(name));
  if (input(name) === '' || !Number.isFinite(n) || n < min || n > max) throw new Error(`Input "${name}" must be a number from ${min} to ${max}`);
  return n;
};

async function act(r, o) {
  const { item } = r;
  if (item.kind === 'release') return ['none (release notes are only reported)'];
  const thread = await o.gh.thread(o.repo, item); // null for commit comments
  if (o.ignoreLabel && thread?.labels.includes(o.ignoreLabel)) return [`none (${o.ignoreLabel} label)`];
  const done = [];
  const hide = r.verdict === 'malicious' && HIDEABLE.has(item.kind);
  if (hide) {
    await o.gh.minimize(item.nodeId);
    done.push('hidden');
  }
  if (!thread) return done;
  if (o.label && !thread.labels.includes(o.label)) {
    await o.gh.addLabel(o.repo, thread.id, o.label);
    done.push('labelled');
  }
  // The login check stops an attacker from posting the marker to block warnings.
  const warned = thread.comments.some((c) => c.author?.login?.replace(/\[bot\]$/, '') === o.botLogin && c.body?.includes(MARKER));
  if (o.reply && r.verdict === 'malicious' && !warned) {
    await o.gh.reply(item, thread.id, `${MARKER}\n${warningText(hide)}`);
    done.push('warning posted');
  }
  return done;
}

async function main() {
  const repo = process.env.GITHUB_REPOSITORY;
  const event = process.env.GITHUB_EVENT_NAME;
  const mode = input('mode');
  if (!['report', 'protect'].includes(mode)) throw new Error('Input "mode" must be "report" or "protect"');
  const gh = new GitHub(input('token'));
  const o = {
    gh, repo, label: input('label'), ignoreLabel: input('ignore-label'), reply: input('reply') === 'true',
    botLogin: input('bot-login').replace(/\[bot\]$/, ''),
    allow: input('allow').split(/[\s,]+/).filter(Boolean),
    warnAt: number('warn-at', 1, 100), hideAt: number('hide-at', 1, 100),
  };
  const maxActions = number('max-actions', 1, 500);

  let items;
  let missed = [];
  if (event === 'schedule' || event === 'workflow_dispatch') {
    ({ items, missed } = await recentItems(gh, repo, number('sweep-hours', 1, 720)));
  } else {
    const item = itemFromEvent(event, JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')));
    items = item ? [item] : [];
  }

  const flagged = (await inspectAll(items, o)).filter((r) => r.verdict !== 'clean').sort((a, b) => b.score - a.score);
  const rows = [];
  const errors = [];
  for (const [i, r] of flagged.entries()) {
    let done = ['none (report mode)'];
    if (mode === 'protect') {
      if (i >= maxActions) done = ['none (max-actions reached)'];
      else try { done = await act(r, o); } catch (e) { done = ['failed']; errors.push(e.message); }
    }
    rows.push({ r, done: done.join(', ') || 'none' });
  }

  // Never print the post itself: logs and summaries are public.
  const head = `Checked ${items.length} post(s), flagged ${rows.length}.`;
  const lines = ['## rsGuard', '', `${head} Mode: \`${mode}\`.`];
  if (missed.length) lines.push('', '**Not everything was checked:**', ...missed.map((m) => `- ${m}`));
  if (rows.length) {
    lines.push('', '| Post | Score | Verdict | Why | Action |', '|---|---|---|---|---|');
    for (const { r, done } of rows) {
      const why = r.signals.map((s) => s.text).join('; ') + (r.cautionary ? '; looks like a warning to others, so not hidden' : '');
      lines.push(`| [${r.item.kind}](${r.item.url}) | ${r.score} | ${r.verdict} | ${why} | ${done} |`);
    }
  }
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
  console.log(head);
  const line = (s) => String(s).replace(/[\r\n%]/g, ' ');
  for (const m of missed) console.log(`::warning::rsGuard did not check all ${line(m)}`);
  for (const { r, done } of rows) console.log(`::warning::${r.verdict} (${r.score}) ${line(r.item.url)} - ${r.signals.map((s) => s.id).join(', ')} - action: ${line(done)}`);
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `flagged=${rows.length}\nscore=${Math.max(0, ...rows.map(({ r }) => r.score))}\n`);
  }
  if (errors.length) throw new Error(`${errors.length} action(s) failed. First: ${errors[0]}. Check the workflow permissions`);
}

main().catch((e) => {
  console.log(`::error::${String(e.message).replace(/[\r\n%]/g, ' ')}`);
  process.exitCode = 1;
});
