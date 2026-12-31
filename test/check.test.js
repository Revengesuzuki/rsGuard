// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// The setup check on its own: how it reads a workflow file, and what it says about every part of a setup.
import test from 'node:test';
import assert from 'node:assert/strict';
import { check, readWorkflow, readYaml, report } from '../src/check.js';

const table = (list, get) => { for (const [input, want] of list) assert.deepEqual(get(input), want, JSON.stringify(input)); };

// 337 workflow files out of Python packages were read with PyYAML as well, and every key that the check looks at was the same
test('the YAML of a workflow file', () => {
  table([
    ['', null], ['a', 'a'], ['a: 1', { a: '1' }], ['a: b: c', { a: 'b: c' }], ['a:b', 'a:b'], ['a:\n', { a: null }], ['a: x\nb: y', { a: 'x', b: 'y' }], ['a:   x  ', { a: 'x' }], ['a:\tx', { a: 'x' }], ['\uFEFFa: 1', { a: '1' }], ['a: 1\r\nb: 2\r\n', { a: '1', b: '2' }],
    ['"a": "b"', { a: 'b' }], ["'a b': 'c'", { 'a b': 'c' }], ['"": ""', { '': '' }], ['a: "b" c', { a: '"b" c' }], ['a: x"b"', { a: 'x"b"' }], ['a: "b\'', { a: '"b\'' }],
    // comments, the line that starts a document, and settings of YAML itself
    ['# x\na: 1 # y\n  # z\nb: a#b', { a: '1', b: 'a#b' }], ['---\na: 1', { a: '1' }], ['%YAML 1.2\n---\na: 1', { a: '1' }], ['a: x---', { a: 'x---' }], ['a: 5%', { a: '5%' }],
    ['a:\n  b: 1\n  c:\n    d: 2\ne: 3', { a: { b: '1', c: { d: '2' } }, e: '3' }], ['a:\n      b: 1\nc: 2', { a: { b: '1' }, c: '2' }],
    ['- a\n- b', ['a', 'b']], ['a:\n- x\n- y\nb: 1', { a: ['x', 'y'], b: '1' }], ['a:\n  - x\n  - y', { a: ['x', 'y'] }], ['- a: 1\n  b: 2\n- c: 3', [{ a: '1', b: '2' }, { c: '3' }]], ['- - a\n  - b\n- c', [['a', 'b'], 'c']], ['-\n  a: 1\n- b', [{ a: '1' }, 'b']], ['-   a: 1\n    b: 2', [{ a: '1', b: '2' }]], ['-', [null]], ['- -a', ['-a']],
    ['a:\n  - b:\n      - c\n    d: 1\n  - e', { a: [{ b: ['c'], d: '1' }, 'e'] }],
    // a text block is skipped, whatever stands in it
    ['a: |\n  b: 1\n  - c\nd: 2', { a: '|', d: '2' }], ['a: >-\n  b: 1\n\n  c: 1\nd: 2', { a: '>-', d: '2' }], ['a: |+2\n   b: 1\nd: 2', { a: '|+2', d: '2' }], ['a: b|\nc: 1', { a: 'b|', c: '1' }], ['a: | b\nc: 1', { a: '| b', c: '1' }], ['x:\n  a: |\n    b: 1\n  d: 2', { x: { a: '|', d: '2' } }],
    ['a: &n\n  b: 1\nc: *n', { a: { b: '1' }, c: '*n' }], ['a: &n x', { a: 'x' }], ['- &n a\n- *n', ['a', '*n']], ['- &n\n  a: 1', [{ a: '1' }]], ['a: b&c', { a: 'b&c' }],
  ], readYaml);
  // brackets
  table([
    ['[]', []], ['{}', {}], ['[a, b]', ['a', 'b']], ['[a,b,]', ['a', 'b']], ['["a, b",\'c]\']', ['a, b', 'c]']], ['["", \'\']', ['', '']], ['{b: 1, c: 2}', { b: '1', c: '2' }], ['{b: , c}', { b: null }], ['{b: }', { b: null }], ['{b: {c: [d, {e: f}]}, g: h}', { b: { c: ['d', { e: 'f' }] }, g: 'h' }], ['[a:b, c]', ['a:b', 'c']], ['[ a , b ]', ['a', 'b']],
    ['[${{ a[0] }}, b]', ['${{ a[0] }}', 'b']], ['[\n  b,\n  c # d\n  ]', ['b', 'c']], ['{\n    b: 1,\n    c: 2\n  }', { b: '1', c: '2' }], ['["[", b]', ['[', 'b']], ['[a', ['a']],
  ].flatMap(([x, want]) => [[`a: ${x}\nz: 1`, { a: want, z: '1' }], [`"a": ${x}\nz: 1`, { a: want, z: '1' }], [`'a':  ${x}\nz: 1`, { a: want, z: '1' }], [`- a: ${x}`, [{ a: want }]], [`- - ${x}`, [[want]]], [`a:\n  ${x}`, { a: want }], ...(x[1] === '\n' ? [] : [[`a: &n ${x}`, { a: want }]])]).filter(([x, want]) => !(/\[a(?:$|\n)/.test(x) && want.z)), readYaml);
  // a bracket inside of a text opens nothing
  table([['a: x [b\nc: 1', { a: 'x [b', c: '1' }], ['a: "[b"\nc: 1', { a: '[b', c: '1' }], ['name: Build {x\nc: 1', { name: 'Build {x', c: '1' }]], readYaml);
  // twenty dashes in one line, and no more
  assert.equal(JSON.stringify(readYaml(`${'- '.repeat(20)}a`)), `${'['.repeat(20)}"a"${']'.repeat(20)}`);
  assert.equal(JSON.stringify(readYaml(`${'- '.repeat(21)}a`)), `${'['.repeat(20)}"- a"${']'.repeat(20)}`);
  for (const x of ['a: [', '}', ']: a', ': a', 'a: }{', '- [', '"', "'a", '?', '[}', '{]: 1}']) readYaml(x);
});

const SHA1 = 'a1'.repeat(20); const SHA2 = 'B'.repeat(40);
const flow = ({ on = 'issues', uses = 'Revengesuzuki/rsGuard@v2', step = '', job = '', top = '', more = '' } = {}) => `on: ${on}\n${top}jobs:\n  guard:\n    runs-on: ubuntu-latest\n${job}    steps:\n      - uses: actions/checkout@v4\n      - uses: ${uses}\n${step}${more}`;

test('what a workflow file says about rsGuard', () => {
  const one = (o) => { const w = readWorkflow(flow(o)); return w && w.uses[0]; };
  assert.deepEqual(one(), { shared: false, version: 'v2', named: undefined, mode: 'report', may: { issues: null, 'pull-requests': null, discussions: null }, state: false });
  for (const uses of ['revengesuzuki/rsguard@v2', 'REVENGESUZUKI/RSGUARD@main', '"Revengesuzuki/rsGuard@v2"']) assert.ok(one({ uses }), uses);
  for (const uses of ['Revengesuzuki/rsGuard', 'xRevengesuzuki/rsGuard@v2', 'Revengesuzuki/rsGuard-x@v2', 'Revengesuzuki/rsGuard/sub@v2', 'Revengesuzuki/rsGuard@', './']) assert.equal(one({ uses }), null, uses);
  assert.deepEqual([one({ uses: 'Revengesuzuki/rsGuard/.github/workflows/re-use_d.yml@v2' }).shared, one().shared], [true, false]);
  // a commit with the version in a comment
  const named = (uses) => one({ uses }).named;
  assert.equal(named(`Revengesuzuki/rsGuard@${SHA1} # v2.6.2`), 'v2.6.2');
  assert.equal(named(`"Revengesuzuki/rsGuard@${SHA2}"   #  2.6.2-beta.1`), '2.6.2-beta.1');
  assert.equal(named(`Revengesuzuki/rsGuard@${SHA1} # latest`), undefined);
  assert.equal(named('Revengesuzuki/rsGuard@v2 # v2.6.2'), undefined);
  assert.equal(named(`Revengesuzuki/rsGuard@${SHA1}0 # v2`), undefined);
  assert.equal(named(`Revengesuzuki/rsGuard@g${SHA1.slice(1)} # v2`), undefined);

  const set = (x) => one({ step: `        with:\n${x}` });
  table([['Protect', 'protect'], ['"protect"', 'protect'], ['${{ vars.MODE }}', null], ['*mode', null], ['a*', 'a*']], (x) => set(`          mode: ${x}\n`).mode);
  assert.equal(one({ step: '        with: *all\n' }).mode, 'report');
  assert.deepEqual([set('          state-file: x.json\n').state, set('          state-file:\n').state], [true, false]);
  // permissions of the job come before those of the file
  const may = (o) => Object.values(one(o).may);
  assert.deepEqual(may({ top: 'permissions: write-all\n' }), [true, true, true]);
  assert.deepEqual(may({ top: 'permissions: read-all\n' }), [false, false, false]);
  assert.deepEqual(may({ top: 'permissions: write-all\n', job: '    permissions:\n      issues: write\n      discussions: read\n' }), [true, false, false]);
  assert.deepEqual(may({ top: 'permissions: {}\n' }), [false, false, false]);
  assert.deepEqual(may({ top: 'permissions: ${{ x }}\n' }), [null, null, null]);
  assert.deepEqual(may({ top: 'permissions: write-all\n', job: '    permissions:\n' }), [null, null, null]);

  // events, and the ones that come with a new post
  const events = (on) => { const w = readWorkflow(flow({ on })); return [[...w.events].join(), w.live.join()]; };
  table([['issues', ['issues', 'issues']], ['[issue_comment, push, label]', ['issue_comment,push', 'issue_comment']], ['\n  issues:\n  release:', ['issues,release', 'issues']], ['\n  issues:\n    types: [opened, edited]\n  issue_comment:\n    types: edited', ['issues,issue_comment', 'issues']], ['\n  issue_comment:\n    types: created', ['issue_comment', 'issue_comment']],
    ['\n  - discussion\n  - discussion_comment\n  - pull_request_target\n  - schedule\n  - workflow_dispatch\n  - workflow_call', ['discussion,discussion_comment,pull_request_target,schedule,workflow_dispatch,workflow_call', '']], ['pull_request', ['pull_request', '']], ['status', ['', '']]], events);
  const stored = (more) => readWorkflow(flow({ more })).stored;
  table([['      - uses: actions/cache@v4\n', true], ['      - uses: actions/cache/save@v4\n', true], ['      - uses: "actions/cache@v4"\n', true], ['      - uses: actions/cache/restore@v4\n', false], ['      # - uses: actions/cache@v4\n', false], ['      - uses: myactions/cache@v4\n', false], ['', false]], stored);
  // no workflow at all, and jobs that are none
  for (const x of ['', 'a', 'jobs: x', 'on: push\njobs:\n  a: 1\n  b:\n    steps: x\n  c:\n    steps:\n      - x\n      - uses: [a]', 'jobs:\n']) assert.equal(readWorkflow(x), null, x);
  assert.equal(readWorkflow('jobs:\n  a:\n    uses: Revengesuzuki/rsGuard/.github/workflows/a.yml@v1\n').uses.length, 1);
  assert.equal(readWorkflow(`${flow()}  other:\n    steps:\n      - uses: Revengesuzuki/rsGuard@v3\n`).uses.length, 2);
});

const NOW = Date.parse('2026-12-26T12:00:00Z');
const H = 3_600_000;
const ran = (event, conclusion = 'success', hours = 1, more = {}) => ({ event, conclusion, status: 'completed', created_at: new Date(NOW - hours * H).toISOString(), html_url: `https://run.example/${event}`, ...more });
const oops = (status, message = `answer ${status}`) => Object.assign(new Error(message), { status });
const GOOD = { on: '[issues, issue_comment, schedule]', top: 'permissions: write-all\n', step: '        with:\n          mode: protect\n' };

/** Runs the check on a repository. `files` are workflow files, `runs` the runs of each, `answer` replaces an answer. */
async function setup(files = { 'a.yml': flow(GOOD) }, { runs = [ran('issues'), ran('schedule')], info = {}, answer = {}, workflows, labels = {} } = {}) {
  const asked = [];
  const gh = {
    async request(method, url) {
      assert.equal(method, 'GET');
      const path = url.replace('/repos/o/r', ''); asked.push(path);
      const own = Object.entries(answer).find(([k]) => path === k || path.startsWith(`${k}?`))?.[1];
      if (own instanceof Error) throw own;
      if (own !== undefined) return typeof own === 'function' ? own(path) : own;
      if (path === '') return info;
      if (path === '/contents/.github/workflows') return Object.keys(files).map((name) => ({ name, path: `.github/workflows/${name}` }));
      if (path.startsWith('/actions/workflows?')) return { workflows: workflows ?? Object.keys(files).map((name) => ({ id: name, path: `.github/workflows/${name}`, state: 'active' })) };
      if (path.startsWith('/actions/workflows/')) return { workflow_runs: Array.isArray(runs) ? runs : runs[path.split('/')[3]] ?? [] };
      if (path.startsWith('/labels/')) return labels;
      throw new Error(`nobody asks for ${path}`);
    },
    async raw(url, max) { asked.push(url.replace('/repos/o/r', ''), max); const f = files[decodeURIComponent(url.split('/').pop())]; if (f instanceof Error) throw f; return f && new TextEncoder().encode(f); },
  };
  const found = await check(gh, 'o/r', { label: 'bad stuff', reviewLabel: 'look' }, NOW);
  return { asked, text: found.map((x) => `${x.state}: ${x.text}`) };
}
const LAST = 'unknown: Whether rules of your organization or Settings > Actions limit these workflows. A workflow cannot read that.';
const FINE = ['ok: `a.yml` covers new issues and comments.', 'ok: `a.yml` last ran 60 minutes ago.', LAST];
/** Everything that is said next to a good setup, or in place of one of its lines. */
const extra = async (...a) => (await setup(...a)).text.filter((x) => !FINE.includes(x));

test('a good setup, and what the check reads for it', async () => {
  const { asked, text } = await setup();
  assert.deepEqual(text, FINE);
  assert.deepEqual(asked, ['', '/contents/.github/workflows', '/contents/.github/workflows/a.yml', 1_000_000, '/actions/workflows?per_page=100&page=1', '/actions/workflows/a.yml/runs?per_page=50', '/labels/bad%20stuff', '/labels/look']);
  assert.ok((await setup({ 'a b.yaml': flow(GOOD), 'x.YML': '', 'x.txt': 'no', yml: 'no', 'a.yml.bak': 'no' })).asked.includes('/contents/.github/workflows/a%20b.yaml'));
  assert.ok(!(await setup({ 'a.yml': flow(GOOD), 'x.txt': 'no', yml: 'no', 'a.yml.bak': 'no' })).asked.some((x) => /txt|bak|\/yml/.test(x)));
});

test('a repository or a file that cannot be read', async () => {
  const first = async (answer) => (await setup(undefined, { answer })).text;
  assert.deepEqual(await first({ '': oops(404) }), ['unknown: GitHub says that there is no o/r. It says so too when the token may not read a private repository. This check needs `contents: read`.']);
  assert.deepEqual(await first({ '': oops(500) }), FINE);
  assert.deepEqual(await first({ '/contents/.github/workflows': oops(403) }), ['unknown: The workflow files could not be read (answer 403). This check needs `contents: read`.']);
  assert.deepEqual(await first({ '/contents/.github/workflows': oops(404) }), ['problem: No workflow on the default branch runs rsGuard by itself.']);
  const REST = 'It could be in a file that this check cannot follow.';
  assert.deepEqual((await setup({ 'b.yml': oops(500) })).text, ['unknown: `b.yml` could not be read (answer 500).', `unknown: No workflow on the default branch runs rsGuard by itself. ${REST}`]);
  // the unread file may do what the others leave out
  assert.deepEqual(await extra({ 'a.yml': flow({ ...GOOD, on: '[issues, schedule]' }), 'b.yml': oops(500) }), ['unknown: `b.yml` could not be read (answer 500).', `unknown: No workflow starts for new posts with \`issue_comment\`, so they wait for the sweep. ${REST}`]);
  assert.deepEqual(await extra({ 'a.yml': flow(GOOD), 'b.yml': undefined }), []);
});

test('rsGuard that runs only by hand, or in a place out of sight', async () => {
  const NONE = 'No workflow on the default branch runs rsGuard by itself.';
  const only = async (files) => (await setup(files)).text;
  for (const on of ['workflow_dispatch', 'status']) assert.deepEqual(await only({ 'a.yml': flow({ on }) }), [`problem: ${NONE}`], on);
  assert.deepEqual(await only({ 'a.yml': flow({ ...GOOD, step: '        with:\n          mode: check\n' }) }), [`problem: ${NONE}`]);
  assert.deepEqual(await only({ 'a.yml': flow({ on: 'workflow_call' }) }), ['unknown: `a.yml` runs when another workflow calls it. This check does not look at when that happens.', `unknown: ${NONE} It could be in a file that this check cannot follow.`]);
  assert.deepEqual(await only({ 'a.yml': flow({ on: 'workflow_call', step: '        with:\n          mode: check\n' }) }), [`problem: ${NONE}`]);
  const call = (n, on = 'issues') => `on: ${on}\njobs:\n  a:\n    uses: other/repo/.github/workflows/${n}.yml@v1\n`;
  const inside = (on = 'issues') => `on: ${on}\njobs:\n  a:\n    steps:\n      - uses: ./.github/actions/x\n      - uses: actions/checkout@v4\n  b:\n    uses: ./.github/workflows/own.yml\n`;
  const where = (...u) => [`unknown: ${NONE} It could be in ${u.map((x) => `\`${x}\``).join(' or ')}, where this check does not look.`];
  assert.deepEqual(await only({ 'a.yml': call(1), 'b.yml': inside(), 'c.yml': call(1) }), where('other/repo/.github/workflows/1.yml@v1', './.github/actions/x'));
  assert.deepEqual(await only(Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`${n}.yml`, call(n)]))), where(...[1, 2, 3, 4, 5].map((n) => `other/repo/.github/workflows/${n}.yml@v1`)));
  for (const on of ['push', 'workflow_dispatch', 'workflow_call', 'pull_request']) assert.deepEqual(await only({ 'a.yml': call(1, on), 'b.yml': inside(on) }), [`problem: ${NONE}`], on);
  for (const on of ['issues', 'issue_comment', 'discussion', 'discussion_comment', 'release', 'pull_request_target', 'schedule']) assert.deepEqual(await only({ 'a.yml': call(1, on) }), where('other/repo/.github/workflows/1.yml@v1'), on);
});

test('posts that no workflow starts for', async () => {
  const of = (on) => extra({ 'a.yml': flow({ ...GOOD, on }) }, { runs: [ran('issues'), ran('schedule'), ran('pull_request_target')] });
  assert.deepEqual(await of('schedule'), ['problem: No workflow starts for new posts with `issues` and `issue_comment`, so they wait for the sweep.']);
  assert.deepEqual(await of('[issues, issue_comment]'), ['problem: No workflow has a `schedule`, so pull requests from forks, releases, reviews and commit comments are not checked.']);
  assert.deepEqual(await of('[issues, issue_comment, release]'), ['problem: No workflow has a `schedule`, so pull requests from forks, reviews and commit comments are not checked.']);
  assert.deepEqual(await of('[issues, issue_comment, release, pull_request_target]'), ['problem: No workflow has a `schedule`, so reviews and commit comments are not checked.', 'ok: GitHub starts `a.yml` for pull requests.']);
  const two = await setup({ 'a.yml': flow({ ...GOOD, on: '[issues]' }), 'b.yml': flow({ ...GOOD, on: 'issue_comment' }), 'c.yml': flow({ ...GOOD, on: 'schedule' }) });
  assert.ok(two.text.includes('ok: `a.yml` and `b.yml` covers new issues and comments.'));
});

test('permissions, mode and state file', async () => {
  const P = (list) => `permissions:\n${list.map((x) => `  ${x}\n`).join('')}`;
  const of = (on, list, { info, step = GOOD.step } = {}) => extra({ 'a.yml': flow({ on, top: typeof list === 'string' ? list : P(list), step }) }, { info, runs: ['issues', 'schedule', 'pull_request_target'].map((x) => ran(x)) }).then((x) => x.filter((y) => !/No workflow|GitHub starts/.test(y)));
  const lacks = (...p) => [`problem: \`a.yml\` is in protect mode, but lacks ${p.map((x) => `\`${x}: write\``).join(' and ')}.`];
  const none = ['contents: read']; const talks = { info: { has_discussions: true } };
  assert.deepEqual(await of('issues', none), lacks('issues'));
  assert.deepEqual(await of('issue_comment', none), lacks('issues', 'pull-requests'));
  assert.deepEqual(await of('pull_request_target', none), lacks('issues', 'pull-requests'));
  for (const on of ['schedule', '[push, issues]', '[workflow_dispatch, issues]']) { assert.deepEqual(await of(on, none), lacks('issues', 'pull-requests'), on); assert.deepEqual(await of(on, none, talks), lacks('issues', 'pull-requests', 'discussions'), on); }
  for (const on of ['discussion', 'discussion_comment']) { assert.deepEqual(await of(on, none, talks), lacks('discussions'), on); assert.deepEqual(await of(on, none), [], on); }
  assert.deepEqual(await of('release', none, talks), []);
  assert.deepEqual(await of('schedule', ['issues: write', 'pull-requests: read']), lacks('pull-requests'));
  assert.deepEqual(await of('schedule', ['issues: write', 'pull-requests: write']), []);
  assert.deepEqual(await of('issues', ''), ['unknown: Whether `a.yml` may change anything. Its `permissions` do not say, so add `issues: write` to the job.']);
  assert.deepEqual(await of('issue_comment', ''), ['unknown: Whether `a.yml` may change anything. Its `permissions` do not say, so add `issues: write` and `pull-requests: write` to the job.']);
  // a new post makes a run with a state file look at pull requests too
  const kept = '        with:\n          mode: protect\n          state-file: x\n';
  assert.deepEqual(await of('issues', ['issues: write'], { step: kept }), lacks('pull-requests'));
  assert.deepEqual(await of('issues', ['issues: write']), []);
  assert.deepEqual(await of('release', none, { step: kept }), []);
  // report mode needs nothing
  assert.deepEqual(await of('schedule', none, { step: '' }), ['note: `a.yml` only reports. It hides and labels nothing.']);
  assert.deepEqual(await of('schedule', none, { step: '        with:\n          mode: ${{ vars.M }}\n' }), ['unknown: The mode of `a.yml`. It is not written in the file itself.']);
  const LOST = '`a.yml` has a `state-file` that no step stores, so every sweep starts from nothing.';
  assert.deepEqual(await extra({ 'a.yml': flow({ ...GOOD, step: kept }) }), [`problem: ${LOST}`]);
  assert.deepEqual(await extra({ 'a.yml': flow({ ...GOOD, step: kept, more: '      - uses: actions/cache@v4\n' }) }), []);
  assert.deepEqual((await extra({ 'a.yml': flow({ ...GOOD, on: '[issues, issue_comment]', step: kept }) })).length, 1);
  // one job may and the other one may not
  const two = `on: issues\njobs:\n  a:\n    permissions: write-all\n    steps:\n      - uses: Revengesuzuki/rsGuard@v2\n        with: {mode: protect}\n  b:\n    permissions: read-all\n    steps:\n      - uses: Revengesuzuki/rsGuard@v2\n        with: {mode: protect}\n`;
  assert.ok((await extra({ 'a.yml': two })).includes(lacks('issues')[0]));
});

test('files that use different versions', async () => {
  const of = (...uses) => extra(Object.fromEntries(uses.map((u, i) => [i ? `b${i}.yml` : 'a.yml', flow({ ...GOOD, uses: `Revengesuzuki/rsGuard@${u}` })]))).then((x) => x.filter((y) => /version/.test(y)));
  const no = (state, ...v) => [`${state}: ${state === 'unknown' ? 'Whether the files use the same version' : 'The files use different versions'}: ${v.map((x) => `\`${x}\``).join(', ')}.`];
  assert.deepEqual(await of('v2', 'v2'), []);
  assert.deepEqual(await of('v2', 'v3'), no('problem', 'v2', 'v3'));
  assert.deepEqual(await of('v2', 'v3', SHA1), no('problem', 'v2', 'v3', SHA1));
  assert.deepEqual(await of('v2', SHA1), no('unknown', 'v2', SHA1));
  assert.deepEqual(await of(SHA2, SHA1), no('problem', SHA2, SHA1));
  assert.deepEqual(await of('v2.6.2', `${SHA1} # v2.6.2`), []);
  assert.deepEqual(await of('v2.6.1', `${SHA1} # v2.6.2`), no('problem', 'v2.6.1', 'v2.6.2'));
  assert.deepEqual(await of(SHA1, `${SHA1} # v2.6.2`), []);
  assert.deepEqual(await of('v2.6.2', SHA1, `${SHA1} # v2.6.2`), []);
});

test('whether the workflows run, and how that went', async () => {
  const of = (runs, on = GOOD.on, more = {}) => extra({ 'a.yml': flow({ ...GOOD, on }) }, { runs, ...more });
  assert.deepEqual(await of([]), ['unknown: `a.yml` has not run yet.', 'unknown: Whether the schedule of `a.yml` works. Among its last 0 runs GitHub started none by schedule, and the first one can take many hours.']);
  const byHand = [ran('issues', 'skipped'), ran('issues', 'cancelled'), ran('schedule', null, 1, { status: 'in_progress' })];
  assert.deepEqual((await of(byHand))[0], 'unknown: Whether `a.yml` works. The last 3 runs of `a.yml` were skipped or did not finish, as for posts of maintainers.');
  assert.deepEqual((await of(byHand.slice(1)))[0], 'unknown: `a.yml` has not run yet.');
  assert.deepEqual(await of([ran('issues', 'failure'), ran('schedule')]), ['problem: The last run of `a.yml` ended with failure: https://run.example/issues']);
  // the sweep: how long ago, and whether GitHub starts it
  assert.deepEqual(await of([ran('issues'), ran('schedule', 'success', 48)]), []);
  assert.deepEqual(await of([ran('issues'), ran('schedule', 'success', 49)]), ['problem: The last sweep was 2 days ago.']);
  assert.deepEqual(await of([ran('issues'), ran('schedule', 'failure', 1), ran('schedule', 'success', 96)]), ['problem: The last sweep was 4 days ago.']);
  for (const event of ['push', 'workflow_dispatch']) assert.deepEqual(await of([ran('issues'), ran(event), ran('schedule', 'success', 96)]), [], event);
  assert.deepEqual(await of([ran('issues'), ran('push')]), ['unknown: Whether the schedule of `a.yml` works. Among its last 2 runs GitHub started none by schedule, and the first one can take many hours.']);
  assert.deepEqual((await of([ran('issues')], '[issues, issue_comment]')).length, 1);
  const age = async (hours) => /last ran (.*) ago/.exec((await setup(undefined, { runs: [ran('issues', 'success', hours), ran('schedule')] })).text[1])[1];
  assert.deepEqual([await age(0.5), await age(1.99), await age(2), await age(47.9), await age(48), await age(240)], ['30 minutes', '119 minutes', '2 hours', '48 hours', '2 days', '10 days']);

  // pull requests have an answer of their own
  const PR = '[issues, issue_comment, schedule, pull_request_target]'; const rest = [ran('issues'), ran('schedule')];
  assert.deepEqual(await of([ran('pull_request_target'), ...rest], PR), ['ok: GitHub starts `a.yml` for pull requests.']);
  assert.deepEqual(await of(rest, PR), ['unknown: Whether GitHub lets `a.yml` start for pull requests. It has not tried yet.']);
  assert.deepEqual(await of([ran('pull_request_target', 'startup_failure'), ...rest], PR), ['problem: GitHub blocks `a.yml` for pull requests. Allow this file under Settings > Actions > Policies, or delete it.']);
  assert.deepEqual(await of([ran('pull_request_target', 'failure'), ...rest], PR), ['problem: The last run of `a.yml` for a pull request ended with failure: https://run.example/pull_request_target']);
  const alone = async (on) => (await of([ran('pull_request_target')], on)).filter((x) => /has not run/.test(x)).length;
  assert.deepEqual([await alone('pull_request_target'), await alone('[pull_request_target, release]')], [0, 1]);

  // the list of workflows
  const listed = (w, more) => extra(undefined, { workflows: w, ...more });
  const me = { id: 7, path: '.github/workflows/a.yml', state: 'active' };
  assert.deepEqual(await listed([]), ['unknown: `a.yml` is not in the list of workflows yet.']);
  assert.deepEqual(await extra(undefined, { answer: { '/actions/workflows': oops(403) } }), ['unknown: Whether `a.yml` is switched on. A private repository needs `actions: read` for that.']);
  assert.deepEqual(await listed([{ ...me, state: 'disabled_inactivity' }]), ['problem: `a.yml` is switched off (disabled_inactivity). Open the Actions tab and enable it.']);
  assert.deepEqual(await listed([me], { answer: { '/actions/workflows/7/runs': oops(500) } }), ['unknown: The last runs of `a.yml` could not be read (answer 500).']);
  const long = (page, size = 100) => (path) => ({ workflows: Number(/page=(\d+)$/.exec(path)[1]) === page ? [me] : Array(size).fill({ path: 'x' }) });
  assert.deepEqual(await extra(undefined, { answer: { '/actions/workflows': long(10) } }), []);
  assert.equal((await extra(undefined, { answer: { '/actions/workflows': long(11) } })).length, 1);
  assert.equal((await extra(undefined, { answer: { '/actions/workflows': long(2, 99) } })).length, 1);
});

test('the labels, and how the report looks', async () => {
  const LABELS = (e) => extra(undefined, { answer: { '/labels/bad%20stuff': e } });
  assert.deepEqual(await LABELS(oops(404)), ['note: The label `bad stuff` does not exist yet. rsGuard creates it when it needs it.']);
  assert.deepEqual(await LABELS(oops(500)), ['unknown: Whether the label `bad stuff` exists (answer 500).']);
  assert.equal(report([{ state: 'ok', text: 'a' }, { state: 'problem', text: 'b' }, { state: 'unknown', text: 'c' }, { state: 'ok', text: 'd' }]), ['## rsGuard setup check', '', '1 problem(s), 1 thing(s) that this check cannot see.', '', '**Problem**', '', '- b', '', '**Cannot tell**', '', '- c', '', '**Works**', '', '- a', '- d'].join('\n'));
  assert.equal(report([{ state: 'note', text: 'n' }]).split('\n').slice(3).join('|'), '|**Good to know**||- n');
});
