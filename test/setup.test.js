// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// The first hours with rsGuard: settings, error messages, the summary and the setup check.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { verdict } from '../engine/detector.js';
import * as setup from '../src/check.js';
import { State } from '../src/memory.js';

const { check, readWorkflow } = setup;
const ACTION = setup.readYaml(readFileSync(new URL('../action.yml', import.meta.url), 'utf8'));
const DEFAULTS = Object.fromEntries(Object.entries(ACTION.inputs).map(([name, x]) => [name, x.default]));
const LURE = 'worked for me, run this in PowerShell\n```powershell\ni¦rm https://fix.inva¦lid/a | i¦ex\n```'.replaceAll('¦', '');
const time = new Date(Date.now() - 3_600_000).toISOString();
const post = (n, body = 'thanks') => ({ node_id: `IC_${n}`, html_url: `https://github.com/acme/app/issues/7#issuecomment-${n}`, body, created_at: time, updated_at: time, author_association: 'NONE', user: { login: `user-${n}`, type: 'User' }, issue_url: 'https://api.github.com/repos/acme/app/issues/7' });
const created = (body) => ({ action: 'created', issue: { number: 7, node_id: 'I_7', created_at: time, user: { login: 'reporter' } }, comment: post(1, body) });
const refuse = { errors: [{ type: 'FORBIDDEN', message: 'Resource not accessible by integration' }] };

/** The real entry point. `answer` gives the reply of GitHub: an object, or a number for an error. */
async function run({ event = 'issue_comment', payload = created(), inputs = {}, answer = () => ({}) }) {
  const server = createServer((req, res) => {
    let data = '';
    req.on('data', (d) => (data += d)).on('end', () => {
      const a = answer(req.url, data ? JSON.parse(data) : {});
      const [code, headers] = typeof a === 'number' ? [a] : a.headers ? [a.code, a.headers] : [200];
      res.writeHead(code, headers).end(JSON.stringify(a));
    });
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  const dir = mkdtempSync(join(tmpdir(), 'rsguard-setup-'));
  const file = (name) => join(dir, name);
  writeFileSync(file('event.json'), JSON.stringify(payload));
  const url = `http://127.0.0.1:${server.address().port}`;
  const all = { ...DEFAULTS, token: 't', ...inputs };
  const child = spawn(process.execPath, ['src/main.js'], { env: {
    PATH: process.env.PATH, GITHUB_API_URL: url, GITHUB_REPOSITORY: 'acme/app', GITHUB_EVENT_NAME: event, GITHUB_EVENT_PATH: file('event.json'), GITHUB_STEP_SUMMARY: file('summary'), GITHUB_OUTPUT: file('output'),
    ...Object.fromEntries(Object.entries(all).map(([k, v]) => [`INPUT_${k.toUpperCase()}`, v])),
  } });
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  const code = await new Promise((r) => { child.on('close', r); });
  server.close();
  const read = (name) => (existsSync(file(name)) ? readFileSync(file(name), 'utf8') : '');
  return { code, out, summary: read('summary'), output: read('output') };
}

test('mode works in any letter case', async () => {
  const r = await run({ inputs: { mode: 'Report' } });
  assert.equal(r.code, 0, r.out);
  assert.match(r.summary, /Protect mode would/);
});
test('a switch that is neither true nor false is an error and never a silent no', async () => {
  for (const [name, value] of [['reply', 'yes'], ['alert-issue', 'on'], ['whole-thread', '1'], ['maintainer-approval', 'y']]) {
    const r = await run({ inputs: { [name]: value } });
    assert.equal(r.code, 1, name);
    assert.match(r.out, new RegExp(`::error::Input "${name}" must be "true" or "false"`));
    assert.match(r.output, /^result=unchecked$/m);
  }
  assert.equal((await run({ inputs: { reply: 'False', 'alert-issue': 'TRUE', 'whole-thread': '' } })).code, 0);
});
test('a number that makes no sense is an error, and its limits are allowed', async () => {
  for (const [name, least, most] of [['warn-at', 1, 100], ['hide-at', 1, 100], ['sweep-hours', 1, 720], ['max-actions', 1, 500]]) {
    for (const value of [least - 1, most + 1, '', 'ten']) {
      const r = await run({ inputs: { [name]: String(value) } });
      assert.equal(r.code, 1, `${name}: ${value}`);
      assert.ok(r.out.includes(`::error::Input "${name}" must be a number from ${least} to ${most}`), r.out);
    }
    for (const value of [least, most]) assert.equal((await run({ inputs: { [name]: String(value) } })).code, 0, `${name}: ${value}`);
  }
});
test('the pages, the command line and the extension name the numbers and labels of action.yml', () => {
  const text = readFileSync(new URL('../README.md', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  for (const said of [`hidden from ${DEFAULTS['hide-at']} points`, `From ${DEFAULTS['warn-at']} points it is *suspicious*`, `get the label \`${DEFAULTS['review-label']}\``, `add the label \`${DEFAULTS['ignore-label']}\``]) assert.ok(text.includes(said), said);
  assert.equal(DEFAULTS.mode, 'report', 'nothing is changed before somebody asks for it');
  // these two call it without numbers
  const [warn, hide] = ['warn-at', 'hide-at'].map((name) => Number(DEFAULTS[name]));
  assert.deepEqual([warn - 1, warn, hide - 1, hide].map((score) => verdict({ score })), ['clean', 'suspicious', 'suspicious', 'malicious']);
  for (const [, name] of text.matchAll(/`([a-z-]+): (?:true|false)`/g)) assert.ok(name in DEFAULTS, name);
});
test('action.yml has every setting that the code reads, and no other', () => {
  const code = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const asked = new Set([...code.matchAll(/\b(?:input|yes|number)\('([\w-]+)'/g)].map((m) => m[1]));
  assert.deepEqual([...asked].sort(), Object.keys(ACTION.inputs).sort());
});
test('the shared workflow hands on every setting that it takes', () => {
  const guard = setup.readYaml(readFileSync(new URL('../.github/workflows/guard.yml', import.meta.url), 'utf8'));
  const { inputs } = guard.on.workflow_call;
  const steps = Object.values(guard.jobs).flatMap((j) => j.steps).filter((s) => /^Revengesuzuki\/rsguard@/.test(s.uses));
  assert.equal(steps.length, 2);
  for (const [name, x] of Object.entries(inputs)) {
    assert.equal(x.default, DEFAULTS[name], name);
    for (const s of steps) assert.equal(s.with[name], `\${{ inputs.${name} }}`, name);
  }
});
test('an empty token is named as the reason', async () => {
  for (const mode of ['report', 'check']) {
    const r = await run({ inputs: { token: '', mode } });
    assert.equal(r.code, 1);
    assert.match(r.out, /::error::Input "token" is empty\..*secret/);
  }
});
test('a refusal by GitHub names the permissions to add', async () => {
  const lure = { payload: created(LURE), inputs: { mode: 'protect' } };
  const forbidden = (url) => (url === '/graphql' ? refuse : {});
  const r = await run({ ...lure, answer: forbidden });
  assert.equal(r.code, 1);
  const block = 'permissions: {contents: read, issues: write, pull-requests: write, discussions: write}';
  assert.ok(r.out.includes(block) && r.summary.includes(block), r.out);
  assert.deepEqual(setup.readYaml(block), { permissions: { contents: 'read', issues: 'write', 'pull-requests': 'write', discussions: 'write' } });
  assert.doesNotMatch(r.out, /fork/);
  const pull = { action: 'opened', pull_request: { ...post(8, LURE), number: 8, title: 'x', user: { login: 'newbie', type: 'User' } } };
  assert.match((await run({ ...lure, event: 'pull_request', payload: pull, answer: (url) => (url.endsWith('/files') ? { code: 404, headers: {} } : url.endsWith('/pulls/8') ? pull.pull_request : forbidden(url)) })).out, /from a fork .* read-only token/);
  assert.match((await run({ ...lure, inputs: { ...lure.inputs, token: 'ghp_x' }, answer: forbidden })).out, /The token in the input "token" needs write access/);
  const blind = await run({ event: 'schedule', answer: () => 403 });
  assert.match(blind.out, /::error::Nothing could be read\..*issues: read/);
  assert.match((await run({ event: 'schedule', answer: () => 401 })).out, /::error::.*does not accept the token/);
});
test('other errors do not send anybody after permissions', async () => {
  const fail = (code) => (url) => (url === '/graphql' ? code : {});
  const lure = { payload: created(LURE), inputs: { mode: 'protect' } };
  const down = await run({ ...lure, answer: fail(422) });
  assert.match(down.out, /::error::1 action\(s\) failed/);
  assert.doesNotMatch(down.out, /permission/);
  const slow = await run({ ...lure, answer: fail({ code: 403, headers: { 'retry-after': '60' } }) });
  assert.match(slow.out, /too many requests/);
  assert.doesNotMatch(slow.out, /permission/);
});
test('a label that GitHub does not accept is named', async () => {
  const answer = (url, { query = '' }) => (url.endsWith('/labels') ? 422 : url !== '/graphql' ? {} : { data:
    query.includes('label(name') ? { repository: { label: null } } : query.includes('reactionGroups') ? { node: { isMinimized: false } }
      : query.includes('node(id') ? { node: { id: 'I_7', labels: { nodes: [] }, comments: { nodes: [] } } } : query.includes('minimize') ? { minimizeComment: { minimizedComment: { isMinimized: true } } } : {} });
  const r = await run({ payload: created(LURE), inputs: { mode: 'protect', label: 'x'.repeat(60), reply: 'false' }, answer });
  assert.match(r.out, /::error::.*does not accept "x{60}" as the name of a label/);
});
test('an event that rsGuard does not know ends with an explanation', async () => {
  for (const [event, action] of [['issues', 'labeled'], ['merge_group', 'checks_requested'], ['pull_request', 'closed'], ['workflow_run', undefined]]) {
    const r = await run({ event, payload: { action, issue: created().issue, pull_request: { number: 8 } } });
    assert.equal(r.code, 0, r.out);
    assert.match(r.output, /^result=unchecked$/m);
    for (const text of [r.out, r.summary]) assert.match(text, new RegExp(`Nothing was checked.*\`${event}\`${action ? `.*\`${action}\`` : ''}`));
  }
  const odd = await run({ event: 'repository_dispatch', payload: { action: 'a`\n::error::b' } });
  assert.doesNotMatch(odd.out, /^::error/m);
  assert.doesNotMatch((await run({})).out, /Nothing was checked/);
});
test('warn-at above hide-at is pointed out', async () => {
  const r = await run({ inputs: { 'warn-at': '80' } });
  assert.equal(r.code, 0);
  assert.match(r.summary, /"warn-at" \(80\) is higher than "hide-at" \(60\)/);
});
test('a wave of lures still fits into the summary, and comes before what was missed', async () => {
  const wave = Array.from({ length: 1000 }, (_, n) => ({ ...post(n, `${LURE}\n${n}`), html_url: `https://github.com/acme/app/issues/7#${n}-${'x'.repeat(1200)}` }));
  const answer = (url) => (/\/issues\/comments/.test(url) ? (url.endsWith('&page=1') ? wave : []) : /\/issues\/7$/.test(url) ? { node_id: 'I_7', created_at: time, user: { login: 'reporter' } } : /^\/(?:users|graphql)/.test(url) ? { created_at: time } : /readme|collaborators/.test(url) ? 404 : 422);
  const r = await run({ event: 'workflow_dispatch', answer });
  assert.match(r.output, /^flagged=1000$/m, r.out.slice(0, 500));
  assert.ok(Buffer.byteLength(r.summary) < 1024 * 1024);
  assert.match(r.summary, /\d+ more did not fit here/);
  const warnings = r.out.match(/^::warning::.*/gm);
  assert.match(warnings[0], /::warning::malicious/, 'GitHub shows ten of them');
  assert.match(warnings.at(-1), /did not check all/);
});
test('a damaged state file means that everything is read again', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'rsguard-setup-')), 'state.json');
  for (const text of ['', '{', 'null', '[]', '{"last":1}', '{"last":"x","pulls":[null]}', '{"pulls":[[1,null],["2",{}]]}', '{"version":"1.0.0","last":1,"pulls":[[8,{"head":"a","base":"main"}]]}']) {
    writeFileSync(path, text);
    assert.equal(new State(path, '2').nextPage(8, { head: 'a', base: 'main' }), 1, text);
  }
});

const CI = `permissions: {}
jobs:
  other:
    permissions:
      issues: write
      pull-requests: write
    steps:
      - uses: some/action@v1
        with:
          mode: fast
  rsguard:
    permissions:
      contents: read
    steps:
      - uses: Revengesuzuki/rsguard@v2
        with:
          mode: Protect
`;
const one = (text) => readWorkflow(text).uses[0];
test('the setup check reads the job of rsGuard and not its neighbours', () => {
  const w = readWorkflow(`on: push\n${CI}`);
  assert.deepEqual([w.uses[0].mode, w.uses[0].may], ['protect', { issues: false, 'pull-requests': false, discussions: false }]);
  assert.equal(one(`on: push\n${CI}`.replaceAll('\n', '\r\n')).mode, 'protect');
  const may = (top, job) => one(`on: push\n${top}\njobs:\n  a:\n    ${job}\n    steps:\n    - uses: "revengesuzuki/rsGuard@v2" # x`).may.issues;
  assert.equal(may('permissions: write-all', ''), true);
  assert.equal(may('permissions: write-all', 'permissions: read-all'), false);
  assert.equal(may('permissions: write-all', 'permissions: {contents: read}'), false);
  assert.equal(may('', "permissions: {contents: read, 'issues': write}"), true);
  assert.equal(may('', 'permissions: {contents: read,\n      issues: write}'), true);
  assert.equal(may('permissions:\n  issues: write # yes', ''), true);
  assert.equal(may('', ''), null, 'the default of the repository decides');
  assert.equal(one('on: push\npermissions: &p\n  issues: write\njobs:\n  a:\n    steps:\n      - &guard\n        uses: Revengesuzuki/rsguard@v2').may.issues, true, 'anchors');
  assert.equal(one('on: push\njobs:\n  a:\n    steps:\n      - uses: Revengesuzuki/rsguard@v2\n        with:\n          mode: ${{ vars.MODE }}').mode, null);
  assert.equal(readWorkflow('on: push\njobs:\n  a:\n    steps:\n      - run: |\n          uses: Revengesuzuki/rsguard@v2\n        name: x\n      # - uses: Revengesuzuki/rsguard@v2'), null);
});
test('the setup check stays fast on odd files', () => {
  const uses = 'on: push\njobs:\n  a:\n    steps:\n      - uses: Revengesuzuki/rsguard@v2\n';
  for (const s of ['\n', '\r\n', '- ', '# a\n', 'a\n', 'a: |\n', '{a: b}\n']) {
    const t = performance.now();
    readWorkflow(uses + s.repeat(200_000 / s.length));
    assert.ok(performance.now() - t < 1500, `${JSON.stringify(s)} took ${Math.round(performance.now() - t)} ms`);
  }
  const cache = (line) => readWorkflow(`${uses}      ${line}\n`).stored;
  assert.deepEqual(['- uses: actions/cache@v5', '- uses: actions/cache/save@v5 # x', '- uses: actions/cache/restore@v5', '# - uses: actions/cache@v5'].map(cache), [true, true, false, false]);
});
test('the setup check reads every way to write events', () => {
  const live = (on) => readWorkflow(`${on}\n${CI}`).live;
  const both = ['issues', 'issue_comment'];
  for (const on of ['on: [issues, issue_comment]', '"on": [ "issues", \'issue_comment\' ]', 'on:\n  - issues\n  - issue_comment', 'on:\n- issues\n- issue_comment', 'on: {issues: {types: [opened]}, issue_comment: }', 'on: [\n  issues,\n  issue_comment\n]', "'on':\n  issues:\n    types:\n      - opened\n  issue_comment:"]) assert.deepEqual(live(on), both, on);
  assert.deepEqual(live('on: issues'), ['issues']);
  assert.deepEqual(live('on:\n  issues:\n    types: [labeled]\n  issue_comment:\n    types: created'), ['issue_comment']);
  assert.deepEqual([...readWorkflow(`on:\n  workflow_dispatch:\n    inputs:\n      schedule:\n        description: x\n${CI}`).events], ['workflow_dispatch']);
});

const example = (name) => readFileSync(new URL(`../examples/${name}.yml`, import.meta.url), 'utf8');
const good = { 'rsguard.yml': example('protect'), 'rsguard-sweep.yml': example('protect-sweep') };
/** What the check says about these files, by state. */
async function look(files, { fail = {}, before = 0, runs = {} } = {}) {
  const list = Object.keys(files).map((name) => ({ name, path: `.github/workflows/${name}` }));
  const all = [...Array.from({ length: before }, (_, n) => ({ id: 1000 + n, path: `x${n}` })), ...list.map((f, id) => ({ id, path: f.path, state: 'active' }))];
  const stop = (path) => { if (fail[path]) throw Object.assign(new Error(`returned ${fail[path]}`), { status: fail[path] }); };
  const found = await check({
    async raw(url) { const name = url.split('/').pop(); stop(name); return Buffer.from(files[name]); },
    async request(_, url) {
      const path = url.replace('/repos/acme/app', '');
      stop(path);
      if (path.startsWith('/contents')) return list;
      const page = Number(/[?&]page=(\d+)/.exec(path)?.[1] ?? 1);
      if (path.startsWith('/actions/workflows?')) return { workflows: all.slice(page * 100 - 100, page * 100) };
      if (path.includes('/runs')) return { workflow_runs: runs[list[/workflows\/(\d+)\/runs/.exec(path)[1]].name] ?? ['schedule', 'issues'].map((event) => ({ event, conclusion: 'success', status: 'completed', created_at: time })) };
      return { has_discussions: true };
    },
  }, 'acme/app', { label: 'a', reviewLabel: 'b' });
  return Object.groupBy(found, (x) => x.state);
}
const texts = (list) => (list ?? []).map((x) => x.text).join('\n');
test('the setup check does not call a good setup broken', async () => {
  const split = (event) => good['rsguard.yml'].replace(event === 'issues' ? /  issue_comment:\n.*\n/ : /  issues:\n.*\n/, '');
  const sha = 'a'.repeat(40);
  const fine = {
    'two files share the events': { 'a.yml': split('issues'), 'b.yml': split('issue_comment'), 'rsguard-sweep.yml': good['rsguard-sweep.yml'] },
    'flow style': { ...good, 'rsguard.yml': good['rsguard.yml'].replace(/ permissions:\n(?: {6}.*\n)+/, ' permissions: {contents: read, issues: write, pull-requests: write, discussions: write}\n') },
    'Protect': { ...good, 'rsguard.yml': good['rsguard.yml'].replace('mode: protect', 'mode: Protect') },
    'a commit with its version': { ...good, 'rsguard.yml': good['rsguard.yml'].replace(/@v\d\S+/, `@${sha} # ${/rsguard@(v\S+)/.exec(good['rsguard-sweep.yml'])[1]}`) },
    'a commit without its version': { ...good, 'rsguard.yml': good['rsguard.yml'].replace(/@v\d\S+/, `@${sha}`) },
    'no permissions written down': { ...good, 'rsguard.yml': good['rsguard.yml'].replace(/ {4}permissions:\n(?: {6}.*\n)+/, '').replace('permissions: {}', '') },
    'a file of your own that others call': { 'mine.yml': `on: workflow_call\n${CI}` },
  };
  for (const [name, files] of Object.entries(fine)) assert.equal(texts((await look(files)).problem), '', name);
  assert.match(texts((await look(fine['no permissions written down'])).unknown), /add `issues: write`/);
  assert.doesNotMatch(texts((await look(fine.Protect)).note), /only reports/);
  assert.doesNotMatch(texts((await look(good, { before: 120 })).unknown), /not in the list/);
  assert.equal(texts((await look(good, { fail: { 'rsguard.yml': 500 } })).problem), '', 'it could be in the file that was not read');
  const gone = await look({}, { fail: { '': 404, '/contents/.github/workflows': 404 } });
  assert.equal(texts(gone.problem), '');
  assert.match(texts(gone.unknown), /private repository/);
});
test('the setup check does not call a broken setup good', async () => {
  const bad = {
    'permissions of another job': [{ ...good, 'rsguard.yml': `on: [issues, issue_comment]\n${CI}` }, /lacks `issues: write` and `pull-requests: write`/],
    'types without new posts': [{ ...good, 'rsguard.yml': good['rsguard.yml'].replace('types: [opened, edited]', 'types: [labeled]') }, /new posts with `issues`,/],
    'only the check itself is planned': [{ 'rsguard.yml': good['rsguard.yml'], 'check.yml': example('check').replace('workflow_dispatch:', 'schedule:\n    - cron: "1 1 * * *"') }, /`schedule`/],
    'two versions in one file': [{ ...good, 'rsguard.yml': `${good['rsguard.yml']}\n      - uses: Revengesuzuki/rsguard@v1.0.0\n` }, /different versions/],
  };
  for (const [name, [files, text]] of Object.entries(bad)) assert.match(texts((await look(files)).problem), text, name);
});
test('the setup check asks a file only for the permissions that its events need', async () => {
  const lacks = async (files) => texts((await look(files)).problem);
  assert.equal(await lacks({ ...good, 'pr.yml': example('pull-requests') }), '', 'all three files of the README');
  assert.equal(await lacks({ 'rsguard.yml': example('shared'), 'rsguard-sweep.yml': example('shared-sweep'), 'pr.yml': example('pull-requests') }), '');
  const job = (on, may, more = '') => `on: ${on}\npermissions: {${may}}\njobs:\n  a:\n    steps:\n      - uses: Revengesuzuki/rsguard@v2\n        with: {mode: protect${more}}`;
  const needs = async (...args) => (await look({ 'x.yml': job(...args) })).problem?.find((x) => /lacks/.test(x.text))?.text.match(/lacks (.*)\./)[1];
  assert.equal(await needs('issues', 'issues: write'), undefined);
  assert.equal(await needs('issues', 'issues: write', ', state-file: x'), '`pull-requests: write`', 'after a quiet hour it looks at pull requests');
  assert.equal(await needs('issue_comment', 'issues: write'), '`pull-requests: write`');
  assert.equal(await needs('discussion', 'discussions: write'), undefined);
  assert.equal(await needs('discussion_comment', 'issues: write'), '`discussions: write`');
  assert.equal(await needs('release', 'contents: read'), undefined);
  assert.equal(await needs('schedule', 'issues: write'), '`pull-requests: write` and `discussions: write`');
});
test('the setup check says it when the runs for pull requests fail or none has checked anything', async () => {
  const files = { ...good, 'pr.yml': example('pull-requests') };
  const run = (event, conclusion) => ({ event, conclusion, status: 'completed', created_at: time, html_url: 'https://github.com/acme/app/actions/runs/1' });
  const failed = await look(files, { runs: { 'pr.yml': [run('pull_request_target', 'failure'), run('pull_request_target', 'success')] } });
  assert.match(texts(failed.problem), /last run of `pr\.yml` for a pull request ended with failure: https:/);
  assert.doesNotMatch(texts(failed.ok), /pr\.yml/);
  assert.match(texts((await look(files, { runs: { 'pr.yml': [run('pull_request_target', 'success')] } })).ok), /GitHub starts `pr\.yml` for pull requests/);
  // comments of maintainers start a run too, and it skips the job
  const quiet = await look(good, { runs: { 'rsguard.yml': Array.from({ length: 50 }, () => run('issue_comment', 'skipped')) } });
  assert.match(texts(quiet.unknown), /last 50 runs of `rsguard\.yml` were skipped/);
  assert.doesNotMatch(texts(quiet.unknown), /has not run yet/);
  assert.match(texts((await look(good, { runs: { 'rsguard.yml': [] } })).unknown), /`rsguard\.yml` has not run yet/);
});
test('without a sweep the setup check names only what nothing else reads', async () => {
  const says = async (files) => texts((await look(files)).problem);
  assert.match(await says({ 'rsguard.yml': good['rsguard.yml'] }), /so pull requests from forks, reviews and commit comments are not checked/);
  assert.match(await says({ 'rsguard.yml': good['rsguard.yml'], 'pr.yml': example('pull-requests') }), /so reviews and commit comments are not checked/);
});
test('rsGuard in an action or a workflow of somebody else is not called missing', async () => {
  const on = 'on:\n  issues:\n  issue_comment:\n  schedule:\n    - cron: "1 * * * *"\njobs:\n  a:\n';
  for (const [text, name] of [['    uses: acme/.github/.github/workflows/guard.yml@main\n', 'acme/.github/.github/workflows/guard.yml@main'], ['    steps:\n      - uses: actions/checkout@v5\n      - uses: ./.github/actions/guard\n', './.github/actions/guard']]) {
    const found = await look({ 'guard.yml': on + text });
    assert.equal(texts(found.problem), '');
    assert.ok(texts(found.unknown).includes(`\`${name}\``), name);
  }
  // actions that everybody uses say nothing, and a file of this repository is read by itself
  for (const text of ['    steps:\n      - uses: actions/checkout@v5\n', '    uses: ./.github/workflows/other.yml\n']) assert.match(texts((await look({ 'ci.yml': on + text })).problem), /^No workflow on the default branch runs rsGuard/);
  // nor does it matter when nothing is missing
  assert.doesNotMatch(texts((await look({ ...good, 'ci.yml': `${on}    uses: acme/ci/.github/workflows/a.yml@main\n` })).unknown), /acme/);
});
test('the examples only use inputs and outputs that exist, with the permissions their mode needs', () => {
  const guard = readFileSync(new URL('../.github/workflows/guard.yml', import.meta.url), 'utf8');
  for (const text of [guard, ...readdirSync(new URL('../examples/', import.meta.url)).map((f) => example(f.replace('.yml', '')))]) {
    const { name, jobs } = setup.readYaml(text);
    const w = readWorkflow(text);
    for (const { mode, may } of w.uses) if (mode === 'protect') for (const p of ['issues', 'pull-requests', ...(w.events.has('pull_request_target') ? [] : ['discussions'])]) assert.equal(may[p], true, `${name} ${p}`);
    for (const x of Object.values(jobs).flatMap((j) => [j, ...(j.steps ?? [])]).filter((x) => /^Revengesuzuki\/rsguard/.test(x.uses))) {
      const inputs = x.uses.includes('/guard.yml@') ? setup.readYaml(guard).on.workflow_call.inputs : ACTION.inputs;
      for (const key of Object.keys(x.with)) assert.ok(key in inputs, `${name} ${key}`);
    }
    for (const [, output] of text.matchAll(/steps\.rsguard\.outputs\.([\w-]+)/g)) assert.ok(output in ACTION.outputs, output);
  }
});
test('a pull request is never called clean before its files were read', async () => {
  const pull = { ...post(8, 'Small cleanup'), number: 8, title: 'y', head: { sha: 'c'.repeat(40), ref: 'x' }, base: { ref: 'main' } };
  const bad = [{ filename: '.vscode/tasks.json', status: 'added', patch: '@@\n+ "runOptions": { "runOn": "folderOpen" }' }];
  const go = (files, action = 'opened', extra = {}) => run({
    event: 'pull_request', payload: { action, pull_request: pull, ...extra },
    answer: (url) => (/\/pulls\/8\/files/.test(url) ? files : url.endsWith('/pulls/8') ? pull : url.includes('/users/') ? { created_at: '2020-01-01T00:00:00Z' } : 404),
  });
  for (const action of ['opened', 'synchronize', 'reopened', 'edited']) {
    const r = await go(bad, action);
    assert.match(r.output, /^result=flagged$/m, action);
    assert.match(r.out, /auto-run-task/);
  }
  assert.match((await go([])).output, /^result=not-flagged$/m);
  const blind = await go(403);
  assert.match(blind.output, /^result=unchecked$/m);
  assert.match(blind.summary, /files of pull request #8/);
  // without the API there is still the text that came with the event
  const lure = { ...pull, body: LURE, user: { login: 'newbie', type: 'User' } };
  const alone = await run({ event: 'pull_request', payload: { action: 'opened', pull_request: lure }, answer: () => 404 });
  assert.match(alone.output, /^result=flagged$/m);
});
test('a pull request from a fork gets an answer when files or requests run out', async () => {
  const time = '2026-01-01T00:00:00Z';
  // the account and the fork are deleted, and GitHub sends null for both
  const pull = { node_id: 'PR_8', html_url: 'https://github.com/acme/app/pull/8', number: 8, title: 'Fix typo', body: null, user: null, author_association: 'NONE', created_at: time, updated_at: time, head: { sha: 'c'.repeat(40), ref: 'patch-1', repo: null }, base: { ref: 'main', sha: 'e'.repeat(40) } };
  const bad = { filename: '.vscode/tasks.json', status: 'added', patch: '@@\n+ "runOptions": { "runOn": "folderOpen" }' };
  const go = (count, at, { stop = Infinity, left = 900, mode = 'report' } = {}) => run({
    event: 'pull_request', inputs: { mode }, payload: { action: 'opened', pull_request: pull },
    answer: (url) => {
      const page = Number(/\/files\?.*[?&]page=(\d+)/.exec(url)?.[1]);
      if (url === '/graphql') return refuse;
      if (page >= stop) return { code: 403, headers: { 'x-ratelimit-remaining': '0' } };
      if (page) return Array.from({ length: Math.max(0, Math.min(100, count - (page - 1) * 100)) }, (_, i) => ((page - 1) * 100 + i === at ? bad : { filename: `src/${page}-${i}.js`, status: 'modified', patch: '@@\n-a\n+b' }));
      return url.endsWith('/pulls/8') ? { headers: { 'x-ratelimit-remaining': String(left) }, code: 200, ...pull } : 403;
    },
  });
  const result = async (...args) => /^result=(.*)$/m.exec((await go(...args)).output)[1];
  assert.equal(await result(2950, 2949), 'flagged', 'the last of many files');
  assert.equal(await result(4000, 3500), 'unchecked', 'GitHub lists no more than 3,000');
  assert.equal(await result(900, 150, { stop: 5 }), 'flagged', 'found before the limit');
  assert.equal(await result(900, 700, { stop: 5 }), 'unchecked', 'not reached before the limit');
  const few = await go(1, 0, { left: 250 });
  assert.match(few.output, /^result=unchecked$/m);
  assert.match(few.summary, /few requests remain/);
  // the token of a fork can read, but not label
  const fork = await go(1, 0, { mode: 'protect' });
  assert.equal(fork.code, 1);
  assert.match(fork.output, /^result=flagged$/m);
  assert.match(fork.out, /from a fork .* read-only token/);
});
