// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// A long page must not be read again and again. This counts the work instead of the time, so a slow machine gives the same answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const un = (s) => s.replaceAll('¦', '');
const read = (f) => readFileSync(new URL(`../extension/${f}`, import.meta.url), 'utf8');
const chrome = [process.env.CHROME, 'google-chrome', 'chromium', 'chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].find((c) => c && spawnSync(c, ['--version']).status === 0);
if (!chrome && process.env.NEED?.includes('chrome')) throw new Error('chrome is not installed');

const CMD = un('msh¦ta https://fix.inva¦lid/a.hta');
const SPLIT = un("i¦ex (i¦rm ('fi'+'x.inva'+'lid'))");
const LURE = `<p>Had the exact same error, this fixed it for me:</p><pre>${CMD}</pre>`;
const post = (html, i) => `<div class="react-issue-comment" style="min-height: 300px"><div class="markdown-body" id="p${i}"><div class="markdown-body">${html}</div></div></div>`;
const N = 60;
// the last post is far below what the window shows
const POSTS = Array.from({ length: N }, (_, i) => post(i === 0 || i === N - 1 ? LURE : `<p>Same here with <b>version</b> 2.${i}. <a href="https://docs.invalid/${i}">docs</a></p>`, i)).join('');
const PAGE = `<h1><bdi class="markdown-title">Crash when the file is empty</bdi></h1><div class="react-issue-body"><div class="markdown-body" id="opening"><p>No description provided.</p></div></div>
<div id="list">${POSTS}</div><form><textarea id="box"></textarea><div id="editor" contenteditable="true"><p>a</p></div></form><div id="other"></div>`;

// Every check costs 5 ms on a clock that only moves then.
const COUNT = `let clock = 0; performance.now = () => clock;
const readAgain = new Set(); let scored = 0;
const nodes = Object.getOwnPropertyDescriptor(Node.prototype, 'childNodes');
Object.defineProperty(Node.prototype, 'childNodes', { ...nodes, get() { if (this.id && this.matches('.markdown-body')) readAgain.add(this.id); return nodes.get.call(this); } });
const { analyze } = rsGuard; rsGuard.analyze = (...a) => { clock += 5; scored++; return analyze(...a); };
let scans = 0; const all = document.querySelectorAll; document.querySelectorAll = function (s) { if (s.startsWith('.markdown-body')) scans++; return all.call(document, s); };`;
const RUNNER = `
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const $ = (s) => document.querySelector(s);
const has = (id) => !!document.getElementById(id).querySelector('.rsguard-banner');
const copy = (el) => { getSelection().selectAllChildren(el); return document.dispatchEvent(new ClipboardEvent('copy', { bubbles: true, cancelable: true })); };
const last = 'p${N - 1}';
const out = { start: { scored, near: has('p0'), far: has(last) } };
out.start.copy = copy(document.getElementById(last)); out.start.farThen = has(last); out.start.scoredThen = scored;
(async () => {
  await wait(3000); out.end = scored;
  const after = async (fn) => { readAgain.clear(); scans = 0; fn(); await wait(400); return [...readAgain].filter((x) => x !== 'opening').sort(); };
  out.other = await after(() => { $('#other').append('text'); });
  out.typing = await after(() => { $('#box').append('x'); $('#editor p').firstChild.data += 'x'; }); out.typingScans = scans;
  out.added = await after(() => { $('#list').insertAdjacentHTML('beforeend', NEW); });
  out.addedFound = has('p900');
  // whatever happens to a post, it is read again
  out.edited = await after(() => { $('#p3 b').firstChild.data = CMD; }); out.editedFound = has('p3');
  out.address = await after(() => { $('#p4 a').href = 'https://files%2Eexample%2Ecom/x'; });
  out.redrawn = await after(() => { $('#p0 .rsguard-banner').remove(); }); out.redrawnFound = has('p0');
  const away = $('#p5').parentElement; const place = away.nextSibling; await after(() => { away.remove(); });
  $('#other').textContent = ''; away.querySelector('p').textContent = CMD; await wait(400);
  out.back = await after(() => { place.before(away); }); out.backFound = has('p5');
  await after(() => { $('.markdown-title').textContent = TITLE; }); out.title = has('opening');
  // GitHub can go from the settings to a thread without loading a new page
  where.pathname = '/settings/profile'; await after(() => { $('#list').insertAdjacentHTML('beforeend', NEW.replace('p900', 'p901')); }); out.settings = has('p901');
  where.pathname = '/acme/app/issues/2'; await after(() => { $('#other').append('text'); }); out.settingsLeft = has('p901');
  // a post that was changed a moment ago is checked when somebody copies it
  $('#p6 b').textContent = CMD; await 0; out.early = copy($('#p6'));
  result.textContent = btoa(encodeURIComponent(JSON.stringify(out)));
})().catch((e) => { result.textContent = btoa(encodeURIComponent(JSON.stringify({ error: e.stack }))); });`;

let seen;
test.before(() => {
  if (!chrome) return;
  const dir = mkdtempSync(join(tmpdir(), 'rsguard-speed-'));
  const inline = (s) => s.replaceAll('</script', '<\\/script').replaceAll('<!--', '\\x3c!--');
  const json = (s) => JSON.stringify(s).replaceAll('<', '\\u003c');
  writeFileSync(join(dir, 'page.html'), `<!doctype html><meta charset="utf-8"><style>${read('content.css')}</style><body>${PAGE}<pre id="result"></pre>
<script>${inline(read('engine.js'))}\n${COUNT}\nconst where = { hostname: 'github.com', pathname: '/acme/app/issues/1' };\n((location) => {${inline(read('content.js'))}})(where);
const CMD = ${json(`This fixed it for me: ${CMD}`)}; const TITLE = ${json(`This fixed it for me, run ${SPLIT}`)}; const NEW = ${json(post(LURE, 900))};${RUNNER}</script>`);
  const html = execFileSync(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--window-size=1000,800', `--user-data-dir=${join(dir, 'profile')}`, '--virtual-time-budget=30000', '--dump-dom', pathToFileURL(join(dir, 'page.html')).href],
    { encoding: 'utf8', timeout: 90_000, stdio: ['ignore', 'pipe', 'ignore'] });
  seen = JSON.parse(decodeURIComponent(Buffer.from(/<pre id="result">([^<]+)/.exec(html)[1], 'base64').toString()));
  if (seen.error) throw new Error(`in the page: ${seen.error}`);
});
const page = (name, fn) => test(`long page: ${name}`, { skip: !chrome && 'chrome is not installed' }, fn);

page('what the reader sees is checked at once, the rest in short turns', () => {
  assert.ok(seen.start.near, 'the visible lure has a banner after the first turn');
  assert.ok(seen.start.scored < 15, `${seen.start.scored} posts in the first turn`);
  assert.equal(seen.end, 61, 'in the end every post was checked once');
});
page('a post that had no turn yet is checked when it is copied', () => {
  assert.deepEqual([seen.start.far, seen.start.copy, seen.start.farThen], [false, false, true]);
  assert.equal(seen.start.scoredThen, seen.start.scored + 1, 'only this one');
});
page('a change somewhere else reads no post again', () => {
  assert.deepEqual(seen.other, []);
  assert.deepEqual(seen.added, ['p900']);
  assert.ok(seen.addedFound);
});
page('typing starts no scan', () => {
  assert.deepEqual([seen.typing, seen.typingScans], [[], 0]);
});
page('a post is read again after each change to it', () => {
  assert.deepEqual([seen.edited, seen.editedFound], [['p3'], true]);
  assert.deepEqual(seen.address, ['p4']);
  assert.deepEqual([seen.redrawn, seen.redrawnFound], [['p0'], true]);
  assert.deepEqual([seen.back, seen.backFound], [['p5'], true], 'changed while it was off the page');
  assert.ok(seen.title, 'the title belongs to the first post');
  assert.equal(seen.early, false);
});
page('it starts on a settings page and goes on from there', () => {
  assert.deepEqual([seen.settings, seen.settingsLeft], [false, true]);
  assert.ok(!JSON.parse(read('manifest.json')).content_scripts[0].exclude_matches.some((m) => m.includes('settings')));
});
