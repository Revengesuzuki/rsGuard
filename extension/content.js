// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// Only reads what is already on the page. No storage, no requests.
(() => {
  'use strict';
  // files of a gist and messages of a commit are not rendered as Markdown
  const FILE = '.js-gist-file-update-container .blob-wrapper';
  const MESSAGE = '.extended-commit-description-container, .TimelineItem-body pre.ws-pre-wrap';
  const BODY = `.markdown-body, .comment-body, ${FILE}, ${MESSAGE}`;
  const OPENING = '.react-issue-body, [id^="pullrequest-"], [id^="discussion-"]'; // around the first post of a thread
  const POST = `${OPENING}, .react-issue-comment, .js-comment, .js-gist-file-update-container`; // a body together with its menu
  // the title at the top of an issue, a discussion or a pull request, and its copy that stays in view
  const TITLE = 'h1 .markdown-title, [data-component="TitleArea"] h1 [class*="markdownTitle"]';
  const TITLES = `${TITLE}, [data-testid="issue-title-sticky"], [class*="pr-sticky-title"], a.js-issue-title`;
  const HARMLESS = '.user-mention, .team-mention, .issue-link, .commit-link, [href^="#"], .rsguard-banner a'; // links that GitHub made
  const checked = new WeakMap(); // post -> text we scored
  const allowed = new WeakMap(); // post -> text that the reader has unblocked
  const level = new WeakMap();
  const shown = new WeakSet(); // should have a banner
  const boxes = new WeakMap(); // post -> its banner
  const touched = new WeakSet(); // posts that changed since we read them
  const DRAFT = 'textarea, [contenteditable="true"]'; // the reader is writing here

  // GitHub folds the middle of long code away, and its "100 lines hidden" would stick to the first hidden line
  const codeOf = (node) => (node.nodeType === Node.TEXT_NODE ? node.data : node.nodeName === 'BR' ? '\n'
    : node.nodeType !== Node.ELEMENT_NODE || node.matches('[data-collapsible-code-hidden] > summary, .rsguard-banner') ? '' : [...node.childNodes].map(codeOf).join(''));

  // The code itself can contain the marks that surround it.
  const marks = (code, least) => '`'.repeat((code.match(/`+/g) ?? []).reduce((n, run) => Math.max(n, run.length + 1), least));

  // The browser decodes a host such as files%2Eexample.com. The engine wants to see that somebody wrote it that way.
  function hrefOf(a) {
    const raw = a.getAttribute('href').replace(/[\t\r\n]/g, '').trim();
    return /^(?:https?:)?\/\/[^/?#]*%/i.test(raw) ? raw : a.href;
  }

  // %7C and | are the same address
  const plain = (address) => { try { return decodeURIComponent(address).toLowerCase(); } catch { return address; } };

  // the words for an image are read, and the engine knows from the marks that nobody sees them
  const IMAGE = /!\[[^\][]*\]\(\)/g;
  const imageOf = (img) => (img.alt ? `![${img.alt.replace(/[\][]|\n/g, ' ')}]()` : '');

  // ``` or ~~~ in the text of a page starts no code block, that was a <pre>
  const words = (text) => text.replace(/([`~])(?=\1\1)/g, '$1 ');
  // and a title is no Markdown at all
  const titleText = (title) => toText(title).replace(/^[\s>]+/, '').replace(/^<(?=(?:pre|script|style|textarea)\b|[?!])|<(?=!--)/gi, '< ');

  // back to something like Markdown, because innerText loses the link targets
  function toText(node) {
    let out = '';
    for (const n of node.childNodes) {
      if (n.nodeType === Node.TEXT_NODE) out += words(n.previousSibling?.nodeName === 'BR' ? n.data.replace(/^\n/, '') : n.data);
      else if (n.nodeType === Node.ELEMENT_NODE) {
        if (n.matches('.rsguard-banner, .markdown-alert-title, script, style, svg, rp')) continue;
        const tag = n.tagName;
        const code = /^(?:PRE|CODE)$/.test(tag) ? codeOf(n) : '';
        if (tag === 'PRE' || code.includes('\n')) {
          const fence = marks(code, 3);
          out += `\n${fence}\n${code}\n${fence}\n`;
        } else if (tag === 'CODE') {
          const mark = marks(code, 1);
          out += mark + code + mark;
        } else if (tag === 'IMG') out += imageOf(n);
        // GitHub turns a plain address into a link, also in the middle of a command, and takes the |sh behind it along
        else if (tag === 'A' && /^https?:/.test(n.href) && [n.href, n.href.replace(/\/$/, '')].some((x) => plain(x) === plain(n.textContent))) out += n.textContent;
        else if (tag === 'A' && /^https?:/.test(n.href)) out += `[${toText(n).replace(IMAGE, '').replace(/[\][]|\n/g, '')}](${hrefOf(n)}) ${[...n.querySelectorAll('img')].map(imageOf).join('')}`;
        else if (tag === 'BR' || tag === 'HR') out += '\n';
        // the engine leaves quotes alone, so it has to know what is one
        else if (n.matches('blockquote, .email-quoted-reply')) out += `\n${toText(n).trim().replace(/^/gm, '> ')}\n`;
        // or the words of two cells run together
        else if (tag === 'TD' || tag === 'TH') out += ` ${toText(n)} |`;
        // the steps of a list stand right below each other
        else if (tag === 'LI') out = `${out.replace(/\n+$/, '')}\n${toText(n).replace(/^\n+|\n+$/g, '')}\n`;
        // what is folded away has warned nobody
        else if (tag === 'DETAILS' && !n.open) out += `\n<details>\n${toText(n)}\n</details>\n`;
        else if (tag === 'SUMMARY' && n.closest('details:not([open])')) out += `\n<summary>${toText(n).trim()}</summary>\n`;
        else if (/^(?:P|DIV|H\d|TR|UL|OL|DL|DT|DD|TABLE|CAPTION|FIGURE|FIGCAPTION|SECTION|ARTICLE|DETAILS|SUMMARY)$/.test(tag)) out += `\n${toText(n)}\n`;
        else out += toText(n);
      }
    }
    return out;
  }

  function titleOf(body) {
    if (!body.closest(OPENING)) return '';
    // a page can show more than one issue, so take the nearest title
    for (let el = body; el; el = el.parentElement) {
      const title = el.querySelector(TITLE);
      if (title) return `${titleText(title)}\n\n`;
    }
    return '';
  }

  function textOf(body) {
    const text = titleOf(body) + (body.matches(FILE) ? [...body.querySelectorAll('.js-file-line')].map((l) => l.textContent.replace(/\n$/, '')).join('\n')
      : body.matches(MESSAGE) ? codeOf(body) : toText(body));
    // The page has no HTML comments left. Where one can be read it is text, and the engine must not drop it.
    // The same goes for the mark of a coloured box, since the page has the box itself.
    return text.replaceAll('<!--', '< !--').replace(/^((?:> ?)+)\[!/gm, '$1[ !');
  }
  const isOpen = (body) => allowed.has(body) && allowed.get(body) === checked.get(body);

  function repoName() {
    if (location.hostname !== 'github.com') return '';
    return location.pathname.split('/').slice(1, 3).join('/');
  }

  const WORDS = { malicious: 'This looks like malware posted as a fix', suspicious: 'Check this before you run or open anything' };

  function banner(result, kind, body, block) {
    const box = document.createElement('div');
    box.className = 'rsguard-banner';
    box.dataset.level = kind;
    // A box that is there before the page is ready is part of the page, and nobody is told of it. So it becomes an alert a moment later.
    box.setAttribute('role', 'group');
    setTimeout(() => box.setAttribute('role', 'alert'), 600);
    const title = document.createElement('p');
    title.className = 'rsguard-title';
    const tag = document.createElement('span');
    tag.className = 'rsguard-tag';
    tag.textContent = 'rsGuard';
    const says = WORDS[kind];
    title.append(tag, ' ', says);
    // when a copy is stopped, the focus comes here, and a screen reader says why nothing happened
    box.tabIndex = -1;
    const name = (more) => box.setAttribute('aria-label', `rsGuard: ${says}.${more}`);
    name(block && !isOpen(body) ? ' Copying from this post is blocked.' : '');
    const list = document.createElement('ul');
    for (const s of result.signals) {
      const li = document.createElement('li');
      li.textContent = s.text;
      list.append(li);
    }
    box.append(title, list);
    if (block) {
      const foot = document.createElement('div');
      foot.className = 'rsguard-foot';
      const note = document.createElement('span');
      const open = isOpen(body);
      note.textContent = open ? 'Copying is allowed for this post.' : 'Copying from this post is blocked.';
      foot.append(note);
      box.append(foot);
      if (open) return box;
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'Allow copying anyway';
      b.addEventListener('click', (e) => {
        if (!e.isTrusted) return;
        allowed.set(body, checked.get(body));
        body.classList.remove('rsguard-blocked');
        note.textContent = 'Copying is allowed for this post.';
        name(' Copying is allowed for this post.');
        // The focus would be lost together with the button. The box takes it a moment later, or a screen reader still reads the old name.
        setTimeout(() => { box.focus({ preventScroll: true }); b.remove(); }, 50);
      });
      foot.append(b);
    }
    return box;
  }

  function outermost(node) {
    let body = node?.closest?.(BODY);
    while (body?.parentElement?.closest(BODY)) body = body.parentElement.closest(BODY);
    return body;
  }
  function posts() {
    const out = [];
    for (const body of document.querySelectorAll(BODY)) if (!out.at(-1)?.contains(body)) out.push(body);
    return out;
  }
  const isDraft = (body) => body.closest('form, [contenteditable="true"]'); // the reader is writing this one
  // Reading every post again after each small change took too long on a page with hundreds of them.
  const isStale = (body) => (touched.has(body) || !checked.has(body) || (shown.has(body) && !boxes.get(body)?.isConnected)) && !isDraft(body);

  function check(body) {
    touched.delete(body);
    const text = textOf(body);
    const old = boxes.get(body);
    // GitHub redraws posts now and then, and the banner goes with them
    if (checked.get(body) === text && (old?.isConnected || !shown.has(body))) return;
    checked.set(body, text);
    old?.remove();
    const result = rsGuard.analyze(text, { repo: repoName(), isOpening: !!body.closest(OPENING) });
    const kind = rsGuard.verdict(result);
    // a question or a warning keeps a comment visible, but nobody has to copy the command
    const block = kind === 'malicious' || (['question', 'warning', 'quote'].includes(result.hold) && result.score >= 60);
    level.set(body, block);
    body.classList.toggle('rsguard-blocked', block && !isOpen(body));
    body.classList.toggle('rsguard-links', block); // a sign at each link, see content.css
    // half of all READMEs contain an install command, so only show clear cases there
    const isFile = body.matches(`article, ${FILE}, ${MESSAGE}`) || body.closest('article.markdown-body, #readme');
    if (kind === 'malicious' || (kind === 'suspicious' && !isFile)) {
      shown.add(body);
      boxes.set(body, banner(result, kind, body, block));
      body.prepend(boxes.get(body));
    } else shown.delete(body);
  }

  // Some pages show a title without the post: the files, commits and checks of a pull request.
  let head = null; // the title that stands for itself
  function checkHead(openings) {
    const title = document.querySelector(TITLE);
    const alone = title && !openings.some((x) => x.querySelector(BODY)) ? title : null;
    if (head && head !== alone) {
      boxes.get(head)?.remove();
      for (const m of [checked, level, boxes]) m.delete(head);
    }
    head = alone;
    if (!head) return;
    const text = titleText(head);
    if (checked.get(head) === text && (boxes.get(head)?.isConnected || !shown.has(head))) return;
    checked.set(head, text);
    boxes.get(head)?.remove();
    const result = rsGuard.analyze(text, { repo: repoName(), isOpening: true });
    const kind = rsGuard.verdict(result);
    level.set(head, kind === 'malicious');
    if (kind === 'clean') { shown.delete(head); return; }
    shown.add(head);
    boxes.set(head, banner(result, kind, head, kind === 'malicious'));
    (head.closest('[data-component="PageHeader"]') ?? head.closest('h1')).after(boxes.get(head));
  }

  // Lists, search results and links to other threads. Their titles are known by where they lead, class names change too often.
  const THREAD = /^\/([^/]+\/[^/]+)\/(?:issues|pull|discussions)\/\d+$/;
  function checkLink(a) {
    if (a.hash || a.pathname === location.pathname || a.closest(BODY)) return;
    const repo = THREAD.exec(a.pathname)?.[1];
    if (!repo) return;
    const text = a.textContent;
    if (checked.get(a) === text && (boxes.get(a)?.isConnected || !shown.has(a))) return;
    checked.set(a, text);
    boxes.get(a)?.remove();
    const kind = rsGuard.verdict(rsGuard.analyze(titleText(a), { repo, isOpening: true }));
    level.set(a, kind === 'malicious');
    if (kind === 'clean') { shown.delete(a); return; }
    shown.add(a);
    const mark = document.createElement('span');
    mark.className = 'rsguard-banner rsguard-mark';
    mark.dataset.level = kind;
    mark.textContent = `rsGuard: ${kind === 'malicious' ? 'looks like malware' : 'check this first'}`;
    boxes.set(a, mark);
    a.after(mark);
  }

  const blockedBody = (node) => {
    const body = outermost(node?.nodeType === Node.TEXT_NODE ? node.parentElement : node);
    if (body && isStale(body)) check(body); // the scan may not have come to this one yet
    return body && level.get(body) && !isOpen(body) ? body : null;
  };
  const blockedIn = (root) => [...(root?.querySelectorAll(BODY) ?? [])].filter(blockedBody);
  function stop(e, body) {
    e.preventDefault();
    e.stopImmediatePropagation();
    const box = boxes.get(body);
    box?.scrollIntoView({ block: 'center' });
    box?.focus({ preventScroll: true });
  }
  // A selection that ends where a post begins contains nothing of it. A triple click does that.
  function holds(range, node) {
    if (!range.intersectsNode(node)) return false;
    const part = document.createRange();
    part.selectNodeContents(node);
    if (range.compareBoundaryPoints(Range.START_TO_START, part) > 0) part.setStart(range.startContainer, range.startOffset);
    if (range.compareBoundaryPoints(Range.END_TO_END, part) < 0) part.setEnd(range.endContainer, range.endOffset);
    return part.toString().trim() !== '';
  }
  function takeText(e) {
    const sel = document.getSelection();
    if (!sel || sel.isCollapsed) return;
    // in Firefox, Ctrl adds a second selection to the first
    const ranges = Array.from({ length: sel.rangeCount }, (_, i) => sel.getRangeAt(i));
    if (e.type === 'dragstart' && !ranges.some((r) => r.intersectsNode(e.target))) return; // something else is dragged
    const picked = (node) => ranges.some((r) => holds(r, node));
    const inTitle = () => [...document.querySelectorAll(TITLES)].some(picked);
    const body = posts().find((b) => (level.get(b) || isStale(b)) && (picked(b) || (b.closest(OPENING) && inTitle())) && blockedBody(b))
      ?? (head && level.get(head) && !isOpen(head) && inTitle() ? head : null);
    if (body) { stop(e, body); return; }
    const listed = [...document.querySelectorAll('.rsguard-mark[data-level="malicious"]')].some((m) => m.previousElementSibling && picked(m.previousElementSibling));
    if (!listed) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const text = sel.toString();
    ask('You are copying a title that looks like malware', 'Do not paste it into a terminal, the Run window or the address bar.', text, 'Do not copy', 'Copy anyway', () => navigator.clipboard.writeText(text));
  }
  // text that is dragged into a terminal is pasted there
  for (const type of ['copy', 'dragstart']) document.addEventListener(type, takeText, true);
  // "Copy Markdown" is in a menu next to the post. In issues that menu hangs at the end of the page,
  // and only its label, or the button that was pressed last, tells which post it belongs to.
  let opener = null;
  function menuBody(target) {
    const item = target.closest?.('clipboard-copy, [role="menuitem"]');
    if (!item || !/\bmarkdown\b/i.test(item.textContent)) return null;
    const label = item.closest('[role="menu"]')?.getAttribute('aria-labelledby');
    const post = [item, label && document.getElementById(label), opener].map((el) => el?.closest(POST)).find(Boolean);
    return blockedIn(post)[0] ?? null;
  }
  // these buttons do not fire a copy event
  for (const type of ['click', 'keydown']) {
    document.addEventListener(type, (e) => {
      if (type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
      const button = e.target.closest?.('clipboard-copy, button[aria-label*="opy"], .zeroclipboard-container, [data-code-block-copy-button]');
      const body = (button && blockedBody(button)) ?? menuBody(e.target);
      const menu = e.target.closest?.('[aria-haspopup]');
      if (menu && !menu.closest('[role="menu"]')) opener = menu;
      if (!body) return;
      stop(e, body);
      if (!e.target.closest('[role="menu"]')) return;
      // An open menu pulls the focus back, and nobody would hear why nothing was copied. Escape closes it, and then it is our turn.
      e.target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
      setTimeout(() => boxes.get(body)?.focus({ preventScroll: true }), 200);
    }, true);
  }

  function ask(question, advice, detail, no, yes, then) {
    if (document.querySelector('.rsguard-dialog')) return;
    const box = document.createElement('dialog');
    box.className = 'rsguard-banner rsguard-dialog';
    box.dataset.level = 'malicious';
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-labelledby', 'rsguard-ask');
    box.setAttribute('aria-describedby', 'rsguard-where');
    const title = document.createElement('p');
    title.className = 'rsguard-title';
    title.id = 'rsguard-ask';
    title.textContent = question;
    const where = document.createElement('div');
    where.id = 'rsguard-where';
    const line = document.createElement('p');
    line.textContent = advice;
    const full = document.createElement('p');
    full.className = 'rsguard-address';
    full.textContent = detail.length > 300 ? `${detail.slice(0, 300)}...` : detail;
    where.append(line, full);
    const foot = document.createElement('div');
    foot.className = 'rsguard-foot';
    const button = (text, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.addEventListener('click', (e) => { if (!e.isTrusted) return; box.close(); box.remove(); fn?.(); });
      foot.append(b);
      return b;
    };
    const stay = button(no);
    stay.className = 'rsguard-stay';
    stay.autofocus = true;
    button(yes, then);
    box.append(title, where, foot);
    box.addEventListener('close', () => box.remove()); // the Escape key
    document.body.append(box);
    box.showModal();
  }
  const askFirst = ({ href, host, protocol }) => ask('This link is from a post that looks like malware', `It leads to ${host || protocol}. Do not run or unpack what you get there.`,
    href, 'Stay here', 'Open anyway', () => window.open(href, '_blank', 'noopener,noreferrer'));

  // Leave to copy does not count here: a command can be read before it runs, a download cannot.
  // The menu of the right button can open, save and copy a link without a word to the page, so it does not open either.
  // With Shift, Firefox opens its menu and tells no page of it. So ask when the button or the key goes down,
  // and take the address away until the menu is open, or "Copy Link" would still be in it.
  let bare = false; // a link is without its address
  const opensMenu = (e) => (e.type === 'mousedown'
    ? e.shiftKey && (e.button === 2 || (e.button === 0 && e.ctrlKey)) // on a Mac, Ctrl turns the left button into the right one
    : e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey));
  for (const type of ['click', 'auxclick', 'contextmenu', 'dragstart', 'mousedown', 'keydown']) {
    document.addEventListener(type, (e) => {
      if (type === 'auxclick' && e.button !== 1) return;
      const early = type === 'mousedown' || type === 'keydown';
      if (early && !opensMenu(e)) return;
      if (type === 'contextmenu' && bare) { e.preventDefault(); e.stopImmediatePropagation(); return; } // other browsers do tell, and we have asked already
      const link = (e.target.nodeType === Node.TEXT_NODE ? e.target.parentElement : e.target).closest?.('a[href]');
      if (!link || link.matches(HARMLESS)) return;
      const body = outermost(link);
      if (body && isStale(body)) check(body);
      if (!body || !level.get(body)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      askFirst(link);
      if (!early) return;
      const href = link.getAttribute('href');
      link.removeAttribute('href');
      bare = true;
      setTimeout(() => { if (!link.hasAttribute('href')) link.setAttribute('href', href); bare = false; }, 500);
    }, true);
  }

  // GitHub swaps pages without a reload and loads long threads in pieces
  const inView = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
  let timer = 0;
  function scan(rest) {
    timer = 0;
    // No posts there. But GitHub can go on to a thread without loading a new page, so this script has to be there already.
    if (location.hostname === 'github.com' && location.pathname.startsWith('/settings/')) return;
    // A long thread would hold the page up for a second. What the reader can see is checked at once, the rest in short turns.
    // A tab in the background gets few turns, and nobody is waiting there.
    const end = document.hidden ? Infinity : performance.now() + 12;
    const all = rest ?? posts();
    const openings = rest ? [] : [...document.querySelectorAll(OPENING)];
    // the first post is always read, because its title is somewhere else on the page
    all.filter((b) => (openings.some((o) => o.contains(b)) ? !isDraft(b) : isStale(b) && inView(b))).forEach(check);
    for (const [i, body] of all.entries()) {
      if (!body.isConnected || !isStale(body)) continue;
      if (performance.now() > end) { timer = setTimeout(scan, 0, all.slice(i)); break; }
      check(body);
    }
    if (rest) { timer ||= setTimeout(scan, 0); return; } // the page may have changed in the meantime
    checkHead(openings);
    document.querySelectorAll('a[href*="/issues/"], a[href*="/pull/"], a[href*="/discussions/"]').forEach(checkLink);
  }
  const isOurs = (n) => n.nodeType === Node.ELEMENT_NODE && n.matches('.rsguard-banner');
  new MutationObserver((changes) => {
    let look = false;
    for (const { type, target, addedNodes, removedNodes } of changes) {
      if (bare && type === 'attributes' && !target.hasAttribute('href')) continue; // that was us
      if (addedNodes.length && !removedNodes.length && [...addedNodes].every(isOurs)) continue;
      const el = target.nodeType === Node.ELEMENT_NODE ? target : target.parentElement;
      const body = outermost(el);
      if (body) touched.add(body);
      // a post can be changed while it is off the page
      else for (const n of addedNodes) if (n.nodeType === Node.ELEMENT_NODE) [n, ...n.querySelectorAll(BODY)].forEach((b) => touched.add(b));
      look ||= !el?.closest(DRAFT);
    }
    if (look) timer ||= setTimeout(scan, 250);
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['href', 'alt'] });
  scan();
})();
