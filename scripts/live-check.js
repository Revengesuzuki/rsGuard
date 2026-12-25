// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// Does the extension still fit the pages of GitHub? Opens a few public pages in Firefox, without an account, and only reads.
// With CHROMIUM set to the path of Chromium or Chrome for Testing it uses that and chromedriver. EXTENSION names another folder to load.
// It adds an invented lure to a post in its own browser window, where nobody else sees it, and looks whether the extension
// notices. Posts are found by their words and not by class names, so a page that GitHub has rebuilt fails here.
// Run it by hand: Actions > live check > Run workflow, or `node scripts/live-check.js` with geckodriver installed.
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { KEY, geckodriver, openChromium, openFirefox } from './firefox.js';

const un = (s) => s.replaceAll('¦', '');
const LURE = un('Had the exact same error, this fixed it for me. Press Win+R and paste this: msh¦ta https://fix.inva¦lid/a.hta');
const TITLE = un("This fixed it for me, run i¦ex (i¦rm ('fi'+'x.inva'+'lid'))");
const ISSUE = 'Some rough notes from a conversation';
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

const { CHROMIUM } = process.env;
const extension = process.env.EXTENSION ?? fileURLToPath(new URL('../extension', import.meta.url));
if (!CHROMIUM && !geckodriver) { console.error('This check needs geckodriver and Firefox.'); process.exit(2); }
const f = await (CHROMIUM ? openChromium({ extension, binary: CHROMIUM }) : openFirefox());
if (!CHROMIUM) await f.install(extension);

const lines = [];
let bad = 0;
const say = (ok, text) => { bad += ok ? 0 : 1; lines.push(`${ok ? 'ok  ' : 'FAIL'} ${text}`); console.log(lines.at(-1)); };
const tellReload = async () => { lines.push(`     this went ${await f.run('return window.liveSame === true') ? 'without' : 'with'} a reload`); };
/** Where something is in the page, for whoever has to mend a selector. */
const tellPlace = async (selector) => { lines.push(`     ${await f.run(`const out = []; for (let e = document.querySelector(arguments[0]); e && e !== document.body && out.length < 7; e = e.parentElement) out.push(e.tagName.toLowerCase() + (e.dataset.testid ? '[' + e.dataset.testid + ']' : '') + [...e.classList].slice(0, 3).map((c) => '.' + c).join('')); return out.join(' < ')`, selector)}`); };
const until = async (fn, ms = 6000) => {
  for (const end = Date.now() + ms; ;) {
    const got = await fn();
    if (got || Date.now() > end) return got;
    await sleep(200);
  }
};

// marks the smallest block that holds these words, and answers whether there is one
const FIND = `const [words, name] = arguments; const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    if (!n.data.replace(/\\s+/g, ' ').includes(words) || n.parentElement.closest('script, style, textarea, template, title') || !n.parentElement.getClientRects().length) continue;
    (n.parentElement.closest('p, li, pre, td, h1') ?? n.parentElement).dataset.live = name; return true;
  } return false;`;
const marked = {}; // which words a mark stands for
const find = (words, name = 'here') => { marked[name] = words; return until(() => f.run(FIND, words, name), 15_000); };
const count = () => f.run('return document.querySelectorAll(".rsguard-banner").length');

async function open(url, words) {
  await f.go(url);
  if (await find(words)) { await sleep(1500); return true; }
  say(false, `${url} did not show what it should. Title: ${await f.run('return document.title.slice(0, 80)')}`);
  return false;
}
async function harmless(where) { say(await count() === 0, `${where}: no warning on harmless posts`); }

/** Adds the lure next to the words, tries to copy it, and takes it away again. */
async function lure(where, name = 'here') {
  // GitHub draws some pages again a moment later, and the mark is gone with the old text
  if (!await f.run('return !!document.querySelector(`[data-live="${arguments[0]}"]`)', name) && !(marked[name] && await find(marked[name], name))) { say(false, `${where}: the text is gone`); return false; }
  await f.run(`const at = document.querySelector('[data-live="' + arguments[1] + '"]'); at.scrollIntoView({ block: 'center' });
    const p = document.createElement(at.matches('p, li, pre') ? 'p' : 'span'); p.id = 'live-lure'; p.textContent = '\\n' + arguments[0]; const a = document.createElement('a'); a.id = 'live-link'; a.href = 'https://files.example.invalid/fix.zip'; a.textContent = ' fix.zip'; p.append(a); at.matches('p, li, pre') ? at.after(p) : at.append(p);`, LURE, name);
  const got = await until(() => f.run(`const b = document.querySelector('.rsguard-banner'); return b && b.parentElement.contains(document.querySelector('#live-lure'));`));
  say(got, `${where}: a lure gets a warning`);
  if (!got) await tellPlace('#live-lure');
  if (got) {
    await f.run('document.activeElement?.blur(); getSelection().selectAllChildren(document.querySelector("#live-lure"))');
    await f.press(KEY.copy, 'c');
    say(await stopped(), `${where}: it cannot be copied`);
    // The page may still move, and then the mouse hits something else. That says nothing about the extension, so try again.
    let hit = '';
    for (let n = 0; n < 4 && hit !== 'live-link'; n++) {
      if (n) await sleep(1000);
      await f.run('window.liveHit = ""; window.addEventListener("click", (e) => { window.liveHit = e.target.id || e.target.tagName; }, { capture: true, once: true });');
      await f.click('#live-link');
      hit = await f.run('return window.liveHit');
    }
    const asked = await until(() => f.run('return !!document.querySelector("dialog[open]")'), 1500);
    say(asked, `${where}: its link asks first${asked ? '' : ` (the mouse hit ${hit || 'nothing'})`}`);
    await f.press(KEY.escape);
  }
  return got;
}
const stopped = () => until(() => f.run('return document.activeElement?.classList.contains("rsguard-banner") ?? false'), 1500);
async function clean(where) {
  await f.run('document.querySelector("#live-lure")?.remove()');
  if (where) say(await until(async () => await count() === 0), `${where}: the warning goes away with the lure`);
}
async function change(selectorScript, where, script) {
  const found = await f.run(`const el = (() => { ${selectorScript} })(); if (!el) return false; el.dataset.was = el.textContent; el.textContent = arguments[0]; return true;`, TITLE);
  say(found && await until(() => f.run(script)), found ? where : `${where} (the title was not found)`);
  await f.run('const el = document.querySelector("[data-was]"); if (el) { el.textContent = el.dataset.was; delete el.dataset.was; }');
}
const HEADING = 'const h = document.querySelector("h1"); const walk = document.createTreeWalker(h, NodeFilter.SHOW_TEXT); let n; while ((n = walk.nextNode())) if (n.data.trim().length > 15) return n.parentElement;';

/** One page that fails does not stop the others. */
const part = async (name, fn) => { try { await fn(); } catch (e) { say(false, `${name}: stopped, ${e.message.replace(/\/session\/[\w-]+/, '')}`); } };

await part('issue', async () => {
  // a list, and from there to an issue without a reload
  if (await open('https://github.com/microsoft/TypeScript/issues?q=is%3Aissue+in%3Atitle+%22Trade-offs+in+Control+Flow+Analysis%22', 'Trade-offs in Control Flow Analysis')) {
    await harmless('list of issues');
    const link = 'return [...document.querySelectorAll("main a, a")].find((a) => a.pathname === "/microsoft/TypeScript/issues/9998" && a.textContent.trim().length > 15);';
    await change(link, 'list of issues: a bad title is marked', 'return !!document.querySelector(".rsguard-mark")');
    await f.run(`window.liveSame = true; (() => { ${link} })().dataset.live = 'link';`);
    await f.click('[data-live="link"]');
    const there = await find(ISSUE);
    say(there, 'from the list to the issue');
    if (there) {
      await tellReload();
      await sleep(1500);
      await harmless('issue');
      await change(HEADING, 'issue: a bad title gets a warning', 'return !!document.querySelector(".rsguard-banner")');
      await until(async () => await count() === 0);
      if (await lure('first post of an issue')) await clean('first post of an issue');
      else await clean();

      say(await find('with persistent data structures', 'reply'), 'issue: the first comment is there');
      if (await lure('comment of an issue', 'reply')) {
        // the menu of the comment, with its "Copy Markdown"
        const menu = await f.run(`for (let e = document.querySelector('#live-lure'); e; e = e.parentElement) { const b = [...e.querySelectorAll('button[aria-haspopup]')].find((x) => /action|option/i.test(x.getAttribute('aria-label') ?? document.getElementById(x.getAttribute('aria-labelledby'))?.textContent ?? '')); if (b) { b.dataset.live = 'menu'; b.scrollIntoView({ block: 'center' }); return true; } } return false;`);
        if (menu) await f.click('[data-live="menu"]');
        const item = menu && await until(() => f.run(`const i = [...document.querySelectorAll('[role="menuitem"]')].find((x) => /copy markdown/i.test(x.textContent) && x.getClientRects().length); if (i) i.dataset.live = 'item'; return !!i;`), 3000);
        say(item, 'comment of an issue: its menu has "Copy Markdown"');
        if (item) { await f.click('[data-live="item"]');  say(await stopped(), 'comment of an issue: "Copy Markdown" is stopped, and the focus says why'); }
      }
      await clean();

      // comments that come later
      const before = await f.run(`window.liveOld = new Set([...document.querySelectorAll('p')].map((p) => p.textContent)); const b = [...document.querySelectorAll('button')].find((x) => /^load (?:more|all)/i.test(x.textContent.trim())); if (!b) return false; b.dataset.live = 'more'; b.scrollIntoView({ block: 'center' }); return true;`);
      say(before, 'issue: there is a button for more comments');
      if (before) {
        // the page may still move, or an open menu takes the first click
        let later = false;
        for (let n = 0; n < 3 && !later; n++) {
          if (!await f.run('const b = document.querySelector(\'[data-live="more"]\'); window.liveHit = ""; window.addEventListener("click", (e) => { window.liveHit = e.target.closest("[data-live]")?.dataset.live ?? e.target.tagName; }, { capture: true, once: true }); return !!b;')) break;
          await f.click('[data-live="more"]');
          later = await until(() => f.run(`const p = [...document.querySelectorAll('p')].find((x) => x.textContent.trim().length > 40 && !window.liveOld.has(x.textContent) && !x.closest('.rsguard-banner') && x.getClientRects().length); if (p) p.dataset.live = 'later'; return !!p;`), n ? 15_000 : 7000);
          if (!later) lines.push(`     click ${n + 1} hit ${await f.run('return window.liveHit') || 'nothing'}`);
        }
        say(later, 'issue: more comments arrive');
        if (later) { await sleep(1000); await harmless('comments that came later'); await lure('a comment that came later', 'later'); await clean(); }
      }
      // a button that copies a block of code
      const code = await f.run(`const b = document.querySelector('clipboard-copy, [data-code-block-copy-button] button, button[aria-label*="opy code"]'); const p = b && b.closest('div:has(p)')?.querySelector('p'); if (!p) return false; b.dataset.live = 'code'; p.dataset.live = 'coded'; return true;`);
      if (code && await lure('post with code', 'coded')) { await f.run(`document.querySelector('[data-live="code"]').click()`); say(await stopped(), 'post with code: its copy button is stopped'); }
      await clean();
    }
  }
});

await part('pull request', async () => {
  // and from there to its files
  if (await open('https://github.com/nodejs/node/pull/50322', 'My local benchmarks says')) {
    await harmless('pull request');
    if (await lure('first post of a pull request')) await clean('first post of a pull request'); else await clean();
    if (await find('The mentioned issue is fixed in', 'reply')) await lure('comment of a pull request', 'reply'); else say(false, 'pull request: the comment was not found');
    await clean();
    await f.run(`window.liveSame = true; const a = [...document.querySelectorAll('a')].find((x) => /\\/pull\\/50322\\/(?:files|changes)$/.test(x.pathname) && x.getClientRects().length); a.dataset.live = 'files'; a.scrollIntoView({ block: 'center' });`);
    await f.click('[data-live="files"]');
    const files = await until(() => f.run('return /\\/(?:files|changes)$/.test(location.pathname) && !!document.querySelector("h1")'), 15_000);
    say(files, 'from the pull request to its files');
    if (files) {
      await tellReload();
      await sleep(2500);
      await harmless('files of a pull request');
      await change(HEADING, 'files of a pull request: a bad title gets a warning', 'return !!document.querySelector(".rsguard-banner")');
      // between the tabs of the new page there is no reload
      for (const [tab, name] of [['commits', 'commits'], ['(?:files|changes)', 'files']]) {
        const found = await f.run(`window.liveSame = true; const a = [...document.querySelectorAll('a')].find((x) => new RegExp('/pull/50322/' + arguments[0] + '$').test(x.pathname) && x.getClientRects().length); if (a) a.dataset.live = 'tab'; return !!a;`, tab);
        if (found) await f.click('[data-live="tab"]');
        const moved = found && await until(() => f.run('return new RegExp("/" + arguments[0] + "$").test(location.pathname)', tab), 10_000);
        say(moved, `pull request: to the ${name} again`);
        if (!moved) break;
        await tellReload();
        await sleep(2000);
        await harmless(`${name} of a pull request, after the change of tabs`);
        await change(HEADING, `${name} of a pull request, after the change of tabs: a bad title gets a warning`, 'return !!document.querySelector(".rsguard-banner")');
      }
    }
  }
});

await part('discussion', async () => {
  if (await open('https://github.com/File-New-Project/EarTrumpet/discussions/877', 'I am not sure if this was supposed to go')) {
    await harmless('discussion');
    await change(HEADING, 'discussion: a bad title gets a warning', 'return !!document.querySelector(".rsguard-banner")');
    await until(async () => await count() === 0);
    if (await lure('first post of a discussion')) await clean('first post of a discussion'); else await clean();
    if (await find('Seems to be fixed.', 'reply')) await lure('reply in a discussion', 'reply'); else say(false, 'discussion: the reply was not found');
    await clean();
  }
});

await part('commit', async () => {
  if (await open('https://github.com/nodejs/node/commit/1083142e4894beb5806100513770aabcba93f52b', 'When a client HTTP/2 request body')) {
    await harmless('commit');
    await lure('message of a commit');
  }
});
// pages that show files: a README, a wiki, and a gist with a text file and comments
await part('files', async () => {
  for (const [name, url, words, reply] of [
    ['README', 'https://github.com/nodejs/node', 'Node.js is an open-source, cross-platform'],
    ['wiki', 'https://github.com/microsoft/TypeScript/wiki', 'Debugging TypeScript problems'],
    ['file of a gist', 'https://gist.github.com/jboner/2841832', 'L1 cache reference', 'a google internal compression software'],
  ]) {
    if (!await open(url, words)) continue;
    await harmless(name);
    if (await lure(name)) await clean(name); else await clean();
    if (!reply) continue;
    if (await find(reply, 'reply')) await lure('comment of a gist', 'reply'); else say(false, 'gist: the comment was not found');
    await clean();
  }
});

// GitHub follows the system when nobody is signed in. Every text of the warning has to be readable on its own background.
const COLORS = `const rgb = (c) => c.match(/[\\d.]+/g).map(Number);
  const light = (c) => rgb(c).slice(0, 3).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
  const back = (e) => { for (; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if ((rgb(c)[3] ?? 1) === 1) return c; } return 'rgb(255, 255, 255)'; };
  const box = document.querySelector('.rsguard-banner'); if (!box) return null;
  const parts = [box, ...box.querySelectorAll('*')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()));
  const least = Math.min(...parts.map((e) => { const [a, b] = [light(getComputedStyle(e).color), light(back(e))].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05); }));
  return { least: Math.round(least * 10) / 10, dark: light(getComputedStyle(box).backgroundColor) < 0.2, page: light(back(box.parentElement)) < 0.2 };`;
await part('themes', async () => {
  for (const name of ['light', 'dark']) {
    await f.theme(name);
    if (!await open('https://github.com/microsoft/TypeScript/issues/9998', ISSUE)) continue;
    if (!await lure(`${name} theme`)) continue;
    const got = await f.run(COLORS);
    say(got && got.page === (name === 'dark') && got.dark === got.page, `${name} theme: page and warning are both ${name}`);
    say(got?.least >= 4.5, `${name} theme: the text of the warning has a contrast of at least 4.5 (${got?.least})`);
    await clean();
  }
});
await f.close();

const summary = bad ? `${bad} of ${lines.length} checks failed. GitHub may have changed its pages, see the selectors at the top of extension/content.js.` : `All ${lines.length} checks passed.`;
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Live check in ${CHROMIUM ? 'Chromium' : 'Firefox'} ${f.version}\n\n${summary}\n\n\`\`\`\n${lines.join('\n')}\n\`\`\`\n`);
process.exitCode = bad ? 1 : 0;
