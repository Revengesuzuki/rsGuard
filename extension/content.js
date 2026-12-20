// Reads posts that are already on the page. Nothing is stored or sent anywhere.
(() => {
  'use strict';
  const BODY = '.markdown-body, .comment-body';
  const checked = new WeakMap(); // body element -> text that was scored
  const allowed = new WeakSet(); // bodies the reader chose to unblock
  const level = new WeakMap();
  const shown = new WeakSet(); // bodies that should carry a banner

  /** Rebuild Markdown-like text, so links keep their real target. */
  function toText(node) {
    let out = '';
    for (const n of node.childNodes) {
      if (n.nodeType === Node.TEXT_NODE) out += n.data;
      else if (n.nodeType === Node.ELEMENT_NODE) {
        if (n.matches('.rsguard-banner, script, style, svg')) continue;
        const tag = n.tagName;
        if (tag === 'PRE') out += `\n\`\`\`\n${n.textContent}\n\`\`\`\n`;
        else if (tag === 'CODE') out += `\`${n.textContent}\``;
        else if (tag === 'A' && /^https?:/.test(n.href)) out += `[${n.textContent.replace(/[\][]/g, '')}](${n.href}) `;
        else if (tag === 'BR') out += '\n';
        else if (/^(?:P|DIV|LI|H\d|TR|BLOCKQUOTE|UL|OL|DETAILS|SUMMARY)$/.test(tag)) out += `\n${toText(n)}\n`;
        else out += toText(n);
      }
    }
    return out;
  }

  function repoName() {
    if (location.hostname !== 'github.com') return '';
    return location.pathname.split('/').slice(1, 3).join('/');
  }

  function banner(result, kind, body) {
    const box = document.createElement('div');
    box.className = 'rsguard-banner';
    box.dataset.level = kind;
    box.setAttribute('role', 'alert');
    const title = document.createElement('p');
    title.className = 'rsguard-title';
    const tag = document.createElement('span');
    tag.className = 'rsguard-tag';
    tag.textContent = 'rsGuard';
    title.append(tag, kind === 'malicious' ? 'This looks like malware posted as a fix' : 'Check this before you run or open anything');
    const list = document.createElement('ul');
    for (const s of result.signals) {
      const li = document.createElement('li');
      li.textContent = s.text;
      list.append(li);
    }
    box.append(title, list);
    if (kind === 'malicious') {
      const foot = document.createElement('div');
      foot.className = 'rsguard-foot';
      const note = document.createElement('span');
      const open = allowed.has(body);
      note.textContent = open ? 'Copying is allowed for this post.' : 'Copying from this post is blocked.';
      foot.append(note);
      box.append(foot);
      if (open) return box;
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'Allow copying anyway';
      b.addEventListener('click', (e) => {
        if (!e.isTrusted) return;
        allowed.add(body);
        body.classList.remove('rsguard-blocked');
        note.textContent = 'Copying is allowed for this post.';
        b.remove();
      });
      foot.append(b);
    }
    return box;
  }

  function check(body) {
    if (body.parentElement?.closest(BODY)) return; // the outer body covers it
    if (body.closest('form, [contenteditable="true"]')) return; // the reader's own preview
    const text = toText(body);
    const old = body.querySelector(':scope > .rsguard-banner');
    // GitHub may redraw a post and drop the banner, so look for it as well.
    if (checked.get(body) === text && (old || !shown.has(body))) return;
    checked.set(body, text);
    old?.remove();
    const result = rsGuard.analyze(text, { repo: repoName() });
    const kind = rsGuard.verdict(result);
    level.set(body, kind);
    body.classList.toggle('rsguard-blocked', kind === 'malicious' && !allowed.has(body));
    // READMEs often show the project's own installer, so only clear cases are marked there.
    const isFile = body.matches('article') || body.closest('article.markdown-body, #readme');
    if (kind === 'malicious' || (kind === 'suspicious' && !isFile)) {
      shown.add(body);
      body.prepend(banner(result, kind, body));
    } else shown.delete(body);
  }

  const blockedBody = (node) => {
    const el = node?.nodeType === Node.TEXT_NODE ? node.parentElement : node;
    let body = el?.closest?.(BODY);
    while (body?.parentElement?.closest(BODY)) body = body.parentElement.closest(BODY);
    return body && level.get(body) === 'malicious' && !allowed.has(body) ? body : null;
  };
  function stop(e, body) {
    e.preventDefault();
    e.stopImmediatePropagation();
    body.querySelector(':scope > .rsguard-banner')?.scrollIntoView({ block: 'center' });
  }
  document.addEventListener('copy', (e) => {
    const sel = document.getSelection();
    if (!sel || sel.isCollapsed) return;
    const range = sel.getRangeAt(0);
    const body = blockedBody(sel.anchorNode) ?? blockedBody(sel.focusNode)
      ?? [...document.querySelectorAll('.rsguard-blocked')].find((b) => range.intersectsNode(b) && blockedBody(b));
    if (body) stop(e, body);
  }, true);
  // GitHub's copy button writes to the clipboard itself, without a copy event.
  for (const type of ['click', 'keydown']) {
    document.addEventListener(type, (e) => {
      if (type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
      const button = e.target.closest?.('clipboard-copy, button[aria-label*="opy"], .zeroclipboard-container');
      const body = button && blockedBody(button);
      if (body) stop(e, body);
    }, true);
  }

  // GitHub changes pages without reloading them, and loads comments late.
  let timer = 0;
  const scan = () => { timer = 0; document.querySelectorAll(BODY).forEach(check); };
  new MutationObserver(() => { timer ||= setTimeout(scan, 250); }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  scan();
})();
