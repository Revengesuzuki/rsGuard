// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE
import { appendFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { REACHES_SECRETS, alert } from './alert.js';
import { check, report } from './check.js';
import { confirm, remember } from './comments.js';
import { HIDEABLE, decide } from './decide.js';
import { GitHub } from './github.js';
import { State, fingerprint, history, oldFingerprints, postKey, recall, sameLabel } from './memory.js';
import { inspectAll, itemFromEvent, newestPulls, pullItems, recentItems, unreadFiles, wholeThread } from './scan.js';

const input = (name) => (process.env[`INPUT_${name.toUpperCase()}`] ?? '').trim();
const yes = (name, unset = false) => {
  const v = input(name).toLowerCase();
  // `reply: yes` would count as false without a word, and that takes a protection away
  if (!['true', 'false', ''].includes(v)) throw new Error(`Input "${name}" must be "true" or "false"`);
  return v ? v === 'true' : unset;
};
const number = (name, min, max) => {
  const n = Number(input(name));
  if (input(name) === '' || !Number.isFinite(n) || n < min || n > max) throw new Error(`Input "${name}" must be a number from ${min} to ${max}`);
  return n;
};

const REVIEW = 'rsGuard wants a maintainer to look at this';
const HOLD = {
  warning: 'warns others, so it stays visible',
  quote: 'quotes another post, so it stays visible',
  'own-thread': 'written by the author of the thread, so it stays visible',
  question: 'asks if this is safe or reports an attack, so it stays visible',
  evidence: 'not enough evidence to hide it',
  unchecked: 'GitHub did not answer every question about it, so it stays visible',
};

const LABEL_TEXT = { label: 'Looks like malware posted as a fix', reviewLabel: REVIEW };

async function act(r, o) {
  const { item } = r;
  const { gh, us } = o;
  const want = decide(r, o);
  if (!want.label) return ['none (only reported)'];
  const thread = await gh.thread(o.repo, item).catch((e) => { if (e.gone) return null; throw e; });
  if (!thread) return ['none (thread not found)'];
  if (o.ignoreLabel && thread.labels.some((l) => sameLabel(l, o.ignoreLabel))) return [`none (${o.ignoreLabel} label)`];
  const post = await gh.state(item.nodeId).catch((e) => { if (e.gone) return { deleted: true }; gh.problems.add(`state of a post (${e.message})`); return {}; });
  if (post.deleted) return ['none (deleted in the meantime)'];

  const labelName = o[want.label];
  const key = postKey(item);
  const print = fingerprint(r);
  const memory = recall(thread, us);
  const past = history(item, { thread, post, labelName, memory, us });
  const said = memory.steps(key, print); // null when no comment of ours mentions this version
  const undone = ['none (a maintainer made it visible again)'];
  const known = [want.hide ? undone[0] : 'none (already reported)'];

  // Perhaps a maintainer unhid it. Better one sweep later than against their will.
  if (o.sweep && want.hide && !said && !('editedAt' in post) && past.unwanted) return ['none (GitHub did not say whether it was visible before)'];
  if (want.hide && post.hidden) {
    // Hidden by whom? Only when it was us there may be something left to do.
    if (!said && (!o.reply || past.undone || !past.everLabelled || r.score < o.warnAt)) return ['none (already hidden)'];
  } else if (said?.has('h') || item.hidden) return undone;
  else if (!said) {
    if (memory.old(oldFingerprints(r)) || (!item.files && post.reactedByV1)) return known;
    if (item.files) {
      const stored = o.state.get(item.number);
      // Without a comment and without a state file one label has to do. Nothing on GitHub
      // tells when a commit was pushed, and its own date is up to the person who made it.
      if (stored?.print === print || (!o.reply && !stored && past.everLabelled)) return known;
    } else if (!item.fresh) {
      // the post of this very event is new, and labels in the thread are about others
      const comments = o.reply && want.warn;
      if ((past.labelled || !labelName) && (comments ? past.undone : !!labelName)) return known;
    }
  }

  const done = [];
  const failed = [];
  const steps = new Set(said);
  // one failed step must not cancel the next: readers still need the warning
  const step = async (name, fn) => {
    try { await fn(); if (name) done.push(name); return true; } catch (e) { failed.push(e.message); return false; }
  };
  const hide = async () => { if (want.hide && (post.hidden || await step('hidden', () => gh.minimize(item.nodeId)))) steps.add('h'); };
  // Nothing on GitHub tells who hid a post. When this run is stopped halfway, the next one knows by the label that it was us.
  if (!o.reply) await hide();
  const has = (name) => !name || thread.labels.some((l) => sameLabel(l, name));
  const mark = want.label === 'label' ? 'l' : 'r';
  // The stronger label says it all. Without a comment the label is what the next sweep goes by, so it must not claim too much.
  if (!steps.has('l') && !steps.has(mark) && !(want.hide && !steps.has('h') && !o.reply)) {
    const there = has(labelName) || (mark === 'r' && !!o.label && has(o.label));
    if (there || await step(mark === 'l' ? 'labelled' : 'labelled for review', async () => {
      await gh.addLabel(o.repo, thread.id, labelName, LABEL_TEXT[want.label]);
      thread.labels.push(labelName);
    })) steps.add(mark);
  }
  if (o.reply) await hide();
  if (o.reply && (want.warn || want.note) && (!said || steps.size > said.size)) {
    await step('', async () => {
      done.push(await remember(o, r, want.warn ? 'warning' : 'note', { post: key, print, steps }, !steps.has('h')));
    });
  }
  if (failed.length) done.push('failed');
  o.errors.push(...failed);
  return done.length ? done : [said ? 'none (already reported)' : 'none (already labelled)'];
}

/**
 * Has a maintainer put the ignore label on the thread after this version of the post was there? The label says nothing about
 * what somebody posts or edits later, and nothing about files, because GitHub does not say when they were pushed.
 */
async function approved({ item }, { gh, repo, ignoreLabel }) {
  if (!ignoreLabel || item.files || !(item.threadId || item.number)) return false;
  const thread = await gh.thread(repo, item);
  if (!thread?.labels.some((l) => sameLabel(l, ignoreLabel))) return false;
  // an issue form can come with labels, and then its author has set them
  const at = Math.max(0, ...thread.events.labelled.filter((e) => sameLabel(e.name, ignoreLabel) && e.by?.__typename === 'User' && e.by.login !== item.login).map((e) => e.at));
  const post = await gh.state(item.nodeId);
  return !post.deleted && Math.max(post.editedAt, Date.parse(item.createdAt), ...(item.title === undefined ? [] : thread.events.renamed)) < at;
}

/** What protect mode would do, in words. A trial stands for both workflows, so it counts everything. */
function forecast(r, o) {
  const want = decide(r, { hideAt: o.hideAt });
  if (!want.label) return { text: 'none (only reported)' };
  return { is: want.hide ? 'hide' : 'label', text: `protect mode would ${want.hide ? 'hide' : 'label'} this${want.warn && !want.hide && r.verdict !== 'malicious' ? ' and post a warning' : ''}` };
}

/** What to change when GitHub refused something. It also says 403 for too many requests, but that is marked. */
function advice(messages, write, event) {
  const any = (re) => messages.some((m) => re.test(m));
  if (any(/returned 401\b/)) return 'GitHub does not accept the token. If you set the input "token", check whether that token has expired.';
  if (!any(/FORBIDDEN|INSUFFICIENT_SCOPES|returned 403(?! \(too many)/)) return '';
  const right = write ? 'write' : 'read';
  if (/^(?:gh[pou]|github_pat)_/.test(input('token'))) return `The token in the input "token" needs ${right} access to the issues, pull requests and discussions of this repository, and read access to its contents.`;
  return `The job that runs rsGuard probably lacks permissions. It needs \`permissions: {contents: read, issues: ${right}, pull-requests: ${right}, discussions: ${right}}\`.${
    write && /^pull_request(?!_target)/.test(event) ? ' For a pull request from a fork GitHub gives this event a read-only token whatever the file says, so leave those to the sweep (examples/protect-sweep.yml).' : ''}`;
}

/** What a later step of the same job can go by. It never says "safe", only what was found. */
let told = false;
function tell(result, more = '') {
  if (told) return;
  told = true;
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `result=${result}\n${more}`);
}

async function main() {
  const repo = process.env.GITHUB_REPOSITORY;
  const event = process.env.GITHUB_EVENT_NAME;
  const mode = input('mode').toLowerCase();
  if (!['report', 'protect', 'check'].includes(mode)) throw new Error('Input "mode" must be "report", "protect" or "check"');
  if (!input('token')) throw new Error('Input "token" is empty. Remove the line to use the token of the workflow, or check the name of the secret. GitHub hands no secrets to runs for forks and Dependabot');
  const gh = new GitHub(input('token'));
  if (mode === 'check') {
    const found = await check(gh, repo, { label: input('label'), reviewLabel: input('review-label') });
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report(found)}\n`);
    console.log(report(found));
    if (found.some((x) => x.state === 'problem')) throw new Error('The setup of rsGuard has a problem, see the summary of this run');
    return;
  }
  const login = input('bot-login') || 'github-actions'; // both are what action.yml says, for ${{ vars.X }} that nobody has set
  const o = {
    gh, repo, label: input('label'), reviewLabel: input('review-label'), ignoreLabel: input('ignore-label'), reply: yes('reply', true),
    us: {
      botLogin: login.replace(/\[bot\]$/, ''),
      // tokens of an app start with ghs_
      isBot: /^github-actions$|\[bot\]$/.test(login) || input('token').startsWith('ghs_'),
    },
    allow: input('allow').split(/[\s,]+/).filter(Boolean),
    warnAt: number('warn-at', 1, 100), hideAt: number('hide-at', 1, 100),
  };
  // read them all now, a mistake must not show up halfway
  const alerts = yes('alert-issue');
  const whole = yes('whole-thread');
  const approval = yes('maintainer-approval');
  const notes = [];
  const alarms = []; // rsGuard does less than its owner thinks
  if (o.warnAt > o.hideAt) notes.push(`"warn-at" (${o.warnAt}) is higher than "hide-at" (${o.hideAt}), so a post between the two is hidden or not mentioned at all.`);
  const start = Date.now();
  o.sweep = ['schedule', 'workflow_dispatch', 'push'].includes(event);
  const maxActions = number('max-actions', 1, 500);
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const stateFile = input('state-file');
  o.state = new State(stateFile ? resolve(process.env.GITHUB_WORKSPACE || '.', stateFile) : null, version);

  let items;
  let missed = [];
  let blind = false;
  let unfinished = false;
  let skipped = 0;
  let overdue = false; // no sweep has run for a while
  let left = 0; // flagged posts that max-actions kept us from
  let hours = number('sweep-hours', 1, 720);
  const nextPage = stateFile ? (n, version) => o.state.nextPage(n, version) : undefined;
  if (o.sweep) {
    // GitHub can start a scheduled run hours late, so go back to the last one, with an hour to spare
    const gap = o.state.last ? Math.ceil((start - o.state.last) / 3_600_000) + 1 : 0;
    hours = Math.max(hours, Math.min(168, gap));
    if (gap > hours) alarms.push(`The last complete sweep was ${Math.floor(gap / 24)} days ago, and this one looked back ${Math.floor(hours / 24)}. For the posts in between, set sweep-hours to ${Math.min(720, gap)} for one run.`);
    // started by hand means: look at everything again
    ({ items, missed, blind, skipped, unfinished } = await recentItems(gh, repo, hours, event === 'workflow_dispatch' ? nextPage && (() => 1) : nextPage));
  } else {
    const payload = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
    if (event === 'pull_request_target' || (event === 'pull_request' && payload.action !== 'closed')) {
      // The event brings no files, so read them through the API. The code of the pull request is never checked out.
      ({ items, missed } = whole ? await wholeThread(gh, repo, payload)
        : await pullItems(gh, repo, payload.pull_request.number, { filePages: 30, reviews: false }));
      const own = itemFromEvent('pull_request', payload);
      const text = items.find((i) => i.kind === 'pull-request');
      if (text) text.previousBody = own?.previousBody;
      else if (own?.nodeId) items.push(own); // the API did not answer, but the event brought the text along
    } else {
      const item = itemFromEvent(event, payload);
      items = item ? [item] : [];
      if (item && event === 'issue_comment' && !whole && payload.issue?.pull_request && item.userType !== 'Bot') {
        const pull = await pullItems(gh, repo, item.number, { isRead: (n, version) => nextPage?.(n, version) === null });
        items.push(...pull.items);
        missed.push(...pull.missed);
      }
      if (whole) {
        const rest = await wholeThread(gh, repo, payload);
        items.push(...rest.items.filter((i) => !items.some((x) => x.nodeId === i.nodeId && !x.files === !i.files)));
        missed.push(...rest.missed);
      }
      const action = String(payload.action ?? '').replace(/[^\w-]/g, ' ');
      if (!items.length) notes.push(`Nothing was checked, because rsGuard has nothing to read in the event \`${event}\`${action && ` with the action \`${action}\``}. The files in examples/ list the events that it needs.`);
      overdue = !!item && !!stateFile && start - o.state.last > 3_600_000;
    }
    // Nobody looks at a sweep that no longer starts, so the runs that do start have to say it. GitHub can be hours late, but not days.
    const days = Math.floor((start - o.state.last) / 86_400_000);
    if (stateFile && o.state.last && days >= 2) {
      alarms.push(`The last complete sweep was ${days} days ago. See in the Actions tab if it still runs. GitHub turns a schedule off after 60 days without activity in the repository.`);
    }
  }

  // A pull request counts as read when nothing is left to do about its files.
  const settle = (r, print) => { if (r.item.files && r.item.same) o.state.set(r.item.number, r.item.version, print, r.item.next); };
  const rows = [];
  const noted = [];
  let unsure = false;
  const errors = o.errors = [];
  o.written = [];
  let changed = 0;
  const handle = async (list) => {
    const results = await inspectAll(list, o);
    missed.push(...unreadFiles(results));
    const flagged = results.filter((r) => !r.item.hidden && !['clean', 'noted'].includes(r.verdict)).sort((a, b) => (b.verdict === 'malicious') - (a.verdict === 'malicious') || b.score - a.score);
    for (const r of results) if (['clean', 'noted'].includes(r.verdict)) settle(r, o.state.get(r.item.number)?.print ?? null);
    noted.push(...results.filter((r) => r.verdict === 'noted'));
    unsure ||= results.some((r) => r.hold === 'unchecked');
    for (const [i, r] of flagged.entries()) {
      const canHide = HIDEABLE.has(r.item.kind);
      if (r.item.kind !== 'release' && gh.token && i < maxActions * 10) {
        const inside = await gh.isInsider(repo, r.item.login);
        if (inside) { rows.push({ r, ok: true, done: 'none (the author can write to this repository)' }); settle(r, null); continue; }
        if (inside === null && canHide && r.verdict === 'malicious') Object.assign(r, { verdict: 'suspicious', hold: 'unchecked' });
      }
      const plan = forecast(r, o);
      let done = [plan.text];
      if (mode === 'protect') {
        // posts that need no change do not count, but looking at them is not free either
        if (changed >= maxActions || i >= maxActions * 10) { done = ['none (max-actions reached)']; left++; }
        else {
          try { done = await act(r, o); } catch (e) { done = ['failed']; errors.push(e.message); }
          if (!done[0].startsWith('none')) changed++;
          if (!done.includes('failed') && (!done[0].startsWith('none') || done[0].startsWith('none (already'))) settle(r, fingerprint(r));
        }
      }
      rows.push({ r, done: done.join(', '), would: plan.is });
    }
    if (mode !== 'protect') return;
    // Hidden posts need nothing more, unless the run that hid them could not finish. One look at each will do.
    const since = event === 'workflow_dispatch' ? 0 : o.state.last - 3_600_000;
    for (const post of results.filter((r) => r.item.hidden && r.score > 0 && !(Date.parse(r.item.updatedAt) < since)).slice(0, maxActions * 10)) {
      if (changed >= maxActions) { left++; break; }
      const r = { ...post, verdict: 'malicious', hold: null };
      let done;
      try { done = await act(r, o); } catch (e) { done = ['failed']; errors.push(e.message); }
      if (done[0].startsWith('none')) continue;
      changed++;
      rows.push({ r, done: done.join(', ') });
    }
  };
  await handle(items);
  if (overdue) {
    // GitHub can start a sweep hours late. The new post came first, now have a look at the newest pull requests.
    const late = await newestPulls(gh, repo, 24, (n, version) => (items.some((i) => i.files && i.number === n) ? null : nextPage(n, version)));
    missed.push(...late.missed);
    items.push(...late.items);
    await handle(late.items);
  }

  if (approval) {
    for (const row of rows.filter((x) => !x.ok)) {
      row.ok = await approved(row.r, o).catch((e) => { gh.problems.add(`approval of a post (${e.message})`); return false; });
      if (row.ok) row.done = `none (a maintainer approved it with the label ${o.ignoreLabel})`;
    }
  }
  const flagged = rows.filter((row) => !row.ok);
  if (left) alarms.push(`max-actions (${maxActions}) was reached, so ${left} flagged post(s) are still as they were. ${o.sweep && !stateFile ? 'Start the sweep again to go on with them.' : 'The next sweep goes on with them.'}`);

  await confirm(o).catch((e) => errors.push(e.message));
  if (mode === 'protect' && alerts) {
    try {
      const did = await alert(o, rows);
      if (did) console.log(did);
    } catch (e) { errors.push(e.message); }
  }
  if (o.sweep && !blind && !unfinished && !left && !errors.length && !gh.limited) o.state.finished(start);
  // other events can read the cache of the default branch, but not write to it
  if (o.sweep) try { o.state.save(); } catch (e) { gh.problems.add(`commits for the next run (${e.message})`); }

  missed.push(...gh.problems);

  // logs and summaries are public, so the post itself never goes in here
  const head = `Checked ${items.filter((i) => !i.hidden).length} post(s), flagged ${flagged.length}.${rows.length > flagged.length ? ` ${rows.length - flagged.length} more came from people who can write here or were approved by a maintainer.` : ''}`;
  const lines = ['## rsGuard', '', `${head} Mode: \`${mode}\`.`, ...notes.flatMap((n) => ['', n])];
  const line = (s) => String(s).replace(/[\r\n%]/g, ' ');
  const help = advice([...missed, ...errors], mode === 'protect', event);
  // GitHub drops a summary of more than 1 MiB as a whole
  let room = 900_000;
  const add = (list, text) => {
    const kept = list.map(text).filter((l) => (room -= Buffer.byteLength(l) + 1) > 0);
    lines.push(...kept);
    if (kept.length < list.length) lines.push('', `${list.length - kept.length} more did not fit here. The log of this run has all flagged posts.`);
  };
  for (const a of alarms) lines.push('', `**${a}**`);
  if (skipped) lines.push('', `Skipped the files of ${skipped} pull request(s) without a new commit.`);
  if (o.sweep && hours > number('sweep-hours', 1, 720)) lines.push('', `The last complete sweep was a while ago, so this one looked back ${hours} hours.`);
  const would = (what) => flagged.filter((row) => row.would === what).length;
  if (mode === 'report') lines.push('', `Protect mode would hide ${would('hide')} and label ${would('label')} of them.`);
  if (missed.length) {
    lines.push('', '**Not everything was checked:**');
    add(missed, (m) => `- ${m.replace(/[\r\n]+/g, ' ')}`);
  }
  if (help) lines.push('', help);
  if (rows.length) {
    lines.push('', '| Post | Score | Verdict | Why | Action |', '|---|---|---|---|---|');
    add(rows, ({ r, done }) => {
      const why = r.signals.map((s) => s.text).join('; ') + (HOLD[r.hold] ? `; ${HOLD[r.hold]}` : '');
      return `| [${r.item.kind}](${r.item.url}) | ${r.score} | ${r.verdict} | ${why} | ${done} |`;
    });
  }
  if (noted.length) {
    lines.push('', 'Worth knowing, but no reason for a label:', '');
    add(noted, (r) => `- [pull request #${r.item.number}](${r.item.url}): ${r.signals.map((s) => s.text).join('; ')}`);
  }
  if (rows.some(({ r }) => r.signals.some((s) => s.id === 'workflow-code'))) {
    lines.push('', 'A title, text, branch or file name contains shell code. It only works if one of your workflows puts that text into a `run:` script, so pass it through `env:` instead.');
  }
  if (rows.some(({ r }) => r.signals.some((s) => REACHES_SECRETS.has(s.id)))) {
    lines.push('', '**Look at the workflow runs that started when this was posted.** If one of them ran the code, delete its log and change the secrets it could read. That can be too late already, and rsGuard cannot see it.');
  }
  const badRelease = rows.find(({ r }) => r.item.kind === 'release' && r.verdict === 'malicious');
  if (badRelease) lines.push('', '**A release of this repository looks like malware.** Check who published it and change the passwords and tokens of that account.');
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
  console.log(head);
  for (const n of notes) console.log(`::notice::${line(n)}`);
  // GitHub shows the first 10 warnings of a step, so what was found comes first
  for (const { r, done } of flagged) console.log(`::warning::${r.verdict} (${r.score}) ${line(r.item.url)} - ${r.signals.map((s) => s.id).join(', ')} - action: ${line(done)}`);
  for (const a of alarms) console.log(`::warning::${line(a)}`);
  for (const m of missed) console.log(`::warning::rsGuard did not check all ${line(m)}`);
  if (process.env.GITHUB_OUTPUT) {
    const result = flagged.length ? 'flagged' : missed.length || errors.length || unsure || (!items.length && !o.sweep) ? 'unchecked' : 'not-flagged';
    tell(result, `flagged=${flagged.length}\nscore=${Math.max(0, ...flagged.map(({ r }) => r.score))}\nstate-changed=${o.state.changed}\n`);
  }
  // these need a person, so do not end with a green check
  if (badRelease) throw new Error(`A release looks like malware: ${badRelease.r.item.url}`);
  if (blind) throw new Error(`Nothing could be read. First: ${missed[0]}. ${help}`.trim());
  if (errors.length) throw new Error(`${errors.length} action(s) failed. First: ${errors[0]}. ${help}`.trim());
}

main().catch((e) => {
  tell('unchecked');
  console.log(`::error::${String(e.message).replace(/[\r\n%]/g, ' ')}`);
  process.exitCode = 1;
});
