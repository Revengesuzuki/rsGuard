#!/usr/bin/env node
// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { analyze, verdict } from '../engine/detector.js';
import { RULES } from '../engine/rules.js';
import { GitHub } from '../src/github.js';
import { decode, inspectAll, recentItems, unreadFiles } from '../src/scan.js';

const HELP = `Usage:
  rsguard check <file>            check one text file ("-" reads standard input)
  rsguard scan <owner/name>       check a repository's recent posts (its address works too)
      --hours 168                 how far back to look (default 168)
  rsguard rules                   list every rule and its points

Options:
  --json                          print JSON
  --allow host/path               trust an extra install address (repeatable)
  --version                       print the version

Exit code: 0 nothing found, 1 something flagged, 2 wrong usage or incomplete scan.
rsguard never changes anything on GitHub, opens a link or runs a command.
Set GITHUB_TOKEN (or GH_TOKEN) to also scan discussions, reviews and commit comments.`;

const HOLD = {
  warning: 'it warns others',
  quote: 'it quotes another post',
  'own-thread': 'its author opened the thread',
  question: 'it asks if this is safe or reports an attack',
  unchecked: 'GitHub did not answer every question about it',
  evidence: 'there is not enough evidence to hide it',
};

const MOST_HOURS = 87_600; // ten years

class Usage extends Error {}
/** Ends with exit code 2 and one line that says what to do, without the whole help text. */
const wrong = (text) => { throw new Usage(text); };
const why = (r) => [...r.signals.map((s) => `  +${s.points} ${s.text}`), ...(r.score >= 60 && r.hold ? [`  Would stay visible: ${HOLD[r.hold]}`] : [])].join('\n');

async function readInput() {
  const parts = [];
  // readFileSync(0) fails with EAGAIN when the program in front of the pipe is slow
  for await (const part of process.stdin) parts.push(part);
  return Buffer.concat(parts);
}

async function readText(target) {
  let bytes;
  try { bytes = target === '-' ? await readInput() : readFileSync(target); } catch (e) {
    wrong(e.code === 'EISDIR' ? `${target} is a folder. Name one text file.` : `Cannot read ${target} (${e.code})`);
  }
  // Windows PowerShell writes UTF-16 with ">". Read as UTF-8, no rule would see a word of it.
  const text = bytes.length ? decode(bytes) : '';
  const name = target === '-' ? 'The input' : target;
  if (text === null) wrong(`${name} is not a text file. Save it as UTF-8.`);
  // the program in front of the pipe has probably failed
  if (!text.trim()) wrong(`${name} is empty, so nothing was checked.`);
  return text;
}

const PART = 120_000; // the engine reads no more than a post on GitHub can hold, a file can be longer
const SHARED = 20_000; // so that a lure at the seam is in one piece in the next part

/** The worst part of a text of any length, and the line where it starts. */
function analyzeAll(text, ctx) {
  const rank = (r) => ['clean', 'suspicious', 'malicious'].indexOf(verdict(r)) * 1000 + r.score + (r.bare ? 0.5 : 0);
  let worst = null;
  let line = 1;
  for (let at = 0; ;) {
    const r = { ...analyze(text.slice(at, at + PART), ctx), line };
    if (!worst || rank(r) > rank(worst)) worst = r;
    if (at + PART >= text.length) return worst;
    // go on at the start of a line, unless that line is endless
    const cut = at + PART - SHARED;
    const next = text.lastIndexOf('\n', cut) + 1;
    const from = next > at ? next : cut;
    line += text.slice(at, from).split('\n').length - 1;
    at = from;
  }
}

function repoOf(target) {
  const [, repo] = /^(?:(?:https?:\/\/)?(?:www\.)?github\.com\/)?([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/i.exec(target) ?? [];
  return repo ?? wrong(`"${target}" is not a repository. Write it as owner/name.`);
}

/**
 * One question first, so that a typo or an old token does not end in eight lines about parts that could not be read.
 * Returns the name that the repository has now. Under an old one its own install command would look like somebody else's.
 */
async function currentName(gh, repo) {
  try { return (await gh.request('GET', `/repos/${repo}`)).full_name ?? repo; } catch (e) {
    if (e.status === 404) wrong(`GitHub has no repository ${repo}${gh.token ? ', or your token may not read it' : '. A private one needs GITHUB_TOKEN'}.`);
    if (e.status === 401) wrong('GitHub does not accept the token in GITHUB_TOKEN or GH_TOKEN. Set a new one, or remove it to scan without one.');
    if (e.slowDown) wrong(gh.token ? 'GitHub allows no more requests with this token right now. Try again in an hour.' : 'GitHub allows 60 requests an hour without a token, and they are used up. Set GITHUB_TOKEN, or try again in an hour.');
    if (!e.status) wrong(`GitHub could not be reached (${e.cause?.code ?? e.message}).`);
    if (e.status === 403 && gh.token) wrong(`Your token may not read ${repo}. Some organizations have to approve a token first.`);
    return wrong(`GitHub answered ${e.status} instead of showing ${repo}.${e.status >= 500 ? ' Try again later.' : ''}`);
  }
}

async function main() {
  let args;
  try {
    args = parseArgs({
      allowPositionals: true,
      options: { hours: { type: 'string', default: '168' }, json: { type: 'boolean' }, allow: { type: 'string', multiple: true, default: [] }, help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' } },
    });
  } catch (e) { wrong(`${e.message.split(/\.\s/)[0]}. See rsguard --help.`); }
  const { values: v, positionals: [command, target, ...more] } = args;
  const allow = v.allow.flatMap((x) => x.split(/[\s,]+/)).filter(Boolean);

  if (v.help) return console.log(HELP);
  if (v.version) return console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
  if (!command) { console.error(HELP); process.exitCode = 2; return undefined; }
  if (command === 'rules') {
    return console.log(v.json ? JSON.stringify(RULES, null, 2) : RULES.map((r) => `${String(r.points).padStart(3)}  ${r.id.padEnd(20)} ${r.text}`).join('\n'));
  }
  if (!['check', 'scan'].includes(command)) wrong(`Unknown command "${command}". Use check, scan or rules.`);
  if (!target) wrong(command === 'check' ? 'Name a text file: rsguard check comment.txt' : 'Name a repository: rsguard scan owner/name');
  // silence about the second file would look like "clean"
  if (more.length) wrong(`${command} takes one ${command === 'check' ? 'file' : 'repository'} at a time, so "${more[0]}" was not checked.`);

  if (command === 'check') {
    const { line, ...r } = analyzeAll(await readText(target), { allow });
    const result = verdict(r);
    console.log(v.json ? JSON.stringify({ verdict: result, ...r, ...(line > 1 && { line }) }, null, 2) : [`${result} (${r.score})${line > 1 ? `, in the part that starts at line ${line}` : ''}`, why(r), r.bare && '  Contains a download-and-run command. Check who posted it and where it leads.'].filter(Boolean).join('\n'));
    process.exitCode = result === 'clean' ? 0 : 1;
    return undefined;
  }

  const asked = repoOf(target);
  const hours = Number(v.hours);
  if (!(hours > 0 && hours <= MOST_HOURS)) wrong(`--hours must be a number above 0 and up to ${MOST_HOURS}, not "${v.hours}".`);
  const gh = new GitHub(process.env.GITHUB_TOKEN || process.env.GH_TOKEN);
  const repo = await currentName(gh, asked);
  if (process.stderr.isTTY) console.error(`Reading ${repo}, this can take a few minutes.`);
  const { items, missed } = await recentItems(gh, repo, hours);
  const seen = items.filter((i) => !i.hidden);
  const results = await inspectAll(seen, { gh, repo, allow });
  missed.push(...unreadFiles(results), ...gh.problems);
  const flagged = results.filter((r) => !['clean', 'noted'].includes(r.verdict)).sort((a, b) => b.score - a.score);
  if (v.json) {
    console.log(JSON.stringify({ checked: seen.length, missed, flagged: flagged.map((r) => ({ verdict: r.verdict, score: r.score, kind: r.item.kind, url: r.item.url, author: r.item.login, signals: r.signals })) }, null, 2));
  } else {
    for (const r of flagged) console.log(`${r.verdict} (${r.score}) ${r.item.kind} ${r.item.url}\n${why(r)}`);
    console.log(`Checked ${seen.length} posts, flagged ${flagged.length}.`);
    for (const m of missed) console.log(`Not checked: ${m}`);
  }
  process.exitCode = flagged.length ? 1 : missed.length ? 2 : 0;
  return undefined;
}

main().catch((e) => {
  console.error(e instanceof Usage ? e.message : `rsguard stopped: ${e.message}`);
  process.exitCode = 2;
});
