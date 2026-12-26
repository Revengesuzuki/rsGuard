// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// The client for the GitHub API on its own: what it asks for, when it tries again, and what it makes of an answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GitHub } from '../src/github.js';

const API = 'https://api.github.com';
const json = (body, status = 200, headers = {}) => new Response(status === 204 ? null : JSON.stringify(body), { status, headers });
/** Runs `work` with a GitHub that gives these answers in turn, each one a Response, an Error or a function. */
async function talk(answers, work, token = 'secret') {
  const real = { fetch: globalThis.fetch, wait: globalThis.setTimeout, limit: AbortSignal.timeout };
  const calls = []; const waits = []; const limits = [];
  globalThis.fetch = async (url, o) => {
    const call = { url: String(url).replace(API, ''), full: String(url), method: o.method, headers: o.headers, body: o.body === undefined ? undefined : JSON.parse(o.body), signal: o.signal };
    calls.push(call);
    const a = answers.length > 1 ? answers.shift() : answers[0];
    const r = typeof a === 'function' ? await a(call) : a;
    if (r instanceof Error) throw r;
    return r instanceof Response ? r.clone() : json(r);
  };
  globalThis.setTimeout = (f, ms, ...a) => { waits.push(ms); return real.wait(f, 0, ...a); };
  AbortSignal.timeout = (ms) => { limits.push(ms); return new AbortController().signal; };
  const gh = new GitHub(token);
  try {
    let result; let error;
    try { result = await work(gh); } catch (e) { error = e; }
    return { gh, calls, waits, limits, result, error, urls: calls.map((c) => c.url), problems: [...gh.problems] };
  } finally { Object.assign(globalThis, { fetch: real.fetch, setTimeout: real.wait }); AbortSignal.timeout = real.limit; }
}
const daysAgo = (n) => new Date(Date.now() - n * 86_400_000).toISOString();

test('what a request looks like', async () => {
  const get = await talk([{ a: 1 }], (gh) => gh.request('GET', '/x/y'));
  assert.deepEqual(get.result, { a: 1 });
  assert.deepEqual([get.calls[0].full, get.calls[0].method, get.calls[0].body, get.limits], [`${API}/x/y`, 'GET', undefined, [20_000]]);
  assert.ok(get.calls[0].signal instanceof AbortSignal);
  assert.deepEqual(get.calls[0].headers, { accept: 'application/vnd.github+json', 'user-agent': 'rsguard', 'x-github-api-version': '2022-11-28', authorization: 'Bearer secret' });
  const anonymous = await talk([{}], (gh) => gh.request('GET', '/x'), '');
  assert.ok(!('authorization' in anonymous.calls[0].headers));
  const post = await talk([{}], (gh) => gh.request('POST', '/x', { b: 2 }));
  assert.deepEqual([post.calls[0].method, post.calls[0].body], ['POST', { b: 2 }]);
  assert.equal((await talk([{}], (gh) => gh.request('GET', 'https://other.example/z'))).calls[0].full, 'https://other.example/z');
  assert.equal((await talk([json(null, 204)], (gh) => gh.request('DELETE', '/x'))).result, null);
});

test('a file is read up to the limit', async () => {
  const read = (max, ...parts) => talk([() => new Response(new ReadableStream({ start(c) { for (const p of parts) c.enqueue(new TextEncoder().encode(p)); c.close(); } }))], (gh) => gh.raw('/f', max));
  const r = await read(6, 'abc', 'def');
  assert.equal(r.result.toString(), 'abcdef');
  assert.deepEqual([r.calls[0].method, r.calls[0].headers.accept], ['GET', 'application/vnd.github.raw+json']);
  assert.equal((await read(5, 'abc', 'def')).result, null);
  assert.equal((await read(2, 'abc')).result, null);
  // a file is no action, so a short outage is no reason to give up
  assert.equal((await talk([json({}, 502), new Response('ok')], (gh) => gh.raw('/f', 9))).result.toString(), 'ok');
});

test('which errors are tried again, and how long it waits', async () => {
  const run = async (answers, method = 'GET', ...more) => { const r = await talk(answers, (gh) => gh.request(method, '/x', undefined, ...more)); return [r.calls.length, r.waits, r.error?.status ?? r.error?.message ?? 'ok']; };
  const e = (status, headers) => () => json({ message: 'no' }, status, headers);
  assert.deepEqual(await run([e(500), {}]), [2, [500], 'ok']);
  assert.deepEqual(await run([e(503), e(502), {}]), [3, [500, 1500], 'ok']);
  assert.deepEqual(await run([e(500)]), [3, [500, 1500], 500]);
  assert.deepEqual(await run([new Error('no network')]), [3, [500, 1500], 'no network']);
  for (const status of [400, 401, 404, 422, 499]) assert.deepEqual(await run([e(status)]), [1, [], status]);
  // what must not happen twice is asked for once
  for (const method of ['POST', 'PATCH', 'DELETE']) assert.deepEqual(await run([e(500)], method), [1, [], 500], method);
  assert.deepEqual(await run([e(500)], 'POST', false), [3, [500, 1500], 500]);
  assert.deepEqual(await run([e(500)], 'GET', true), [1, [], 500]);
  // GitHub says how long
  assert.deepEqual(await run([e(429, { 'retry-after': '7' }), {}]), [2, [7000], 'ok']);
  assert.deepEqual(await run([e(403, { 'retry-after': '0' }), {}]), [2, [0], 'ok']);
  assert.deepEqual(await run([e(403, { 'retry-after': '30' }), {}]), [2, [30_000], 'ok']);
  assert.deepEqual(await run([e(403, { 'retry-after': '31' }), {}]), [1, [], 403]);
  assert.deepEqual(await run([e(503, { 'retry-after': '30' }), {}], 'POST', false), [2, [30_000], 'ok']);
  assert.deepEqual(await run([e(503, { 'retry-after': '31' }), {}], 'POST', false), [1, [], 503]);
  assert.deepEqual(await run([e(503, { 'retry-after': 'Wed' }), {}]), [2, [500], 'ok']);
  const errorOf = async (a, method = 'POST') => { const { error: x } = await talk([a], (gh) => gh.request(method, '/x', {}, true)); return [x.temporary, x.slowDown, x.retryAfter]; };
  assert.deepEqual(await errorOf(e(500)), [true, false, undefined]);
  assert.deepEqual(await errorOf(e(429)), [true, true, undefined]);
  assert.deepEqual(await errorOf(e(404)), [false, false, undefined]);
  assert.deepEqual(await errorOf(e(403)), [false, false, undefined]);
  assert.deepEqual(await errorOf(e(403, { 'retry-after': '3' })), [true, true, 3]);
  assert.deepEqual((await errorOf(new Error('x')))[0], true);
});

test('no more questions once the requests are used up', async () => {
  const used = () => json({}, 403, { 'x-ratelimit-remaining': '0' });
  const twice = (a, method = 'GET') => talk([a, {}], async (gh) => { const first = await gh.request(method, '/a').catch((x) => x); const second = await gh.request('GET', '/b').catch((x) => x); const write = await gh.request('POST', '/c', {}).catch((x) => x); return [first.message ?? 'ok', second.message ?? 'ok', second.status, write.message ?? 'ok', Boolean(gh.limited)]; });
  const stopped = ['GitHub API GET /a returned 403 (too many requests)', 'GitHub API rate limit reached', 429, 'ok', true];
  assert.deepEqual((await twice(used)).result, stopped);
  assert.deepEqual((await twice(used)).urls, ['/a', '/c']);
  assert.deepEqual((await twice(() => json({ message: 'You have exceeded a secondary rate LIMIT' }, 403))).result, stopped);
  for (const wait of ['31', '60']) assert.deepEqual((await twice(() => json({}, 403, { 'retry-after': wait }))).result, stopped);
  assert.deepEqual((await twice(() => json({}, 429))).result, [stopped[0].replace('403', '429'), ...stopped.slice(1)]);
  // a plain refusal, a short pause, or a failed write is no reason to stop reading
  const goesOn = async (a, method) => (await twice(a, method)).result.slice(1);
  assert.deepEqual(await goesOn(() => json({ message: 'Resource not accessible' }, 403, { 'x-ratelimit-remaining': '12' })), ['ok', undefined, 'ok', false]);
  assert.deepEqual(await goesOn(() => json({}, 403, { 'retry-after': '30' })), ['ok', undefined, 'ok', false]);
  assert.deepEqual(await goesOn(used, 'POST'), ['ok', undefined, 'ok', false]);
  assert.deepEqual(await goesOn(() => json({}, 404, { 'x-ratelimit-remaining': '0' })), ['ok', undefined, 'ok', false]);
  // what is left counts for the normal requests only
  const left = async (work) => { const r = await talk([() => json({ data: {} }, 200, { 'x-ratelimit-remaining': '41' })], work); return r.gh.left; };
  assert.equal(await left((gh) => gh.request('GET', '/x')), 41);
  assert.equal(await left((gh) => gh.graphql('q', {})), Infinity);
  assert.equal((await talk([{}], (gh) => gh.request('GET', '/x'))).gh.left, Infinity);
  // the message names the path and nothing that stands behind it
  assert.equal((await talk([json({}, 404)], (gh) => gh.request('GET', '/x?token=1'))).error.message, 'GitHub API GET /x returned 404');
});

test('GraphQL and the errors that it sends with status 200', async () => {
  const ok = await talk([{ data: { a: 1 } }], (gh) => gh.graphql('query', { v: 1 }));
  assert.deepEqual([ok.result, ok.urls, ok.calls[0].method, ok.calls[0].body], [{ a: 1 }, ['/graphql'], 'POST', { query: 'query', variables: { v: 1 } }]);
  const fails = async (errors) => { const { error: x } = await talk([{ data: null, errors }], (gh) => gh.graphql('q', {})); return x ? [x.message, x.gone, x.temporary] : 'ok'; };
  assert.equal(await fails([]), 'ok');
  assert.deepEqual(await fails([{ type: 'NOT_FOUND', message: 'gone' }]), ['GitHub GraphQL failed: NOT_FOUND gone', true, false]);
  assert.deepEqual(await fails([{ type: 'FORBIDDEN', message: 'no' }]), ['GitHub GraphQL failed: FORBIDDEN no', false, false]);
  assert.deepEqual(await fails([{ type: 'RATE_LIMITED', message: 'x' }]), ['GitHub GraphQL failed: RATE_LIMITED x', false, true]);
  assert.deepEqual(await fails([{ type: 'INTERNAL', message: 'x' }]), ['GitHub GraphQL failed: INTERNAL x', false, true]);
  assert.deepEqual(await fails([{ message: 'y'.repeat(300) }]), [`GitHub GraphQL failed: ERROR ${'y'.repeat(200)}`, false, true]);
  assert.deepEqual(await fails([{}]), ['GitHub GraphQL failed: ERROR ', false, true]);
  // a question may be asked again, a change that says so may not
  const tries = async (once) => (await talk([() => json({}, 500)], (gh) => gh.graphql('q', {}, once))).calls.length;
  assert.deepEqual([await tries(), await tries(true)], [3, 1]);
});

test('how old an account is', async () => {
  const age = (answers, login, times = 1) => talk(answers, async (gh) => { let r; for (let i = 0; i < times; i++) r = await gh.accountAgeDays(login); return r; });
  const r = await age([{ created_at: daysAgo(5) }], 'some-body', 2);
  assert.ok(Math.abs(r.result - 5) < 0.01);
  assert.deepEqual(r.urls, ['/users/some-body']);
  for (const login of ['', null, undefined, '-a', 'a/b', 'a b', '../x', 'a_b_c', `a_${'b'.repeat(9)}`, 'a'.repeat(40)]) assert.deepEqual([(await age([{}], login)).result, (await age([{}], login)).calls.length], [null, 0], String(login));
  for (const login of ['a', 'A-1', '9x', 'a'.repeat(39), 'octo_corp', `a_${'b'.repeat(8)}`]) assert.equal((await age([{ created_at: daysAgo(1) }], login)).calls.length, 1, login);
  assert.equal((await age([{ created_at: 'soon' }], 'a')).result, null);
  const gone = await age([json({}, 404)], 'a', 2);
  assert.deepEqual([gone.result, gone.calls.length, gone.problems], [null, 1, []]);
  // the report does not name the account
  const down = await age([json({}, 401)], 'someone', 2);
  assert.deepEqual([down.result, down.calls.length, down.problems], [undefined, 1, ['age of an account (GitHub API GET /users returned 401)']]);
});

test('who may change the repository', async () => {
  const inside = (answers, login = 'who', times = 1) => talk(answers, async (gh) => { let r; for (let i = 0; i < times; i++) r = await gh.isInsider('o/r', login); return r; });
  for (const [answer, want] of [[{ permission: 'admin' }, true], [{ permission: 'write' }, true], [{ permission: 'read' }, false], [{ permission: 'none' }, false], [{ permission: 'read', role_name: 'maintain' }, true], [{ permission: 'read', role_name: 'triage' }, true], [{ permission: 'read', role_name: 'read' }, false], [{}, false]]) assert.equal((await inside([answer])).result, want, JSON.stringify(answer));
  const r = await inside([{ permission: 'write' }], 'who', 2);
  assert.deepEqual(r.urls, ['/repos/o/r/collaborators/who/permission']);
  assert.deepEqual([(await inside([{ permission: 'admin' }], 'a/b')).result, (await inside([{ permission: 'admin' }], null)).result], [false, false]);
  for (const status of [403, 404]) { const x = await inside([json({}, status)], 'who', 2); assert.deepEqual([x.result, x.calls.length, x.problems], [false, 1, []]); }
  const down = await inside([json({}, 401)], 'who', 2);
  assert.deepEqual([down.result, down.calls.length, down.problems], [null, 1, ['rights of an author (GitHub API GET /repos/o/r/collaborators returned 401)']]);
  // "slow down" also comes with 403, and that says nothing about the author
  assert.equal((await inside([json({}, 403, { 'x-ratelimit-remaining': '0' })])).result, null);
  assert.equal((await inside([() => json({}, 403, { 'retry-after': '1' })])).result, null);
});

test('lists are read page by page', async () => {
  const pages = (...sizes) => sizes.map((n, p) => Array.from({ length: n }, (_, i) => `${p}:${i}`));
  const list = (answers, ...a) => talk(answers, (gh) => gh.list(...a));
  const three = await list(pages(100, 100, 7), '/l');
  assert.deepEqual([three.result.items.length, three.result.complete, three.urls], [207, true, ['/l?per_page=100&page=1', '/l?per_page=100&page=2', '/l?per_page=100&page=3']]);
  assert.deepEqual([three.result.items[0], three.result.items[206]], ['0:0', '2:6']);
  assert.equal((await list(pages(99, 1), '/l')).calls.length, 1);
  assert.deepEqual((await list(pages(100, 0), '/l?a=1')).urls, ['/l?a=1&per_page=100&page=1', '/l?a=1&per_page=100&page=2']);
  const cut = await list(pages(100, 100, 100), '/l', 2);
  assert.deepEqual([cut.result.items.length, cut.result.complete, cut.calls.length], [200, false, 2]);
  const later = await list(pages(100, 1), '/l', 5, 4);
  assert.deepEqual([later.urls, later.result.complete], [['/l?per_page=100&page=4', '/l?per_page=100&page=5'], true]);
  const most = await list([Array(100).fill(0)], '/l');
  assert.deepEqual([most.calls.length, most.result.complete], [10, false]);
});

test('hiding a comment, and what state it is in', async () => {
  const hide = (minimizeComment) => talk([{ data: { minimizeComment } }], (gh) => gh.minimize('C1'));
  const done = await hide({ minimizedComment: { isMinimized: true } });
  assert.equal(done.error, undefined);
  assert.deepEqual(done.calls[0].body.variables, { id: 'C1' });
  assert.match(done.calls[0].body.query, /minimizeComment\(input:\{subjectId:\$id,classifier:SPAM\}\)/);
  for (const x of [null, { minimizedComment: null }, { minimizedComment: { isMinimized: false } }]) assert.match((await hide(x)).error.message, /did not confirm/);
  assert.match((await talk([{ data: null }], (gh) => gh.minimize('C1'))).error.message, /did not confirm/);

  const state = async (node) => (await talk([{ data: { node } }], (gh) => gh.state('C1'))).result;
  assert.deepEqual(await state(null), { deleted: true });
  assert.deepEqual((await talk([{ data: null }], (gh) => gh.state('C1'))).result, { deleted: true });
  // a post that was never edited counts as edited long ago
  const never = async (node) => { const { editedAt, ...x } = await state(node); assert.ok(editedAt < Date.parse('2001-01-01')); return x; };
  assert.deepEqual(await never({ isMinimized: true, lastEditedAt: null }), { hidden: true, reactedByV1: false });
  assert.deepEqual(await never({}), { hidden: false, reactedByV1: false });
  const at = '2026-01-02T00:00:00Z'; const r = (content, createdAt = at, viewerHasReacted = true) => ({ content, createdAt, viewerHasReacted });
  const marked = async (reactionGroups, lastEditedAt = '2026-01-01T00:00:00Z') => (await state({ lastEditedAt, reactionGroups })).reactedByV1;
  assert.equal((await state({ lastEditedAt: at })).editedAt, Date.parse(at));
  assert.equal(await marked([r('EYES'), r('CONFUSED')]), true);
  assert.equal(await marked([r('EYES'), r('CONFUSED'), r('HEART', '2025-01-01T00:00:00Z')]), true);
  assert.equal(await marked([r('EYES')]), false);
  assert.equal(await marked([r('EYES'), r('HEART')]), false);
  assert.equal(await marked([r('EYES'), r('CONFUSED', at, false)]), false);
  // edited after the reaction, or at the same second
  assert.equal(await marked([r('EYES'), r('CONFUSED', '2025-12-31T00:00:00Z')]), false);
  assert.equal(await marked([r('EYES'), r('CONFUSED')], at), false);
});

test('issues and threads are read once', async () => {
  const twice = (answers) => talk(answers, async (gh) => [await gh.issue('o/r', 5), await gh.issue('o/r', 5)]);
  const found = await twice([{ node_id: 'I5' }]);
  assert.deepEqual([found.result, found.urls], [[{ node_id: 'I5' }, { node_id: 'I5' }], ['/repos/o/r/issues/5']]);
  for (const status of [404, 410]) { const x = await twice([json({}, status)]); assert.deepEqual([x.result, x.calls.length], [[null, null], 1]); }
  assert.equal((await twice([json({}, 403)])).error.status, 403);

  const node = { id: 'I5', labels: { nodes: [{ name: 'bug' }] }, comments: { nodes: [{ id: 'c1' }] } };
  const answer = (call) => (call.url === '/graphql' ? { data: { node } } : { node_id: 'I5' });
  const item = { number: 5 };
  const t = await talk([answer], async (gh) => [await gh.thread('o/r', item), await gh.thread('o/r', item), await gh.thread('o/r', { threadId: 'I5' })]);
  assert.deepEqual([t.urls, item.threadId], [['/repos/o/r/issues/5', '/graphql'], 'I5']);
  assert.ok(t.result[0] === t.result[1] && t.result[1] === t.result[2]);
  assert.deepEqual(t.result[0], { id: 'I5', labels: ['bug'], comments: [{ id: 'c1' }], events: { labelled: [], deleted: [], renamed: [] } });
  const fresh = await talk([answer], async (gh) => [await gh.thread('o/r', { threadId: 'I5' }), await gh.thread('o/r', { threadId: 'I5' }, true)]);
  assert.equal(fresh.calls.length, 2);
  // without a number, or when the issue is gone, there is no thread
  assert.deepEqual((await talk([answer], (gh) => gh.thread('o/r', {}))).calls, []);
  assert.equal((await talk([answer], (gh) => gh.thread('o/r', {}))).result, null);
  assert.equal((await talk([json({}, 404)], (gh) => gh.thread('o/r', { number: 5 }))).result, null);
  for (const data of [null, { node: null }]) assert.match((await talk([{ data }], (gh) => gh.thread('o/r', { threadId: 'I5' }))).error.message, /Could not read the thread/);
});

test('a long thread is read back to its start, up to a limit', async () => {
  const more = { hasPreviousPage: true, startCursor: 'k' };
  const event = (name, at, extra = {}) => ({ createdAt: at, actor: { login: name }, ...extra });
  const pages = [
    { id: 'T', labels: { nodes: [] }, comments: { nodes: [{ id: 'c3' }], pageInfo: { ...more, startCursor: 'k1' } }, deleted: { nodes: [event('d2', '2026-01-02T00:00:00Z', { deletedCommentAuthor: { login: 'x' } })], pageInfo: { ...more, startCursor: 'e1' } },
      labelled: { nodes: [event('l', '2026-01-03T00:00:00Z', { label: { name: 'spam' } })] }, renamed: { nodes: [{ createdAt: '2026-01-04T00:00:00Z' }] } },
    { comments: { nodes: [{ id: 'c2' }], pageInfo: { ...more, startCursor: 'k2' } } }, { comments: { nodes: [{ id: 'c1' }], pageInfo: { hasPreviousPage: false } } },
    { deleted: { nodes: [event('d1', '2026-01-01T00:00:00Z')], pageInfo: { hasPreviousPage: false } } },
  ];
  const r = await talk(pages.map((node) => ({ data: { node } })), (gh) => gh.readThread('T'));
  assert.deepEqual(r.result.comments.map((c) => c.id), ['c1', 'c2', 'c3']);
  assert.deepEqual(r.calls.map((c) => c.body.variables), [{ id: 'T', before: null }, { id: 'T', before: 'k1' }, { id: 'T', before: 'k2' }, { id: 'T', before: 'e1' }]);
  assert.deepEqual(r.result.events, {
    labelled: [{ at: Date.parse('2026-01-03T00:00:00Z'), by: { login: 'l' }, name: 'spam', author: undefined }],
    deleted: [{ at: Date.parse('2026-01-01T00:00:00Z'), by: { login: 'd1' }, name: undefined, author: undefined }, { at: Date.parse('2026-01-02T00:00:00Z'), by: { login: 'd2' }, name: undefined, author: { login: 'x' } }],
    renamed: [Date.parse('2026-01-04T00:00:00Z')],
  });
  assert.deepEqual(r.problems, []);
  // each kind of thread is asked for what it has
  const [first, second, , events] = r.calls.map((c) => c.body.query);
  for (const kind of ['Discussion', 'Issue', 'PullRequest']) { assert.ok(first.includes(`... on ${kind}{id labels(first:100)`), kind); assert.ok(second.includes(`... on ${kind}{comments(last:100,before:$before)`), kind); }
  assert.equal(first.split('COMMENT_DELETED_EVENT').length, 3);
  assert.ok(!events.includes('Discussion') && events.includes('... on Issue{deleted:') && events.includes('... on PullRequest{deleted:'));

  const endless = (field) => talk([(call) => ({ data: { node: { id: 'T', labels: { nodes: [] }, comments: { nodes: [{ id: 'c' }], pageInfo: field === 'comments' ? more : {} }, deleted: { nodes: [event('d', '2026-01-01T00:00:00Z')], pageInfo: field === 'deleted' ? more : {} } } } })], (gh) => gh.readThread('T'));
  const long = await endless('comments');
  assert.deepEqual([long.calls.length, long.result.comments.length, long.problems], [20, 20, ['comments of a thread (more than 2000)']]);
  const busy = await endless('deleted');
  assert.deepEqual([busy.calls.length, busy.result.events.deleted.length, busy.problems], [10, 10, []]);
});

test('labels are looked up, made when they are missing, and set', async () => {
  const known = (id) => ({ data: { repository: { label: id ? { id } : null } } });
  const label = (answers, times = 1) => talk(answers, async (gh) => { let r; for (let i = 0; i < times; i++) r = await gh.labelId('own/repo', 'rsguard', 'about'); return r; });
  const there = await label([known('L1')], 2);
  assert.deepEqual([there.result, there.calls.length, there.calls[0].body.variables], ['L1', 1, { o: 'own', r: 'repo', name: 'rsguard' }]);
  const made = await label([known(null), { node_id: 'L2' }], 2);
  assert.deepEqual([made.result, made.urls, made.calls[1].method, made.calls[1].body], ['L2', ['/graphql', '/repos/own/repo/labels'], 'POST', { name: 'rsguard', color: 'b60205', description: 'about' }]);
  assert.equal((await label([{ data: { repository: null } }, { node_id: 'L3' }])).result, 'L3');
  assert.deepEqual((await label([known(null), json({}, 422), known('L4')])).result, 'L4');
  assert.equal((await label([known(null), json({}, 422), known(null)])).error.message, 'GitHub does not accept "rsguard" as the name of a label');
  assert.equal((await label([known(null), json({}, 403), known('L5')])).error?.status, 403);
  const set = await talk([known('L1'), { data: {} }], (gh) => gh.addLabel('own/repo', 'T1', 'rsguard', 'about'));
  assert.deepEqual(set.calls[1].body.variables, { id: 'T1', labels: ['L1'] });
  assert.match(set.calls[1].body.query, /addLabelsToLabelable\(input:\{labelableId:\$id,labelIds:\$labels\}\)/);
});

test('warnings are posted, changed and taken back', async () => {
  const did = (answer, work) => talk([typeof answer === 'function' ? answer : { data: answer }], work).then((r) => [r.result, /\{(\w+)\(input:\{(\w+)/.exec(r.calls[0].body.query).slice(1).join(' '), r.calls[0].body.variables, r.calls.length]);
  assert.deepEqual(await did({ addComment: { commentEdge: { node: { id: 'N1' } } } }, (gh) => gh.reply({ kind: 'issue-comment' }, 'T', 'hi')), ['N1', 'addComment subjectId', { id: 'T', body: 'hi' }, 1]);
  for (const kind of ['discussion', 'discussion-comment']) assert.deepEqual(await did({ addDiscussionComment: { comment: { id: 'N2' } } }, (gh) => gh.reply({ kind }, 'T', 'hi')), ['N2', 'addDiscussionComment discussionId', { id: 'T', body: 'hi' }, 1]);
  assert.equal((await did({ addComment: null }, (gh) => gh.reply({ kind: 'issue' }, 'T', 'hi')))[0], undefined);
  // a warning that may have got through is not posted again
  assert.equal((await did(() => json({}, 500), (gh) => gh.reply({ kind: 'issue' }, 'T', 'hi')))[3], 1);
  assert.deepEqual((await did({}, (gh) => gh.updateReply({ kind: 'issue' }, 'N1', 'new'))).slice(1), ['updateIssueComment id', { id: 'N1', body: 'new' }, 1]);
  assert.deepEqual((await did({}, (gh) => gh.updateReply({ kind: 'discussion' }, 'N2', 'new'))).slice(1), ['updateDiscussionComment commentId', { id: 'N2', body: 'new' }, 1]);
  assert.deepEqual((await did({}, (gh) => gh.deleteReply({ kind: 'issue' }, 'N1'))).slice(1), ['deleteIssueComment id', { id: 'N1' }, 1]);
  assert.deepEqual((await did({}, (gh) => gh.deleteReply({ kind: 'discussion-comment' }, 'N2'))).slice(1), ['deleteDiscussionComment id', { id: 'N2' }, 1]);
  assert.equal((await did(() => json({}, 500), (gh) => gh.updateReply({ kind: 'issue' }, 'N1', 'new')))[3], 3);
});

test('the README, and a repository without one', async () => {
  const readme = (answer) => talk([answer], (gh) => gh.readme('o/r'));
  const r = await readme({ content: Buffer.from('# Größe\n').toString('base64') });
  assert.deepEqual([r.result, r.urls], ['# Größe\n', ['/repos/o/r/readme']]);
  assert.equal((await readme({})).result, '');
  const none = await readme(json({}, 404));
  assert.deepEqual([none.result, none.problems], ['', []]);
  const down = await readme(json({}, 403));
  assert.deepEqual([down.error.status, down.problems], [403, ['README (GitHub API GET /repos/o/r/readme returned 403)']]);
});

test('a server of its own, odd names, and one of two reactions', async () => {
  const { GITHUB_GRAPHQL_URL: before } = process.env;
  process.env.GITHUB_GRAPHQL_URL = 'https://git.example/api/graphql';
  const { GitHub: Other } = await import('../src/github.js?other');
  if (before === undefined) delete process.env.GITHUB_GRAPHQL_URL; else process.env.GITHUB_GRAPHQL_URL = before;
  assert.equal((await talk([{ data: 1 }], () => new Other('t').graphql('q', {}))).calls[0].full, 'https://git.example/api/graphql');
  // names of companies end in _short, and a number can stand at every place
  for (const login of ['9', '9a', 'a9', 'a-9', 'ab_c9', 'ab_9']) assert.equal((await talk([{ created_at: daysAgo(3) }], (gh) => gh.accountAgeDays(login))).urls[0], `/users/${login}`, login);
  for (const login of ['-a', 'a_', 'a/b', 'a_b_c', '']) assert.deepEqual((await talk([{}], (gh) => gh.accountAgeDays(login))).urls, [], login);
  // version 1 left both or it was somebody else
  const node = (...names) => ({ data: { node: { lastEditedAt: null, reactionGroups: names.map((content) => ({ content, createdAt: daysAgo(1), viewerHasReacted: true })) } } });
  const seen = async (...names) => (await talk([node(...names)], (gh) => gh.state('N'))).result.reactedByV1;
  assert.deepEqual([await seen('EYES', 'CONFUSED'), await seen('EYES'), await seen('CONFUSED'), await seen()], [true, false, false, false]);
  // reading goes on by GraphQL when the other requests are used up
  const late = await talk([json({}, 502), { data: { ok: 1 } }], (gh) => { gh.limited = true; return gh.graphql('q', {}); });
  assert.deepEqual([late.result, late.calls.length], [{ ok: 1 }, 2]);
});
