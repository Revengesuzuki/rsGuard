#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { analyze, verdict } from '../engine/detector.js';
import { RULES } from '../engine/rules.js';
import { GitHub } from '../src/github.js';
import { inspectAll, recentItems, unreadFiles } from '../src/scan.js';

const HELP = `Usage:
  rsguard check <file>            check one text file ("-" reads standard input)
  rsguard scan <owner/name>       check a repository's recent posts
      --hours 168                 how far back to look (default 168)
  rsguard rules                   list every rule and its points

Options:
  --json                          print JSON
  --allow host/path               trust an extra install address (repeatable)

Exit code: 0 nothing found, 1 something flagged, 2 wrong usage or incomplete scan.
rsguard never changes anything on GitHub, opens a link or runs a command.
Set GITHUB_TOKEN to also scan discussions, reviews and commit comments.`;

const HOLD = {
  warning: 'it warns others',
  quote: 'it quotes another post',
  'own-thread': 'its author opened the thread',
  question: 'it asks if this is safe or reports an attack',
  unchecked: 'GitHub did not answer every question about it',
  evidence: 'there is not enough evidence to hide it',
};

let args;
try {
  args = parseArgs({
    allowPositionals: true,
    options: { hours: { type: 'string', default: '168' }, json: { type: 'boolean' }, allow: { type: 'string', multiple: true, default: [] }, help: { type: 'boolean', short: 'h' } },
  });
} catch (e) { console.error(`${e.message}\n\n${HELP}`); process.exit(2); }
const { values: v, positionals: [command, target] } = args;
const why = (r) => [...r.signals.map((s) => `  +${s.points} ${s.text}`), ...(r.score >= 60 && r.hold ? [`  Would stay visible: ${HOLD[r.hold]}`] : [])].join('\n');

if (v.help) console.log(HELP);
else if (command === 'rules') {
  console.log(v.json ? JSON.stringify(RULES, null, 2) : RULES.map((r) => `${String(r.points).padStart(3)}  ${r.id.padEnd(20)} ${r.text}`).join('\n'));
} else if (command === 'check' && target) {
  let text;
  try { text = readFileSync(target === '-' ? 0 : target, 'utf8'); } catch (e) { console.error(`Cannot read ${target} (${e.code})`); process.exit(2); }
  const r = analyze(text, { allow: v.allow });
  const result = verdict(r);
  console.log(v.json ? JSON.stringify({ verdict: result, ...r }, null, 2) : [`${result} (${r.score})`, why(r), r.bare && '  Contains a download-and-run command. Check who posted it and where it leads.'].filter(Boolean).join('\n'));
  process.exitCode = result === 'clean' ? 0 : 1;
} else if (command === 'scan' && /^[\w.-]+\/[\w.-]+$/.test(target ?? '') && Number(v.hours) > 0) {
  const gh = new GitHub(process.env.GITHUB_TOKEN);
  const { items, missed } = await recentItems(gh, target, Number(v.hours));
  const seen = items.filter((i) => !i.hidden);
  const results = await inspectAll(seen, { gh, repo: target, allow: v.allow });
  missed.push(...unreadFiles(results));
  const flagged = results.filter((r) => !['clean', 'noted'].includes(r.verdict)).sort((a, b) => b.score - a.score);
  if (v.json) {
    console.log(JSON.stringify({ checked: seen.length, missed, flagged: flagged.map((r) => ({ verdict: r.verdict, score: r.score, kind: r.item.kind, url: r.item.url, author: r.item.login, signals: r.signals })) }, null, 2));
  } else {
    for (const r of flagged) console.log(`${r.verdict} (${r.score}) ${r.item.kind} ${r.item.url}\n${why(r)}`);
    console.log(`Checked ${seen.length} posts, flagged ${flagged.length}.`);
    for (const m of missed) console.log(`Not checked: ${m}`);
  }
  process.exitCode = flagged.length ? 1 : missed.length ? 2 : 0;
} else { console.error(HELP); process.exitCode = 2; }
