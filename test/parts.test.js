// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// The parts of the Action that decide, remember and write, each on its own. test/action.test.js runs them together.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { decide, HIDEABLE } from '../src/decide.js';
import { State, fingerprint, history, isUs, oldFingerprints, postKey, readMarker, recall, sameLabel, writeMarker } from '../src/memory.js';
import { confirm, noteComment, remember, warningComment } from '../src/comments.js';
import { alert, line, linesOf, merge, render, update, REACHES_SECRETS } from '../src/alert.js';

const P = (c) => c.repeat(16); const K = (c) => c.repeat(12);
const entry = (post, print, steps = '') => ({ post, print, steps: new Set(steps) });
const plain = (m) => m && { kind: m.kind, entries: m.entries.map((e) => `${e.post}:${e.print}:${[...e.steps].join('')}`) };
const quick = async (work) => { // the pauses are real, only shorter
  const real = globalThis.setTimeout; const waits = [];
  globalThis.setTimeout = (f, ms, ...a) => { waits.push(ms); return real(f, 0, ...a); };
  try { return [await work(), waits]; } finally { globalThis.setTimeout = real; }
};

test('what happens to a post', () => {
  const of = (kind, verdict, more = {}, o = {}) => { const { files, score = 0, hold = null } = more; const d = decide({ item: { kind, files }, verdict, score, hold }, { hideAt: 70, ...o }); return [d.hide && 'hide', d.warn && 'warn', d.note && 'note', d.label].filter(Boolean).join(' '); };
  assert.deepEqual([...HIDEABLE], ['issue-comment', 'review-comment', 'review', 'discussion-comment']);
  for (const kind of HIDEABLE) assert.equal(of(kind, 'malicious'), 'hide warn label', kind);
  for (const kind of ['issue', 'pull-request', 'discussion']) assert.equal(of(kind, 'malicious'), 'warn label', kind);
  for (const kind of ['release', 'commit-comment']) for (const v of ['malicious', 'suspicious']) assert.equal(of(kind, v, { score: 99, hold: 'question' }), '', kind);
  for (const v of ['clean', 'low', undefined]) assert.equal(of('issue', v, { score: 99, hold: 'question' }), '');
  assert.equal(of('issue-comment', 'suspicious'), 'reviewLabel');
  // a post that stays only because of its own words still gets the warning
  for (const hold of ['question', 'warning', 'quote', 'own-thread', 'unchecked']) { assert.equal(of('issue-comment', 'suspicious', { score: 70, hold }), 'warn reviewLabel', hold); assert.equal(of('issue-comment', 'suspicious', { score: 69, hold }), 'reviewLabel', hold); }
  for (const hold of [null, 'maintainer', 'listed']) assert.equal(of('issue-comment', 'suspicious', { score: 99, hold }), 'reviewLabel');
  // files get the quiet note instead
  assert.equal(of('pull-request-files', 'suspicious', { files: [], score: 99, hold: 'question' }), 'note reviewLabel');
  assert.equal(of('pull-request-files', 'malicious', { files: [] }), 'warn label');
  // a sweep leaves posts alone that the workflow for new posts has seen
  for (const kind of ['issue', 'issue-comment', 'discussion', 'discussion-comment']) { assert.equal(of(kind, 'suspicious', {}, { sweep: true }), '', kind); assert.match(of(kind, 'malicious', {}, { sweep: true }), /warn label/); assert.equal(of(kind, 'suspicious', { score: 70, hold: 'quote' }, { sweep: true }), 'warn reviewLabel'); }
  for (const kind of ['pull-request', 'review', 'review-comment']) assert.equal(of(kind, 'suspicious', {}, { sweep: true }), 'reviewLabel', kind);
});

test('a fingerprint changes with the text or with a flagged file', () => {
  const item = { nodeId: 'N1', body: 'a' };
  const f = (i, files) => fingerprint({ item: i, files });
  assert.match(f(item), /^[0-9a-f]{16}$/);
  assert.equal(f(item), f({ ...item, title: 'x' }));
  assert.notEqual(f(item), f({ ...item, body: 'b' }));
  assert.notEqual(f(item), f({ ...item, nodeId: 'N2' }));
  const files = [{ filename: 'a', sha: '1', patch: 'p' }, { filename: 'b', sha: '2' }];
  const pr = { ...item, files };
  const swap = (i, x) => ({ ...pr, files: files.map((y, n) => (n === i ? { ...y, ...x } : y)) });
  assert.equal(f(pr, ['a']), f({ ...pr, body: 'other' }, ['a']));
  assert.equal(f(pr, ['a']), f(swap(1, { sha: '3' }), ['a']));
  assert.equal(f(pr, ['a']), f(swap(0, { patch: 'q' }), ['a']));
  assert.notEqual(f(pr, ['a']), f(swap(0, { sha: '3' }), ['a']));
  assert.notEqual(f(pr, ['a']), f(pr, ['b']));
  assert.notEqual(f(pr, ['a']), f(swap(0, { filename: 'z' }), ['z']));
  assert.notEqual(f(swap(0, { sha: undefined }), ['a']), f(swap(0, { sha: undefined, patch: 'q' }), ['a']));
  assert.match(postKey(item), /^[0-9a-f]{12}$/);
  assert.equal(postKey(item), postKey({ ...item, body: 'b' }));
  assert.notEqual(postKey(item), postKey(pr));
  assert.notEqual(postKey(item), postKey({ ...item, nodeId: 'N2' }));
});

test('what version 1 wrote is still known', () => {
  const item = { nodeId: 'N1', body: 'a' };
  assert.deepEqual(oldFingerprints({ item }), [fingerprint({ item })]);
  const files = [{ filename: 'a', patch: 'p', sha: '1' }, { filename: 'b', patch: 'own', read: true, sha: '2' }, { filename: 'c', sha: '3' }];
  const old = oldFingerprints({ item: { ...item, files }, files: ['a'], noted: ['c'] });
  assert.equal(old.length, 6);
  assert.equal(new Set(old).size, 5); // the flagged file alone has a patch, so both versions agree on it
  assert.equal(old[1], old[4]);
  // a patch that we put together ourselves makes no difference
  assert.deepEqual(oldFingerprints({ item: { ...item, files: files.map((x) => (x.read ? { ...x, patch: 'z' } : x)) }, files: ['a'], noted: ['c'] }), old);
  assert.equal(oldFingerprints({ item: { ...item, files }, files: ['a'] })[2], old[1]);
  assert.notEqual(oldFingerprints({ item: { ...item, files: [{ ...files[0], filename: 'z' }] }, files: ['z'] })[1], old[1]);
});

test('the marker of our comments', () => {
  const list = [entry(K('a'), P('1'), 'lh'), entry('old', P('2'))];
  const text = writeMarker('warning', list);
  assert.equal(text, `<!-- rsguard2 warning ${K('a')}:${P('1')}:hl old:${P('2')}: -->`);
  assert.deepEqual(plain(readMarker(`${text}\nmore`)), { kind: 'warning', entries: [`${K('a')}:${P('1')}:hl`, `old:${P('2')}:`] });
  assert.deepEqual(plain(readMarker('<!-- rsguard2 note -->')), { kind: 'note', entries: [] });
  for (const x of [null, undefined, '', 'text', ` ${text}`, `> ${text}`, '<!-- rsguard2 other -->', `<!-- rsguard2 warning ${K('a')}:${P('1')}:x -->`, `<!-- rsguard2 warning ${K('g')}:${P('1')}:h -->`, '<!-- rsguard3 -->']) assert.equal(readMarker(x), null, String(x));
  assert.deepEqual(plain(readMarker('<!-- rsguard2 note 0123456789ab:0123456789abcdef:hlr -->')).entries, ['0123456789ab:0123456789abcdef:hlr']); assert.deepEqual(plain(readMarker('<!-- rsguard 0123456789abcdef -->')).entries, ['old:0123456789abcdef:']);
  for (const x of [`${K('a')}0:${P('1')}:h`, `${K('a')}:${P('1')}0:h`, `${K('a')}:${P('1')}:hlrh`]) assert.equal(readMarker(`<!-- rsguard2 note ${x} -->`), null, x);
  const many = Array.from({ length: 1003 }, (_, i) => entry('old', i.toString(16).padStart(16, '0')));
  const kept = readMarker(writeMarker('note', many)).entries;
  assert.deepEqual([kept.length, kept[0].print, kept.at(-1).print], [1000, many[3].print, many[1002].print]);
  assert.ok(writeMarker('note', many).length < 40_000);
  // version 1
  assert.deepEqual(plain(readMarker(`<!-- rsguard ${P('1')} ${P('2')} -->\nIt was hidden automatically.`)), { kind: 'warning', entries: [`old:${P('1')}:h`, `old:${P('2')}:h`] });
  assert.deepEqual(plain(readMarker(`<!-- rsguard-note ${P('1')} -->`)), { kind: 'note', entries: [`old:${P('1')}:`] });
  assert.deepEqual(plain(readMarker('<!-- rsguard -->')), { kind: 'warning', entries: [`old:${P('0')}:`] });
  assert.deepEqual(plain(readMarker('<!-- rsguard-note -->')), { kind: 'note', entries: [] });
  assert.deepEqual(plain(readMarker('<!-- rsguard --> hidden automatically')), { kind: 'warning', entries: [] });
});

test('GitHub does not tell the names of two accounts apart by capitals, so bot-login may have others', async () => {
  const us = { botLogin: 'acme-bot', isBot: false };
  assert.ok(isUs({ login: 'Acme-Bot', __typename: 'User' }, us));
  const s = issues([{ number: 3, body: render([line(row(7))]) }], { login: 'Acme-Bot', ...us });
  const [said] = await quick(() => alert(s.o, [row(1)]));
  assert.deepEqual([said, s.log], ['updated the issue for the maintainers', ['PATCH 3']]);
});
test('only our own comments count', () => {
  const bot = { botLogin: 'github-actions', isBot: true }; const person = { botLogin: 'me', isBot: false };
  assert.deepEqual([['github-actions', 'Bot'], ['github-actions[bot]', 'Bot'], ['github-actions', 'User'], ['other', 'Bot']].map(([login, __typename]) => isUs({ login, __typename }, bot)), [true, true, false, false]);
  assert.deepEqual([isUs({ login: 'me', __typename: 'User' }, person), isUs({ login: 'you' }, person), isUs(null, person), isUs(undefined, bot)], [true, false, false, false]);
  assert.deepEqual([sameLabel('Bug', 'bug'), sameLabel('bug', 'bugs'), sameLabel(null, ''), sameLabel(undefined, 'a'), sameLabel('a', null)], [true, false, true, false, false]);
  const c = (id, body, more = {}) => ({ id, body, author: { login: 'github-actions', __typename: 'Bot' }, ...more });
  const said = recall({ comments: [
    c(1, writeMarker('warning', [entry(K('a'), P('1'), 'h'), entry('old', P('9'))])), c(2, writeMarker('note', [entry(K('a'), P('1'), 'l'), entry(K('b'), P('2'))]), { isMinimized: true }),
    c(3, writeMarker('warning', [entry(K('c'), P('3'), 'h')]), { author: { login: 'mallory' } }), c(4, writeMarker('warning', [entry(K('d'), P('4'), 'r')]), { author: null, viewerDidAuthor: true }), c(5, 'hello'),
  ] }, bot);
  assert.deepEqual(said.own.map((x) => [x.id, x.kind, x.open]), [[1, 'warning', true], [2, 'note', false], [4, 'warning', true]]);
  const steps = (...a) => { const s = said.steps(...a); return s && [...s].join(''); };
  assert.deepEqual([steps(K('a'), P('1')), steps(K('b'), P('2')), steps(K('c'), P('3')), steps(K('d'), P('4')), steps(K('a'), P('2')), steps('old', P('9'))], ['hl', '', null, 'r', null, '']);
  assert.deepEqual([said.old([P('9')]), said.old([P('0'), P('9')]), said.old([P('1')]), said.old([])], [true, true, false, false]);
});

test('what the history of a thread says', () => {
  const us = { botLogin: 'github-actions', isBot: true }; const bot = { login: 'github-actions', __typename: 'Bot' }; const man = { login: 'ann', __typename: 'User' };
  const T = (h) => Date.parse('2026-12-01T00:00:00Z') + h * 3_600_000;
  const say = ({ labelled = [], deleted = [], renamed = [], own = [], post = { editedAt: 0 }, title }) => { const h = history({ createdAt: '2026-12-01T00:00:00Z', title }, { thread: { events: { labelled, deleted, renamed } }, post, labelName: 'Suspicious', memory: { own }, us }); return Object.entries(h).filter(([, v]) => v).map(([k]) => k).join(); };
  const label = { name: 'suspicious', by: bot, at: T(1) }; const gone = { author: bot, by: man, at: T(1) };
  assert.equal(say({}), '');
  assert.equal(say({ labelled: [label] }), 'everLabelled,labelled');
  assert.equal(say({ labelled: [{ ...label, by: man }] }), '');
  assert.equal(say({ labelled: [{ ...label, name: 'bug' }] }), '');
  assert.equal(say({ labelled: [label], post: { editedAt: T(2) } }), 'everLabelled');
  assert.equal(say({ labelled: [label], post: { editedAt: T(1) } }), 'everLabelled');
  assert.equal(say({ labelled: [label], post: {} }), 'everLabelled');
  assert.equal(say({ labelled: [{ ...label, at: T(-1) }] }), 'everLabelled');
  // a new title counts for the opening post alone
  assert.equal(say({ labelled: [label], renamed: [T(2)] }), 'everLabelled,labelled');
  assert.equal(say({ labelled: [label], renamed: [T(2)], title: 'x' }), 'everLabelled');
  assert.equal(say({ deleted: [gone] }), 'unwanted,undone');
  assert.equal(say({ deleted: [gone], post: { editedAt: T(2) } }), 'unwanted');
  assert.equal(say({ deleted: [gone], post: { editedAt: T(1) } }), 'unwanted');
  assert.equal(say({ deleted: [{ ...gone, by: bot }] }), '');
  assert.equal(say({ deleted: [{ ...gone, author: man }] }), '');
  assert.equal(say({ deleted: [gone], own: [{ kind: 'warning' }] }), '');
  assert.equal(say({ deleted: [gone], own: [{ kind: 'note' }] }), 'unwanted,undone');
});

test('the state between two sweeps', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rsguard-')); let n = 0;
  const file = (content) => { const p = join(dir, `${n++}.json`); if (content !== undefined) writeFileSync(p, typeof content === 'string' ? content : JSON.stringify(content)); return p; };
  const v = { head: 'h1', base: 'main' };
  const path = file(); let s = new State(path, '1');
  assert.deepEqual([s.last, s.get(1), s.nextPage(1, v)], [null, undefined, 1]);
  s.save(); assert.equal(existsSync(path), false); // nothing new, nothing to write
  s.set(1, v, 'p1', 3); s.set(2, v); s.finished(1000); s.save();
  s = new State(path, '1');
  assert.deepEqual([s.last, s.get(1), s.get(2)], [1000, { head: 'h1', base: 'main', print: 'p1', next: 3 }, { head: 'h1', base: 'main', print: null, next: null }]);
  assert.deepEqual([s.nextPage(1, v), s.nextPage(2, v), s.nextPage(1, { ...v, head: 'h2' }), s.nextPage(1, { ...v, base: 'dev' }), s.nextPage(1, { base: 'main' }), s.nextPage(3, {})], [3, null, 1, 1, 1, 1]);
  // the same again is no change
  s.set(1, v, 'p1', 3); assert.equal(s.changed, false);
  for (const [who, print, next] of [[{ ...v, head: 'h2' }, 'p1', 3], [{ ...v, base: 'dev' }, 'p1', 3], [v, 'p2', 3], [v, 'p1', 4]]) { const t = new State(path, '1'); t.set(1, who, print, next); assert.equal(t.changed, true); assert.deepEqual(t.get(1), { ...who, print, next }); assert.deepEqual([...t.pulls.keys()], [2, 1]); }
  s.set(9, { head: null, base: 'main' }); assert.equal(s.get(9), undefined);
  // new rules read everything again, but know what was reported
  const next = new State(path, '2'); assert.deepEqual([next.last, next.get(1), next.nextPage(1, v)], [1000, { head: null, base: 'main', print: 'p1', next: null }, 1]);
  // without a change the time is written only every half hour
  const at = (start) => { const t = new State(path, '1'); t.finished(start); return [t.last, t.changed]; };
  assert.deepEqual([at(1000 + 30 * 60_000 - 1), at(1000 + 30 * 60_000)], [[1000, false], [1000 + 30 * 60_000, true]]);
  const busy = new State(path, '1'); busy.set(5, v); busy.finished(1001); assert.equal(busy.last, 1001);
  // damaged files
  const load = (x) => { const t = new State(file(x), '1'); return [t.last, [...t.pulls]]; };
  for (const x of ['', '{', 'null', '[]', '{"pulls":3}']) assert.deepEqual(load(x), [null, []], x);
  assert.deepEqual(load({ version: '1', last: Date.now() + 1e6, pulls: [] })[0], null);
  assert.deepEqual(load({ version: '1', last: '5', pulls: [['1', {}], [2, null], [3, 'x'], [1.5, {}], [4, { head: 'h', base: 'b', print: 7, next: 'x' }]] }), [null, [[4, { head: 'h', base: 'b', print: null, next: null }]]]);
  // no file, no memory
  const none = new State('', '1'); none.set(1, v); none.finished(5); none.save(); assert.deepEqual([none.get(1), none.last, none.changed], [undefined, null, false]);
  const big = new State(file(), '1'); for (let i = 1; i <= 2002; i++) big.set(i, v); big.save();
  const back = new State(big.path, '1'); assert.deepEqual([back.pulls.size, back.get(2), back.get(3)?.head], [2000, undefined, 'h1']);
  assert.equal(JSON.parse(readFileSync(big.path, 'utf8')).version, '1');
});

test('the text of our comments', () => {
  const w = (...steps) => warningComment(steps.map((x, i) => entry('old', P(String(i)), x)));
  assert.match(w('h'), /^<!-- rsguard2 warning old:0{16}:h -->\n> \[!CAUTION\]\n> A post in this thread .* malware, so it was hidden automatically\.\n> \*\*Please do not run it or open it\.\*\*\n>\n> If you/);
  assert.match(w('l'), /\n> A post in this thread .* looks like malware\.\n/);
  assert.match(w('h', 'l'), /\n> Posts in this thread .* Only some of them were hidden automatically\.\n/);
  const note = noteComment([entry('old', P('1'))], [{ text: 'One' }, { text: 'Two' }], '0123456789ab');
  assert.match(note, /^<!-- rsguard2 note old:1{16}: -->\n> \[!NOTE\]\n> A maintainer should look at these changes before merging \(read at commit 0123456\):\n> - One\n> - Two\n>\n> <sub>/);
  assert.match(noteComment([], [], null), /before merging:\n>\n/);
  assert.equal(readMarker(w('h')).kind, 'warning'); assert.equal(readMarker(note).kind, 'note');
  // what people read below it
  assert.equal(w('l').split('\n').slice(4).join('\n'), `>
> If you already did, disconnect that computer from the internet, scan it, and change your passwords from a different device.
>
> <sub>rsGuard checks the text, not the person, and it can be wrong. If this was your post, ask a maintainer to look at it. Maintainers can unhide it and remove the label. rsGuard will leave the post alone unless it is edited. It remembers that by this comment.</sub>`);
  assert.equal(note.split('\n').at(-1), '> <sub>Honest pull requests do this too, so this is no verdict. Remove the label when you have looked. rsGuard uses this note to remember these files, so leave it here. It speaks up again only when they change.</sub>');
  // only at the start of a comment
  for (const text of [w('h'), note, `<!-- rsguard ${P('1')} -->`, `<!-- rsguard-note ${P('1')} -->`]) { assert.ok(readMarker(text)); assert.equal(readMarker(`> ${text}`), null); }
  for (const text of [`<!-- rsguard ${P('1')}1 -->`, `<!-- rsguard2 note old:${P('1')}1: -->`]) assert.equal(readMarker(text), null);
});

test('a label counts when GitHub sends no date for the post', () => {
  const us = { botLogin: 'github-actions', isBot: true }; const by = { login: 'github-actions', __typename: 'Bot' };
  const events = { labelled: [{ name: 'Spam', by, at: 5 }], renamed: [], deleted: [] };
  const h = (createdAt) => history({ createdAt }, { thread: { events }, post: { editedAt: 0 }, labelName: 'spam', memory: { own: [] }, us });
  assert.equal(h(undefined).labelled, true); assert.equal(h('1970-01-01T00:00:01Z').labelled, false);
  assert.equal(isUs({ login: 'github-actions[bot]', __typename: 'Bot' }, us), true); assert.equal(isUs({ login: 'github[bot]-actions', __typename: 'Bot' }, us), false);
});

// a thread on a server that keeps comments in a list
function server(comments = []) {
  const us = { botLogin: 'github-actions', isBot: true }; const author = { login: 'github-actions', __typename: 'Bot' };
  const s = { list: comments.map(([id, body, isMinimized = false]) => ({ id, body, isMinimized, author })), log: [], fail: [], before: {} };
  const step = (name) => { s.log.push(name); const e = s.fail.shift(); if (e) throw e; };
  s.o = { repo: 'a/b', us, written: [], gh: {
    thread: async (repo, item, fresh) => { assert.deepEqual([repo, fresh], ['a/b', true]); s.before.read?.(); return { comments: s.list.map((c) => ({ ...c })) }; },
    reply: async (item, threadId, body) => { assert.equal(threadId, 'T'); step('post'); const id = s.next ?? 100; s.list.push({ id, body, isMinimized: false, author }); return id; },
    updateReply: async (item, id, body) => { step(`edit ${id}`); s.list.find((c) => c.id === id).body = body; },
    deleteReply: async (item, id) => { step(`delete ${id}`); s.list = s.list.filter((c) => c.id !== id); },
  } };
  s.says = (id) => plain(readMarker(s.list.find((c) => c.id === id)?.body))?.entries;
  return s;
}
const result = { item: { threadId: 'T', version: { head: 'abcdef0123' } }, signals: [{ text: 'Seen', points: 40 }, { text: 'Nothing', points: 0 }] };
const [A, B, C] = [entry(K('a'), P('1'), 'h'), entry(K('b'), P('2'), 'l'), entry(K('c'), P('3'))];

test('an entry goes into the comment that is there', async () => {
  let s = server(); assert.equal(await remember(s.o, result, 'warning', A, false), 'warning posted');
  assert.deepEqual([s.log, s.says(100), s.o.written.length], [['post'], [`${K('a')}:${P('1')}:h`], 0]);
  s = server([[1, writeMarker('warning', [B])], [2, writeMarker('note', [C])]]); assert.equal(await remember(s.o, result, 'warning', A, false), 'warning updated');
  assert.deepEqual([s.log, s.says(1), s.o.written.length], [['edit 1'], [`${K('b')}:${P('2')}:l`, `${K('a')}:${P('1')}:h`], 1]);
  s = server([[1, writeMarker('warning', [B])]]); assert.equal(await remember(s.o, result, 'note', C, true), 'note posted');
  assert.match(s.list[1].body, /\(read at commit abcdef0\):\n> - Seen\n>\n/);
  // the last open one, or the one that knows the post already
  s = server([[1, writeMarker('warning', [B])], [2, writeMarker('warning', [C])], [3, writeMarker('warning', []), true]]); await remember(s.o, result, 'warning', A, false); assert.deepEqual(s.log, ['edit 2']);
  s = server([[1, writeMarker('warning', [entry(A.post, A.print, 'l')])], [2, writeMarker('warning', [C])]]); await remember(s.o, result, 'warning', A, false); assert.deepEqual([s.log, s.says(1)], [['edit 1'], [`${K('a')}:${P('1')}:hl`]]);
  s = server([[1, writeMarker('warning', [entry(A.post, P('7'), 'l')])], [2, writeMarker('warning', [entry(K('d'), A.print)])]]); await remember(s.o, result, 'warning', A, false); assert.deepEqual([s.log, s.says(1).length, s.says(2).length], [['edit 2'], 1, 2]);
  s = server([[1, writeMarker('warning', [B]), true], [2, writeMarker('warning', [C]), true]]); await remember(s.o, result, 'warning', A, false); assert.deepEqual(s.log, ['edit 2']);
  // the older print of a post makes room
  s = server([[1, writeMarker('warning', [entry(A.post, P('7'), 'l'), B])]]); await remember(s.o, result, 'warning', A, false); assert.deepEqual(s.says(1), [`${K('b')}:${P('2')}:l`, `${K('a')}:${P('1')}:h`]);
  // only the same post in the same version has done the same steps
  s = server([[1, writeMarker('warning', [entry(A.post, P('7'), 'l'), entry(K('d'), A.print, 'r')])]]); await remember(s.o, result, 'warning', A, false); assert.deepEqual(s.says(1), [`${K('d')}:${P('1')}:r`, `${K('a')}:${P('1')}:h`]);
  // the first try writes even when it is all there
  s = server([[1, writeMarker('warning', [A])]]); assert.equal(await remember(s.o, result, 'warning', A, false), 'warning updated'); assert.deepEqual(s.log, ['edit 1']);
  // collapsed by a maintainer
  s = server([[1, writeMarker('warning', [B]), true]]); await remember(s.o, result, 'warning', A, false); assert.deepEqual(s.log, ['edit 1']);
  s = server([[1, writeMarker('warning', [B]), true]]); await remember(s.o, result, 'warning', A, true); assert.deepEqual(s.log, ['post']);
});

test('two runs at the same time, and a server with trouble', async () => {
  const faster = () => { const s = server(); let reads = 0; s.before.read = () => { if (++reads === 2) s.list.unshift({ ...s.list[0], id: 50, body: writeMarker('warning', [B]) }); }; return s; };
  let s = faster(); assert.equal(await remember(s.o, result, 'warning', A, false), 'warning posted');
  assert.deepEqual([s.log, s.list.map((c) => c.id), s.says(50), s.o.written.length], [['post', 'edit 50', 'delete 100'], [50], [`${K('b')}:${P('2')}:l`, `${K('a')}:${P('1')}:h`], 1]);
  // ours was first
  s = server(); let reads = 0; s.before.read = () => { if (++reads === 2) s.list.push({ ...s.list[0], id: 150, body: writeMarker('warning', [B]) }); };
  await remember(s.o, result, 'warning', A, false); assert.deepEqual(s.log, ['post']);
  // GitHub did not say which number ours has, or does not list it yet
  s = faster(); s.next = 0; await remember(s.o, result, 'warning', A, false); assert.deepEqual(s.log, ['post']);
  s = server([[60, writeMarker('note', [])]]); reads = 0; s.before.read = () => { if (++reads === 2) s.list = [{ ...s.list[0], id: 50, body: writeMarker('warning', [B]) }]; }; await remember(s.o, result, 'warning', A, false); assert.deepEqual(s.log, ['post']);
  const busy = () => Object.assign(new Error('busy'), { temporary: true });
  s = server(); s.fail = [busy(), busy()]; assert.equal(await remember(s.o, result, 'warning', A, false), 'warning posted'); assert.equal(s.log.length, 3);
  s = server(); s.fail = [busy(), busy(), busy()]; await assert.rejects(remember(s.o, result, 'warning', A, false), /busy/); assert.equal(s.log.length, 3);
  s = server(); s.fail = [new Error('no')]; await assert.rejects(remember(s.o, result, 'warning', A, false), /no/); assert.equal(s.log.length, 1);
  // the answer got lost, the comment is there
  s = server(); const { reply } = s.o.gh; s.o.gh.reply = async (...a) => { await reply(...a); throw busy(); }; assert.equal(await remember(s.o, result, 'warning', A, false), 'warning posted'); assert.deepEqual(s.log, ['post']);
  // an entry with fewer steps than ours is not enough
  s = server([[1, writeMarker('warning', [entry(A.post, A.print)])]]); s.fail = [busy()]; assert.equal(await remember(s.o, result, 'warning', A, false), 'warning updated'); assert.deepEqual(s.log, ['edit 1', 'edit 1']);
});

test('what we wrote is read again after a while', async () => {
  let s = server([[1, writeMarker('warning', [B])]]); await remember(s.o, result, 'warning', A, false);
  let [, waits] = await quick(() => confirm(s.o)); assert.deepEqual([waits, s.log, s.o.written.length], [[2000], ['edit 1'], 0]);
  // another version of the post, or another post with the same text, is not ours
  for (const x of [entry(A.post, P('7'), 'h'), entry(K('d'), A.print, 'h')]) { s = server([[1, writeMarker('warning', [B])]]); await remember(s.o, result, 'warning', A, false); s.list[0].body = writeMarker('warning', [x]); await quick(() => confirm(s.o)); assert.equal(s.log.length, 2); }
  // another run wrote the old text back
  s = server([[1, writeMarker('warning', [B])]]); await remember(s.o, result, 'warning', A, false); s.list[0].body = writeMarker('warning', [B]);
  [, waits] = await quick(() => confirm(s.o)); assert.deepEqual([waits, s.log, s.says(1).length], [[2000, 2000], ['edit 1', 'edit 1'], 2]);
  // and again: at some point it is enough
  s = server([[1, writeMarker('warning', [B])]]); await remember(s.o, result, 'warning', A, false); const { updateReply } = s.o.gh; s.o.gh.updateReply = async (i, id, body) => { await updateReply(i, id, body); s.list[0].body = writeMarker('warning', [B]); }; s.list[0].body = writeMarker('warning', [B]);
  [, waits] = await quick(() => confirm(s.o)); assert.deepEqual([waits.length, s.log.length], [2, 3]);
  [, waits] = await quick(() => confirm({ written: [] })); assert.deepEqual(waits, []);
});

const row = (n, verdict = 'malicious', done = 'hidden', id = 'x', texts = ['One']) => ({ r: { verdict, item: { kind: 'issue-comment', url: `https://github.com/a/b/issues/${n}` }, signals: texts.map((text) => ({ id, text })) }, done });

test('the list for maintainers', () => {
  const now = new Date('2026-12-26T07:08:09Z');
  assert.equal(line(row(1, 'malicious', 'hidden', 'x', ['One', 'Two', 'Three', 'Four']), now), '- 2026-12-26 07:08 UTC, [comment](https://redirect.github.com/a/b/issues/1): hidden. One; Two; Three.');
  assert.deepEqual([...REACHES_SECRETS], ['workflow-code', 'install-code', 'secret-reader']);
  for (const id of REACHES_SECRETS) assert.match(line(row(1, 'malicious', 'hidden', id), now), /One\. \*\*Look at the workflow runs of that minute\.\*\*$/);
  const other = row(1); other.r.item.kind = 'new-kind'; assert.match(line(other, now), /, \[post\]\(/);
  const kinds = { issue: 'issue', 'pull-request': 'pull request', 'pull-request-files': 'files of a pull request', 'review-comment': 'review comment', review: 'review', discussion: 'discussion', 'discussion-comment': 'discussion comment', release: 'release' };
  for (const [kind, name] of Object.entries(kinds)) { const x = row(1); x.r.item.kind = kind; assert.ok(line(x, now).includes(`, [${name}](`), kind); }
  const [a, b] = [1, 2].map((n) => line(row(n), now));
  assert.deepEqual(linesOf(`text\r\n${a}\r\n- no line\n${b}`), [a, b]); assert.deepEqual(linesOf(null), []); assert.deepEqual(linesOf(`> ${a}\n ${a}`), []);
  // one line for each post
  const later = line(row(1, 'malicious', 'labelled'), now); assert.deepEqual(merge([a, b], [later]), [b, later]);
  const many = Array.from({ length: 103 }, (_, i) => line(row(i), now)); assert.deepEqual(merge(many.slice(0, 100), many.slice(100)), many.slice(3));
  const text = render([a, b]); assert.match(text, /^<!-- rsguard2 alert -->\nrsGuard found these posts\. .*\n\n- 2026/); assert.deepEqual(linesOf(text), [a, b]); assert.doesNotMatch(text, /delete its log/); assert.match(text, /Close this issue when you are done\. The next find opens a new one\.$/);
  assert.match(render([line(row(1, 'malicious', 'hidden', 'install-code'), now)]), /\n\nSome of them are aimed at your workflows\. .*\n\nClose/);
});

function issues(list = [], { login = 'github-actions[bot]', botLogin = 'github-actions', isBot = true } = {}) {
  const s = { list: list.map((x) => ({ user: { login }, state: 'open', ...x })), log: [], next: 10 };
  s.o = { repo: 'a/b', us: { botLogin, isBot }, gh: { request: async (method, path, body) => {
    if (method === 'GET') { s.path = path; s.reads = (s.reads ?? 0) + 1; s.before?.(); return s.list.filter((i) => i.state === 'open').map((i) => ({ ...i })); }
    if (method === 'POST') { s.log.push(`open ${body.title}`); const i = { number: s.next, state: 'open', user: { login }, body: body.body }; s.list.push(i); return i; }
    const i = s.list.find((x) => path === `/repos/a/b/issues/${x.number}`); s.log.push(`${method} ${i.number}${body.state ? ` ${body.state} ${body.state_reason}` : ''}`); Object.assign(i, body); return i;
  } } };
  return s;
}

test('one issue for a wave of posts', async () => {
  const go = (s, rows) => quick(() => alert(s.o, rows)); const OPEN = 'open rsGuard: posts that need a look';
  let s = issues(); let [said, waits] = await go(s, [row(1)]);
  assert.deepEqual([said, waits, s.log, s.path], ['opened an issue for the maintainers', [2000], [OPEN], '/repos/a/b/issues?state=open&creator=github-actions%5Bbot%5D&sort=created&direction=asc&per_page=100']);
  for (const done of ['nothing', 'would be hidden', '']) { s = issues(); [said] = await go(s, [row(1, 'malicious', done)]); assert.deepEqual([said, s.log, s.reads], [null, [], undefined], done); }
  for (const done of ['hidden', 'labelled for review', 'warning posted', 'note updated']) { s = issues(); [said] = await go(s, [row(1, 'malicious', done), row(2, 'malicious', 'nothing')]); assert.equal(said, 'opened an issue for the maintainers'); assert.equal(linesOf(s.list[0].body).length, 1); }
  // a label for review opens none, unless it is about secrets, but goes into one that is open
  s = issues(); [said] = await go(s, [row(1, 'suspicious')]); assert.deepEqual([said, s.log], [null, []]);
  s = issues(); [said] = await go(s, [row(1, 'suspicious', 'labelled', 'secret-reader')]); assert.equal(s.log[0], OPEN);
  const old = render([line(row(7))]);
  s = issues([{ number: 3, body: old }]); [said, waits] = await go(s, [row(1, 'suspicious')]); assert.deepEqual([said, waits, s.log, linesOf(s.list[0].body).length], ['updated the issue for the maintainers', [2000], ['PATCH 3'], 2]);
  // not ours
  for (const x of [{ body: 'other' }, { body: null }, { body: old, user: { login: 'ann' } }, { body: old, user: null }, { body: old, pull_request: {} }, { body: `> ${old}` }]) { s = issues([{ number: 3, ...x }]); await go(s, [row(1)]); assert.deepEqual(s.log, [OPEN]); }
  s = issues([], { login: 'me', botLogin: 'me', isBot: false }); await go(s, [row(1)]); assert.match(s.path, /creator=me&/);
  // another run opened one a moment earlier: its issue stays, with our line in it
  s = issues(); s.before = () => { if (s.reads === 2) s.list.unshift({ number: 9, state: 'open', user: { login: 'github-actions[bot]' }, body: old }); }; [said, waits] = await go(s, [row(1)]);
  assert.deepEqual([said, waits.length, s.log, linesOf(s.list[0].body).length], ['updated the issue for the maintainers', 2, [OPEN, 'PATCH 9', 'PATCH 10 closed not_planned'], 2]);
  // another run wrote the old text back
  s = issues([{ number: 3, body: old }]); s.before = () => { if (s.reads === 2) s.list[0].body = old; }; [, waits] = await go(s, [row(1)]); assert.deepEqual([waits.length, s.log, linesOf(s.list[0].body).length], [2, ['PATCH 3', 'PATCH 3'], 2]);
  s = issues([{ number: 3, body: old }]); s.before = () => { s.list[0].body = old; }; await go(s, [row(1)]); assert.equal(s.log.length, 3);
  // closed by a maintainer in between
  s = issues(); s.before = () => { if (s.reads === 2) s.list = []; }; [said] = await go(s, [row(1)]); assert.deepEqual([said, s.log], ['opened an issue for the maintainers', [OPEN]]);
});
test('what a maintainer writes into the issue of rsGuard stays there', () => {
  const at = (n, extra = '') => `- 2026-12-0${n} 10:00 UTC, [comment](https://redirect.github.com/a/b/issues/1#issuecomment-${n}): hidden. x.${extra}`;
  const look = ' **Look at the workflow runs of that minute.**';
  // without a change of anybody it is written anew
  assert.equal(update(render([at(1)]), [at(2)]), render([at(1), at(2)]));
  assert.equal(update(render([at(1)]).replaceAll('\n', '\r\n'), [at(1, look)]), render([at(1, look)]));
  const body = render([at(1), at(2)]).replace('Close this', 'We talked to the author.\n\n- [x] password changed\n\nClose this');
  const now = update(body, [at(2, look), at(3)]);
  assert.deepEqual(linesOf(now), [at(1), at(2, look), at(3)]);
  for (const x of ['We talked to the author.', '- [x] password changed', 'Close this issue', '<!-- rsguard2 alert -->', 'Some of them are aimed at your workflows.']) assert.equal(now.split(x).length, 2, x);
  assert.deepEqual(linesOf(update('<!-- rsguard2 alert -->\nall lines deleted', [at(4)])), [at(4)]);
  assert.match(update('<!-- rsguard2 alert -->\nall lines deleted', [at(4)]), /all lines deleted/);
  const many = Array.from({ length: 120 }, (_, i) => at(1).replace('comment-1', `comment-${i}`));
  assert.deepEqual(linesOf(update(`${render(many.slice(0, 100))}\nmine`, many.slice(100))), many.slice(20));
});
