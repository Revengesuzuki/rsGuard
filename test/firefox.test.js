// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// The whole extension in Firefox, with real keys, a real mouse and the menu of Firefox itself.
// Needs geckodriver. GECKODRIVER and FIREFOX can name both programs when they are not in the path.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KEY, geckodriver, openFirefox } from '../scripts/firefox.js';

if (!geckodriver && process.env.NEED?.includes('firefox')) throw new Error('geckodriver is not installed');
const skip = !geckodriver && 'geckodriver is not installed';
const un = (s) => s.replaceAll('¦', '');
const CMD = un('msh¦ta https://fix.inva¦lid/a.hta');
const SPLIT = un("i¦ex (i¦rm ('fi'+'x.inva'+'lid'))");
const LINKS = '<a id="zip" href="https://files.invalid/fix.zip">fix.zip</a> <a id="user" class="user-mention" href="#u">@bob</a>';
const PAGES = {
  '/acme/app/issues/1': `<p id="own"><textarea id="box"></textarea></p>
    <div class="react-issue-comment"><div class="markdown-body"><p id="fine">harmless words</p></div></div>
    <div class="react-issue-comment"><button id="more" aria-haspopup="true">...</button><div class="markdown-body"><p>Had the exact same error, this fixed it for me: ${LINKS}</p><pre>${CMD}</pre>
    <div class="zeroclipboard-container"><button id="copy" aria-label="Copy code">Copy</button></div></div></div>
    <ul role="menu" aria-labelledby="more"><li role="menuitem" id="md" tabindex="0">Copy Markdown</li></ul>`,
  // The menu of a comment on github.com holds the focus while it is open. Escape closes it and gives the focus back.
  '/acme/app/issues/9': `<div class="react-issue-comment"><button id="more" aria-haspopup="true">...</button><div class="markdown-body"><p>Had the exact same error, this fixed it for me:</p><pre>${CMD}</pre></div></div>
    <ul role="menu" aria-labelledby="more"><li role="menuitem" id="link" tabindex="0">Copy link</li><li role="menuitem" id="md" tabindex="0">Copy Markdown</li></ul>
    <script>const menu = document.querySelector('ul');
      document.addEventListener('focusin', (e) => { if (menu.isConnected && !menu.contains(e.target)) document.querySelector('#link').focus(); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.isConnected) { menu.remove(); setTimeout(() => document.querySelector('#more').focus(), 30); } });</script>`,
  // sign-in pages of GitHub, and one of an account whose name starts the same
  ...Object.fromEntries(['/login', '/login?return_to=%2F', '/login/device', '/login-tools/app/issues/1'].map((path) => [path, `<div class="markdown-body"><p>Had the exact same error, this fixed it for me:</p><pre>${CMD}</pre></div>`])),
  '/acme/app/issues': `<textarea id="box"></textarea><ul><li><a id="good" href="/acme/app/issues/2">Crash when the file is empty</a></li><li><a id="bad" href="/acme/app/issues/3">This fixed it for me, run ${SPLIT}</a></li></ul>`,
};

let f;
let origin;
const server = createServer((req, res) => {
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.end(`<!doctype html><html lang="en"><title>x</title><body>${PAGES[req.url] ?? ''}<script>window.pressed = []; for (const e of document.querySelectorAll('#copy, #md')) e.addEventListener('click', () => pressed.push(e.id));</script>`);
});

test.before(async () => {
  if (skip) return;
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  origin = `http://github.com:${server.address().port}`;
  // the same extension, only that it also runs on the pages of this test
  const copy = mkdtempSync(join(tmpdir(), 'rsguard-firefox-'));
  cpSync(fileURLToPath(new URL('../extension', import.meta.url)), copy, { recursive: true });
  const manifest = JSON.parse(readFileSync(join(copy, 'manifest.json'), 'utf8'));
  const [script] = manifest.content_scripts;
  script.matches = ['http://github.com/*'];
  script.exclude_matches = script.exclude_matches.map((p) => p.replace('https:', 'http:'));
  writeFileSync(join(copy, 'manifest.json'), JSON.stringify(manifest));
  f = await openFirefox({ prefs: {
    'network.dns.localDomains': 'github.com', // the name leads to this computer
    'network.stricttransportsecurity.preloadlist': false, 'dom.security.https_first': false, 'dom.securecontext.allowlist': 'github.com',
  } });
  await f.install(copy);
  await f.inside(`window.shown = null;
    document.getElementById('contentAreaContextMenu').addEventListener('popupshown', (e) => {
      if (e.target.id === 'contentAreaContextMenu') window.shown = ['context-openlinkintab', 'context-savelink', 'context-copylink'].filter((id) => !document.getElementById(id).hidden);
    });
    // What Firefox tells a screen reader: every focus and alert, and the tree it can walk through.
    // This is the tree of Firefox. No real screen reader is part of these tests.
    const service = Cc['@mozilla.org/accessibilityService;1'].getService(Ci.nsIAccessibilityService);
    const text = (a, what) => { try { return a[what] ?? ''; } catch { return ''; } };
    const tell = (a) => ({ role: service.getStringRole(a.role), name: text(a, 'name'), description: text(a, 'description') });
    window.told = [];
    Services.obs.addObserver((e) => {
      e.QueryInterface(Ci.nsIAccessibleEvent);
      const kind = { [Ci.nsIAccessibleEvent.EVENT_FOCUS]: 'focus', [Ci.nsIAccessibleEvent.EVENT_ALERT]: 'alert' }[e.eventType];
      if (kind && e.accessible) window.told.push({ kind, ...tell(e.accessible) });
    }, 'accessible-event');
    window.treeOf = () => {
      const out = [];
      const walk = (a, inside) => { const t = { ...tell(a), inside }; out.push(t); for (let c = a.firstChild; c; c = c.nextSibling) walk(c, [...inside, t.role + ' ' + t.name]); };
      walk(service.getAccessibleFor(gBrowser.selectedBrowser), []);
      return out;
    };`);
});
test.after(async () => { await f?.close(); server.close(); });

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
async function open(path) {
  await f.go(origin + path);
  for (let n = 0; n < 50; n++) {
    if (await f.run('return !!document.querySelector(".rsguard-banner")')) return;
    await sleep(100);
  }
  throw new Error(`no banner on ${path}`);
}
const focus = () => f.run('const e = document.activeElement; return e.getAttribute("aria-label") ?? (e === document.body ? "" : e.textContent)');
const dialog = () => f.run('return document.querySelector("dialog[open] .rsguard-title")?.textContent ?? null');
const select = (selector) => f.run('document.activeElement.blur(); getSelection().selectAllChildren(document.querySelector(arguments[0]))', selector);
/** What was really copied. */
async function copied() {
  await f.run('const t = document.querySelector("#box"); t.value = ""; t.focus()');
  await f.press(KEY.copy, 'v');
  // on a busy machine the text arrives a moment after the key
  for (let n = 0; ; n++) {
    const text = await f.run('return document.querySelector("#box").value');
    if (text || n > 30) return text;
    await sleep(100);
  }
}
/** Puts a word of the reader into the clipboard, so that a stopped copy can be told from an old one. */
async function reset() {
  await f.run('const t = document.querySelector("#box"); t.value = "mine"; t.focus(); t.select()');
  await f.press(KEY.copy, 'c');
  await f.run('document.activeElement.blur()'); // or the next copy would come from the box again
}
/** Which entries for a link the menu of Firefox had, or null when it did not open. */
async function menu() {
  await sleep(300);
  return f.inside('const m = document.getElementById("contentAreaContextMenu"); const s = window.shown; window.shown = null; m.hidePopup(); return s;');
}
const real = (name, fn) => test(`firefox, real input: ${name}`, { skip }, fn);
const BLOCKED = /^rsGuard: This looks like malware.*Copying from this post is blocked\.$/;
const ASKS = 'This link is from a post that looks like malware';

real('the keys and buttons for copying are stopped, and the focus says why', async () => {
  await open('/acme/app/issues/1');
  for (const [id, key] of [['copy', KEY.enter], ['copy', KEY.space], ['md', KEY.enter]]) {
    await f.run('document.getElementById(arguments[0]).focus()', id);
    await f.press(key);
    assert.match(await focus(), BLOCKED, id);
  }
  await f.click('#copy');
  assert.deepEqual(await f.run('return pressed'), []);
  await sleep(500); // the focus goes to the warning once more after a menu, and must not take it from the box below
  await reset();
  await select('pre');
  await f.press(KEY.copy, 'c');
  assert.match(await focus(), BLOCKED);
  assert.equal(await copied(), 'mine');
});
real('a menu that holds the focus is closed, so that the reason can be heard', async () => {
  for (const press of [async () => { await f.run('document.querySelector("#md").focus()'); await f.press(KEY.enter); }, () => f.click('#md')]) {
    await open('/acme/app/issues/9');
    await press();
    await sleep(600);
    assert.match(await focus(), BLOCKED);
    assert.equal(await f.run('return !!document.querySelector("[role=menu]")'), false);
    assert.deepEqual(await f.run('return pressed'), []);
  }
});
real('a sign-in page is left alone, the page of an account called login-tools is not', async () => {
  await open('/login-tools/app/issues/1');
  for (const path of ['/login', '/login?return_to=%2F', '/login/device']) {
    await f.go(origin + path);
    await sleep(700);
    assert.deepEqual(await f.run('return [!!document.querySelector("pre"), !!document.querySelector(".rsguard-banner")]'), [true, false], path);
  }
});
real('what stands next to a bad post can be copied', async () => {
  await open('/acme/app/issues/1');
  await reset();
  await f.click('#fine', { times: 3 });
  await f.press(KEY.copy, 'c');
  assert.equal((await copied()).trim(), 'harmless words');
});
real('a second selection does not get past', async () => {
  await open('/acme/app/issues/1');
  await reset();
  assert.equal(await f.run(`const s = getSelection(); s.removeAllRanges();
    for (const q of ['pre', '#fine']) { const r = document.createRange(); r.selectNodeContents(document.querySelector(q)); s.addRange(r); } return s.rangeCount`), 2);
  await f.press(KEY.copy, 'c');
  assert.equal(await copied(), 'mine');
});
real('leave to copy is given with the keyboard', async () => {
  await open('/acme/app/issues/1');
  await f.run('document.querySelector(".rsguard-banner button").focus()');
  await f.press(KEY.enter);
  await sleep(150);
  assert.match(await focus(), /Copying is allowed/);
  await select('pre');
  await f.press(KEY.copy, 'c');
  assert.equal((await copied()).trim(), CMD);
});
real('a link asks first, whatever opens it', async () => {
  const ways = {
    click: () => f.click('#zip'), 'middle button': () => f.click('#zip', { button: 1 }), 'with Ctrl or Cmd': () => f.click('#zip', { hold: [KEY.copy] }),
    Enter: async () => { await f.run('document.querySelector("#zip").focus()'); await f.press(KEY.enter); },
    'Shift and F10': async () => { await f.run('document.querySelector("#zip").focus()'); await f.press(KEY.shift, KEY.f10); },
  };
  for (const [name, way] of Object.entries(ways)) {
    await open('/acme/app/issues/1');
    await way();
    assert.equal(await dialog(), ASKS, name);
    assert.equal(await focus(), 'Stay here', name);
    await f.press(KEY.escape);
    assert.equal(await dialog(), null, name);
    assert.equal(await f.run('return location.pathname'), '/acme/app/issues/1', name);
  }
});
real('the menu of Firefox has no entry that opens, saves or copies the link', async () => {
  await open('/acme/app/issues/1');
  // so the test would notice a menu
  await f.click('#user', { button: 2 });
  assert.equal((await menu())?.length, 3);
  await f.click('#user', { button: 2, hold: [KEY.shift] });
  assert.equal((await menu())?.length, 3);
  // Windows opens a menu when the button comes up again, and that can take a while
  for (const [name, how] of Object.entries({ 'without Shift': {}, 'with Shift': { hold: [KEY.shift] }, 'Shift, slowly': { hold: [KEY.shift], ms: 900 },
    'Ctrl and Shift, left button': { button: 0, hold: [KEY.ctrl, KEY.shift] } })) {
    await open('/acme/app/issues/1');
    await f.click('#zip', { button: 2, ...how });
    assert.equal(await dialog(), ASKS, name);
    assert.deepEqual(await menu() ?? [], [], name);
    await sleep(600);
    assert.equal(await f.run('return document.querySelector("#zip").getAttribute("href")'), 'https://files.invalid/fix.zip');
  }
});
real('a marked title asks before it is copied', async () => {
  await open('/acme/app/issues');
  assert.deepEqual(await f.run('return [...document.querySelectorAll(".rsguard-mark")].map((m) => m.previousElementSibling.id)'), ['bad']);
  await reset();
  await select('#good');
  await f.press(KEY.copy, 'c');
  assert.equal(await dialog(), null);
  assert.equal(await copied(), 'Crash when the file is empty');
  await select('#bad');
  await f.press(KEY.copy, 'c');
  assert.match(await dialog(), /copying a title that looks like malware/);
  await f.press(KEY.escape);
  assert.equal(await copied(), 'Crash when the file is empty');
  await select('#bad');
  await f.press(KEY.copy, 'c');
  await f.press(KEY.tab);
  await f.press(KEY.enter);
  await sleep(200);
  assert.match(await copied(), /^This fixed it for me/);
});

const told = async () => { await sleep(500); return f.inside('const t = window.told; window.told = []; return t;'); };
/** The tree, once it has something with this name. It follows the page a moment later. */
async function tree(name) {
  for (let n = 0; ; n++) {
    const nodes = await f.inside('return window.treeOf();');
    if (n > 30 || nodes.some((x) => x.name === name)) return nodes;
    await sleep(100);
  }
}
const WARNING = 'rsGuard: This looks like malware posted as a fix. Copying from this post is blocked.';
real('a screen reader is told of the warning, and finds all of it', async () => {
  await told();
  await open('/acme/app/issues/1');
  const alerts = [];
  for (let n = 0; n < 6; n++) alerts.push(...(await told()).filter((x) => x.kind === 'alert' && x.name.startsWith('rsGuard')));
  assert.deepEqual(alerts.map((x) => [x.role, x.name]), [['alert', WARNING]], 'told once, by itself');
  const nodes = await tree('Allow copying anyway');
  const inBox = nodes.filter((x) => x.inside.includes(`alert ${WARNING}`));
  assert.ok(inBox.some((x) => x.role === 'pushbutton' && x.name === 'Allow copying anyway'), 'the button');
  assert.equal(inBox.filter((x) => x.role === 'listitem').length, 3, 'the reasons');
  assert.ok(inBox.some((x) => x.name.includes('Copying from this post is blocked.')), 'the note');
  const links = nodes.filter((x) => x.role === 'link').map((x) => x.name.trim());
  assert.ok(links.some((x) => /^fix\.zip.*warning, this link is from a post that looks like malware$/.test(x)), links.join(' | '));
  assert.ok(links.includes('@bob'), 'a harmless link has no warning in its name');
});
real('a screen reader hears where the focus went, and why', async () => {
  await open('/acme/app/issues/1');
  await f.run('document.querySelector("#copy").focus()');
  await told();
  await f.press(KEY.enter);
  assert.deepEqual((await told()).filter((x) => x.kind === 'focus').at(-1), { kind: 'focus', role: 'alert', name: WARNING, description: '' });
  await f.run('document.querySelector(".rsguard-banner button").focus()');
  await told();
  await f.press(KEY.enter);
  const last = (await told()).filter((x) => x.kind === 'focus').at(-1);
  assert.deepEqual([last?.role, last?.name], ['alert', 'rsGuard: This looks like malware posted as a fix. Copying is allowed for this post.']);
});
real('the question has a role, a name and a reason, and the keyboard can close it', async () => {
  for (const close of [KEY.escape, KEY.enter, KEY.space]) {
    await open('/acme/app/issues/1');
    await f.run('document.querySelector("#zip").focus()');
    await told();
    await f.press(KEY.enter);
    const now = (await told()).filter((x) => x.kind === 'focus').at(-1);
    assert.deepEqual([now?.role, now?.name], ['pushbutton', 'Stay here']);
    const nodes = await tree('Open anyway');
    const box = nodes.find((x) => x.role === 'dialog' && x.name === ASKS) ?? nodes.find((x) => x.name === ASKS && x.role !== 'paragraph');
    assert.match(box?.description ?? '', /^It leads to files\.invalid\. .*https:\/\/files\.invalid\/fix\.zip$/, JSON.stringify(box));
    assert.deepEqual(nodes.filter((x) => x.role === 'pushbutton' && x.inside.some((y) => y.endsWith(ASKS))).map((x) => x.name), ['Stay here', 'Open anyway']);
    assert.ok(!nodes.some((x) => x.role === 'pushbutton' && x.name === 'Allow copying anyway'), 'the page behind it is out of reach');
    await told();
    await f.press(close);
    assert.equal(await dialog(), null);
    const back = (await told()).filter((x) => x.kind === 'focus').at(-1);
    assert.equal(back?.role, 'link', 'the focus goes back to the link');
    assert.match(back.name, /^fix\.zip/);
  }
});
real('a marked title says so to a screen reader', async () => {
  await open('/acme/app/issues');
  const nodes = await tree('rsGuard: looks like malware');
  const at = nodes.findIndex((x) => x.role === 'link' && x.name.startsWith('This fixed it for me'));
  assert.ok(nodes.slice(at + 1, at + 5).some((x) => x.name === 'rsGuard: looks like malware'), JSON.stringify(nodes.slice(at, at + 5)));
});
