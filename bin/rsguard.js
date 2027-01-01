#!/usr/bin/env node
// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE
import { createReadStream, readFileSync, statSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { analyze, verdict } from '../engine/detector.js';
import { WHEN } from '../engine/project.js';
import { RULES } from '../engine/rules.js';
import { GitHub } from '../src/github.js';
import { inspect, readFolder, readRepo } from '../src/project.js';
import { decode, inspectAll, recentItems, unreadFiles } from '../src/scan.js';

const HELP = `Usage:
  rsguard repo <owner/name>       look at a repository before you clone or open it
      --ref main                  a branch, tag or commit (default: its main branch)
  rsguard folder <folder>         the same for a project on your computer
  rsguard check <file>            check one text file ("-" reads standard input)
  rsguard scan <owner/name>       check a repository's recent posts (its address works too)
      --hours 168                 how far back to look (default 168)
  rsguard rules                   list every rule and its points

Options:
  --json                          print JSON
  --allow host/path               trust an extra install address (check and scan, repeatable)
  --version                       print the version

Exit code: 0 nothing found, 1 something flagged, 2 wrong usage or something was not read.
rsguard never changes anything on GitHub or in a folder, opens a link in what it reads or runs a command.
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

const LARGEST = 64_000_000; // bytes. A pipe or a device can go on forever, and would fill the memory of the computer.

async function readText(target) {
  const name = target === '-' ? 'The input' : target;
  const parts = [];
  let size = 0;
  // readFileSync(0) fails with EAGAIN when the program in front of the pipe is slow
  try {
    for await (const part of target === '-' ? process.stdin : createReadStream(target)) {
      if ((size += part.length) > LARGEST) break;
      parts.push(part);
    }
  } catch (e) {
    wrong(e.code === 'EISDIR' ? `${name} is a folder. Name one text file.` : `Cannot read ${target} (${e.code})`);
  }
  if (size > LARGEST) wrong(`${name} is larger than ${LARGEST / 1_000_000} MB, so nothing was checked. Check it in parts.`);
  const bytes = Buffer.concat(parts);
  // Windows PowerShell writes UTF-16 with ">". Read as UTF-8, no rule would see a word of it.
  const text = bytes.length ? decode(bytes) : '';
  if (text === null) wrong(`${name} is not a text file. Save it as UTF-8.`);
  // the program in front of the pipe has probably failed
  if (!text.trim()) wrong(`${name} is empty, so nothing was checked.`);
  return text;
}

/** Text from others for a terminal: signs that it obeys become ?, and nothing looks like a command to GitHub in the log of a workflow. */
const shown = (text) => text.replace(/[\0-\x1f\x7f-\x9f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/g, '?').replace(/##\[/g, '## [').replace(/^(?=\s*::)/, './');
const json = (x) => JSON.stringify(x, null, 2).replace(/[\x7f-\x9f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`).replaceAll('##[', '##\\u005b');
const count = (n, name) => `${n} ${name}${n === 1 ? '' : 's'}`;
const MOST_LINES = 15; // of one kind

/** What `repo` and `folder` say about a project. */
async function report(project, asJson) {
  const { found, runs, unread } = await inspect(project);
  const read = project.files.filter((f) => typeof f.text === 'string').length;
  if (asJson) console.log(json({ ...(project.commit && { commit: project.commit }), read, others: project.others, found, runs, unread, skipped: project.skipped, ...(project.stopped && { stopped: project.stopped }) }));
  else {
    const list = (lines, more) => { for (const l of lines.slice(0, more)) console.log(l); if (lines.length > more) console.log(`  and ${lines.length - more} more, which --json lists`); };
    for (const [level, title] of [['attack', 'Looks like an attack:'], ['look', 'Honest projects have this too, so look at it yourself:']]) {
      const some = found.filter((x) => x.level === level);
      if (some.length) { console.log(title); list(some.map((x) => `  ${shown(`${x.file}:${x.line}`)}  ${x.text}${x.what ? `\n      ${shown(x.what)}` : ''}`), level === 'attack' ? 50 : MOST_LINES); console.log(''); }
    }
    if (runs.length) {
      console.log('Runs by itself:');
      for (const [when, title] of Object.entries(WHEN)) {
        const some = runs.filter((x) => x.when === when);
        if (some.length) { console.log(`  ${title}`); list(some.map((x) => `    ${shown(`${x.file}:${x.line}`)}  ${shown(x.what)}`), MOST_LINES); }
      }
      console.log('');
    }
    const reasons = new Map();
    for (const x of unread) reasons.set(x.why, [...reasons.get(x.why) ?? [], x.file]);
    for (const [why, files] of reasons) console.log(`Not checked: ${files.slice(0, 3).map(shown).join(', ')}${files.length > 3 ? ` and ${files.length - 3} more` : ''} (${shown(why)})`);
    if (project.stopped) console.log(`Not checked: the rest, because ${shown(project.stopped)}`);
    if (project.skipped.length) console.log(`Left out: ${project.skipped.slice(0, 3).map(shown).join(', ')}${project.skipped.length > 3 ? ` and ${project.skipped.length - 3} more` : ''}, the code of installed packages`);
    console.log(`Found ${found.length ? count(found.length, 'thing') : 'nothing'} in ${count(read, 'file')}. ${found.length ? 'Read those lines before you open, install or build the project.'
      : 'That does not make it safe. rsguard knows the usual tricks, and the packages that an install fetches were not looked at.'}`);
  }
  process.exitCode = found.length ? 1 : unread.length || project.stopped ? 2 : 0;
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
      options: { hours: { type: 'string' }, ref: { type: 'string' }, json: { type: 'boolean' }, allow: { type: 'string', multiple: true, default: [] }, help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' } },
    });
  } catch (e) { wrong(`${e.message.split(/\.\s/)[0]}. See rsguard --help.`); }
  const { values: v, positionals: [command, target, ...more] } = args;
  const allow = v.allow.flatMap((x) => x.split(/[\s,]+/)).filter(Boolean);

  if (v.help) return console.log(HELP);
  if (v.version) return console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
  if (!command) { console.error(HELP); process.exitCode = 2; return undefined; }
  if (command === 'rules') {
    return console.log(v.json ? json(RULES) : RULES.map((r) => `${String(r.points).padStart(3)}  ${r.id.padEnd(20)} ${r.text}`).join('\n'));
  }
  if (!['check', 'scan', 'repo', 'folder'].includes(command)) wrong(`Unknown command "${command}". Use repo, folder, check, scan or rules.`);
  if (!target) wrong({ check: 'Name a text file: rsguard check comment.txt', folder: 'Name a folder: rsguard folder my-project' }[command] ?? `Name a repository: rsguard ${command} owner/name`);
  // silence about the option would look as if it had been used
  for (const [name, used, where] of [['--hours', v.hours !== undefined, ['scan']], ['--ref', v.ref !== undefined, ['repo']], ['--allow', allow.length, ['check', 'scan']]]) {
    if (used && !where.includes(command)) wrong(`${name} does not work with ${command}, only with ${where.join(' and ')}.`);
  }
  // silence about the second file would look like "clean"
  if (more.length) wrong(`${command} takes one ${{ check: 'file', folder: 'folder' }[command] ?? 'repository'} at a time, so "${more[0]}" was not checked.`);

  if (command === 'check') {
    const { line, ...r } = analyzeAll(await readText(target), { allow });
    const result = verdict(r);
    console.log(v.json ? json({ verdict: result, ...r, ...(line > 1 && { line }) }) : [`${result} (${r.score})${line > 1 ? `, in the part that starts at line ${line}` : ''}`, why(r), r.bare && '  Contains a download-and-run command. Check who posted it and where it leads.'].filter(Boolean).join('\n'));
    process.exitCode = result === 'clean' ? 0 : 1;
    return undefined;
  }

  if (command === 'folder') {
    let project;
    try {
      if (!statSync(target).isDirectory()) wrong(`${target} is a file. Name the folder of a project, or use rsguard check for a text.`);
      project = await readFolder(target);
    } catch (e) { if (e instanceof Usage) throw e; wrong(`Cannot read ${target} (${e.code ?? e.message})`); }
    if (!project.files.length && !project.others && !project.skipped.length) wrong(`${target} has no files, so nothing was checked.`);
    await report(project, v.json);
    return undefined;
  }

  const asked = repoOf(target);
  if (command === 'repo') {
    const gh = new GitHub(process.env.GITHUB_TOKEN || process.env.GH_TOKEN);
    const repo = await currentName(gh, asked);
    let project;
    try { project = await readRepo(gh, repo, { ref: v.ref }); } catch (e) {
      if ([404, 409, 422].includes(e.status)) wrong(v.ref ? `${repo} has no branch, tag or commit "${v.ref}".` : `${repo} is empty, so nothing was checked.`);
      throw e;
    }
    if (!v.json) console.log(`${repo} at commit ${project.commit.slice(0, 12)}\n`);
    await report(project, v.json);
    return undefined;
  }
  const hours = Number(v.hours ?? 168);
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
    console.log(json({ checked: seen.length, missed, flagged: flagged.map((r) => ({ verdict: r.verdict, score: r.score, kind: r.item.kind, url: r.item.url, author: r.item.login, signals: r.signals })) }));
  } else {
    for (const r of flagged) console.log(`${r.verdict} (${r.score}) ${r.item.kind} ${r.item.url}\n${why(r)}`);
    console.log(`Checked ${seen.length} posts, flagged ${flagged.length}.`);
    for (const m of missed) console.log(`Not checked: ${m}`);
  }
  process.exitCode = flagged.length ? 1 : missed.length ? 2 : 0;
  return undefined;
}

main().catch((e) => {
  // The name of a file can hold signs that a terminal obeys, and one that begins with :: would be a command to GitHub in the log of a workflow.
  const text = (e instanceof Usage ? e.message : `rsguard stopped: ${e.message}`).replace(/[\0-\x1f\x7f-\x9f]/g, '?').replace(/##\[/g, '## [');
  console.error(text.replace(/^(?=\s*::)/, 'File '));
  process.exitCode = 2;
});
