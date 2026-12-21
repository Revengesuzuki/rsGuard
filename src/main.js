import { appendFileSync, readFileSync } from 'node:fs';
import { GitHub } from './github.js';
import { HIDEABLE, fingerprint, inspectAll, itemFromEvent, readMarker, recentItems, warningComment } from './scan.js';

const input = (name) => (process.env[`INPUT_${name.toUpperCase()}`] ?? '').trim();
const number = (name, min, max) => {
  const n = Number(input(name));
  if (input(name) === '' || !Number.isFinite(n) || n < min || n > max) throw new Error(`Input "${name}" must be a number from ${min} to ${max}`);
  return n;
};

const HOLD = {
  warning: 'warns others, so it stays visible',
  quote: 'quotes another post, so it stays visible',
  'own-thread': 'written by the author of the thread, so it stays visible',
  unchecked: 'GitHub did not answer every question about it, so it stays visible',
};

async function act(r, o) {
  const { item } = r;
  if (item.kind === 'release' || item.kind === 'commit-comment') return ['none (only reported)'];
  const thread = await o.gh.thread(o.repo, item);
  if (!thread) return ['none (thread not found)'];
  if (o.ignoreLabel && thread.labels.includes(o.ignoreLabel)) return [`none (${o.ignoreLabel} label)`];

  if (r.verdict === 'suspicious') {
    // Already handled when it was posted. Labelling again would undo a maintainer who removed it.
    if (o.sweep && ['issue', 'issue-comment', 'discussion', 'discussion-comment'].includes(item.kind)) return ['none (only reported)'];
    if (!o.reviewLabel || [o.label, o.reviewLabel].some((l) => thread.labels.includes(l))) return ['none (already labelled)'];
    await o.gh.addLabel(o.repo, thread.id, o.reviewLabel, 'rsGuard wants a maintainer to look at this');
    return ['labelled for review'];
  }

  // anyone can copy our comment, so check who wrote it
  const mine = (t) => t.comments.find((c) => c.author?.login?.replace(/\[bot\]$/, '') === o.botLogin && readMarker(c.body));
  const ours = mine(thread);
  const prints = ours ? readMarker(ours.body) : [];
  const print = fingerprint(item);
  if (prints.includes(print)) return ['none (a maintainer made it visible again)'];

  const done = [];
  const failed = [];
  // one failed step must not cancel the next: readers still need the warning
  const step = async (name, fn) => {
    try { await fn(); if (name) done.push(name); } catch (e) { failed.push(e.message); }
  };
  const hide = HIDEABLE.has(item.kind);
  if (hide) await step('hidden', () => o.gh.minimize(item.nodeId));
  const hidden = done.includes('hidden');
  if (o.label && !thread.labels.includes(o.label)) await step('labelled', () => o.gh.addLabel(o.repo, thread.id, o.label, 'Looks like malware posted as a fix'));
  // Only a post that was really hidden goes into the marker, so the next sweep tries again.
  const text = warningComment(hide && !hidden ? prints : [...prints, print], hidden);
  if (ours) await step('', () => o.gh.updateReply(item, ours.id, text));
  else if (o.reply) {
    await step('warning posted', async () => {
      try { await o.gh.reply(item, thread.id, text); } catch (e) {
        // it may have been posted all the same, so look before trying again
        if (!e.temporary || mine(await o.gh.thread(o.repo, item))) { if (!e.temporary) throw e; return; }
        await o.gh.reply(item, thread.id, text);
      }
    });
  }
  if (failed.length) done.push('failed');
  o.errors.push(...failed);
  return done;
}

async function main() {
  const repo = process.env.GITHUB_REPOSITORY;
  const event = process.env.GITHUB_EVENT_NAME;
  const mode = input('mode');
  if (!['report', 'protect'].includes(mode)) throw new Error('Input "mode" must be "report" or "protect"');
  const gh = new GitHub(input('token'));
  const o = {
    gh, repo, label: input('label'), reviewLabel: input('review-label'), ignoreLabel: input('ignore-label'), reply: input('reply') === 'true',
    botLogin: input('bot-login').replace(/\[bot\]$/, ''),
    allow: input('allow').split(/[\s,]+/).filter(Boolean),
    warnAt: number('warn-at', 1, 100), hideAt: number('hide-at', 1, 100),
  };
  o.sweep = event === 'schedule' || event === 'workflow_dispatch';
  const maxActions = number('max-actions', 1, 500);

  let items;
  let missed = [];
  if (o.sweep) {
    ({ items, missed } = await recentItems(gh, repo, number('sweep-hours', 1, 720)));
  } else {
    const item = itemFromEvent(event, JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')));
    items = item ? [item] : [];
  }

  const flagged = (await inspectAll(items, o)).filter((r) => r.verdict !== 'clean').sort((a, b) => b.score - a.score);
  const rows = [];
  const errors = o.errors = [];
  for (const [i, r] of flagged.entries()) {
    let done = ['none (report mode)'];
    if (mode === 'protect') {
      if (i >= maxActions) done = ['none (max-actions reached)'];
      else try { done = await act(r, o); } catch (e) { done = ['failed']; errors.push(e.message); }
    }
    rows.push({ r, done: done.join(', ') || 'none' });
  }

  missed.push(...gh.problems);

  // logs and summaries are public, so the post itself never goes in here
  const head = `Checked ${items.length} post(s), flagged ${rows.length}.`;
  const lines = ['## rsGuard', '', `${head} Mode: \`${mode}\`.`];
  if (missed.length) lines.push('', '**Not everything was checked:**', ...missed.map((m) => `- ${m}`));
  if (rows.length) {
    lines.push('', '| Post | Score | Verdict | Why | Action |', '|---|---|---|---|---|');
    for (const { r, done } of rows) {
      const why = r.signals.map((s) => s.text).join('; ') + (HOLD[r.hold] ? `; ${HOLD[r.hold]}` : '');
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
