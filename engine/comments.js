// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// Finds the HTML comments in a post, the way GitHub's Markdown sees them. A <!-- in code,
// after a backslash or without an end in the middle of a sentence is plain text there.
// When in doubt a comment stays in the text, so nobody can make a command disappear from it.

const TAG_HERE = /<(?:\/?[a-z][a-z0-9-]*(?:\s+[a-z_:][\w.:-]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*\s*\/?|[a-z][a-z0-9+.-]{1,31}:[^\s<>]*)>/iy;
const RAW_BLOCK = /^<(pre|script|style|textarea)(?=[\s>]|$)/i;
const RAW_END = /<\/(?:pre|script|style|textarea)>/i;
const HTML_BLOCK = /^<\/?(?:address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul)(?=\s|\/?>|$)/i;
// <?xml ... ?>, <!DOCTYPE ...> and <![CDATA[ ... ]]>, with what ends them
const DECLARED = [[/^<\?/, '?>'], [/^<!\[CDATA\[/, ']]>'], [/^<![a-z]/i, '>']];
const declared = (text) => DECLARED.find(([re]) => re.test(text))?.[1];
const MARKER = /^(?:[-*+]|(\d{1,9})[.)])(?=[ \t]|$)/;
const RULER = /^(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/;
const NOTE = /^\[\^[^\]\s]+\]:[ \t]*/; // a footnote, which holds other blocks like a list item
const DEFINITION = /^\s*\[(?:[^\[\]\\]|\\[\s\S]){1,999}\]:/; // [a]: <x>, of which nothing is seen
const BLOCK_START = /^(?:`{3,}[^`]*$|~{3,}|#{1,6}(?:[ \t]|$)|>|<!--|<\?|<![a-z]|<!\[CDATA\[)/i;
const UNDERLINE = /^(?:=+|-+)[ \t]*$/;
const TABLE_LINE = /^\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;
const COMMENT_END = /--!?>/;

/** Spaces at `at`, with tabs up to the next multiple of four. */
function indent(line, at, column) {
  let col = column;
  let i = at;
  for (; line[i] === ' ' || line[i] === '\t'; i++) col += line[i] === '\t' ? 4 - (col % 4) : 1;
  return { at: i, width: col - column };
}

/** Stands behind the ``` of a real code block, until settleFences in normalize.js has read it. No keyboard has it. */
export const FENCE = '\ue0fe';
const MAY_FENCE = /^[ \t>]*(?:(?:[-*+]|\d{1,9}[.)]|\[\^[^\]\s]+\]:)[ \t]+){0,20}(?:`{3}|~{3})/m;

/** @param marked also write down where a code block starts and ends, since the rules look for it with less care than GitHub */
export function splitComments(body, marked = false) {
  const source = (marked ? body.replaceAll(FENCE, '') : body).replace(/\r\n?/g, '\n');
  if (!source.includes('<!--') && !(marked && MAY_FENCE.test(source))) return { shown: source, comments: [] };
  const comments = [];
  const cuts = []; // from, to, and what comes in its place
  let open = -1; // where a comment started that has no end yet
  let fence = null;
  let doubt = false;
  let inTag = null; // '>' in a tag of raw HTML, or the quote around the value it is in
  let html = null; // 'blank' ends at an empty line, a tag name at its closing tag, anything else at itself
  let table = false;
  let emptyItem = false;
  let lists = []; // columns where the text of the open list items starts
  let depth = 0;
  let outlived = false;
  let mixed = false;
  let noted = 0; // how many list items are open in the outermost footnote, itself included
  let pieces = []; // the lines of the paragraph, without > and spaces in front

  const cut = (from, to, inside) => { cuts.push([from, to]); comments.push(inside); };
  const tagAt = (text, i) => { TAG_HERE.lastIndex = i; return TAG_HERE.exec(text)?.[0].length ?? 0; };

  const onlyTag = (rest) => rest[0] === '<' && !!tagAt(rest, 0) && !rest.slice(tagAt(rest, 0)).trim() && !/^<[a-z][a-z0-9+.-]{1,31}:/i.test(rest);

  /** HTML that goes to the page as it is. A comment without an end swallows what follows. */
  function raw(from, to) {
    for (let i = from; i < to;) {
      if (inTag) {
        // a tag can go on over several lines, and a <!-- in it is part of the tag
        const m = (inTag === '>' ? /[>"']/ : new RegExp(inTag === '!' ? '>' : inTag)).exec(source.slice(i, to));
        if (!m) return;
        i += m.index + 1;
        if (inTag === '!') inTag = null;
        else if (inTag !== '>') inTag = '>';
        else if (m[0] === '>') inTag = null;
        else if (/=\s*$/.test(source.slice(Math.max(from, i - 21), i - 1))) inTag = m[0];
        continue;
      }
      const next = source.indexOf('<', i);
      if (next < 0 || next >= to) return;
      if (/^<\/?[a-z]/i.test(source.slice(next, next + 3))) { inTag = '>'; i = next + 2; continue; }
      if (!source.startsWith('<!--', next)) {
        i = next + 1;
        if (/[!?]/.test(source[i])) inTag = '!'; // a browser drops these up to the next >
        continue;
      }
      const short = /^<!--(?:>|->)/.exec(source.slice(next, next + 6))?.[0].length;
      if (short) { cuts.push([next, next + short]); i = next + short; continue; }
      open = next;
      i = close(next + 4, to);
      if (i < 0 || doubt) return;
    }
  }
  /** Ends the open comment on this line. Returns the place behind it, or -1. */
  function close(from, to) {
    const end = COMMENT_END.exec(source.slice(from, to));
    if (!end) return -1;
    const at = from + end.index;
    cut(open, at + end[0].length, source.slice(open + 4, at));
    open = -1;
    doubt ||= end[0] === '--!>';
    return at + end[0].length;
  }

  /** Text of a paragraph, a heading or a table cell. */
  function inline(parts) {
    const text = parts.map(([a, b]) => source.slice(a, b)).join('\n');
    if (!/<!--|<!\[CDATA\[|<\?|<![a-z]/i.test(text)) return;
    if ((doubt || DEFINITION.test(text)) && text.includes('<!--')) { // where it ends is hard to tell, so all of it is shown
      for (const m of text.matchAll(/<!--([\s\S]*?)-->/g)) comments.push(m[1]);
      doubt = true;
      return;
    }
    const starts = [];
    let sum = 0;
    for (const [a, b] of parts) { starts.push(sum); sum += b - a + 1; }
    let line = 0;
    const place = (i) => {
      while (line + 1 < starts.length && starts[line + 1] <= i) line++;
      while (starts[line] > i) line--;
      return parts[line][0] + i - starts[line];
    };
    const unclosed = new Set();
    const missing = new Set();
    let ended = true;
    let odd = false; // from here on GitHub and a browser may disagree
    for (let i = 0; i < text.length;) {
      const c = text[i];
      if (c === '\\') i += 2;
      else if (c === '`') {
        let n = 1;
        while (text[i + n] === '`') n++;
        const end = unclosed.has(n) ? -1 : closingRun(text, i + n, n);
        if (end < 0) unclosed.add(n);
        i = end < 0 ? i + n : end;
      } else if (c !== '<') i++;
      else if (/^<!--(?:>|->)/.test(text.slice(i, i + 6))) i += 5;
      else if (ended && text.startsWith('<!--', i)) {
        const end = text.indexOf('-->', i + 4);
        if (end < 0) { ended = false; i += 4; continue; }
        const inside = text.slice(i + 4, end);
        // <!-- a ---> is no comment in the middle of a sentence, and after a <? without an end GitHub reads <!-- in its own way
        odd ||= !!missing.size || /-$|<!|--!>/.test(inside);
        // a tag behind it may swallow what comes next
        doubt ||= odd && /<[a-z]/i.test(text.slice(i + 4));
        if (odd) comments.push(inside);
        else cut(place(i), place(end + 2) + 1, inside);
        i = end + 3;
      } else {
        const until = declared(text.slice(i, i + 9));
        const end = until && !missing.has(until) ? text.indexOf(until, i + 2) : -1;
        if (until && end < 0) missing.add(until);
        // to a browser it ends at the first >
        if (end >= 0 && /<[a-z]/i.test(text.slice(i + 2, end))) odd = doubt = true;
        i = end < 0 ? i + (tagAt(text, i) || 1) : end + until.length;
      }
    }
  }
  const endsHtml = (line) => (/^\w/.test(html) ? RAW_END.test(line) : line.includes(html));
  const put = (at, text) => { if (marked) cuts.push([at, at, text]); };
  /** The quote or list item around a code block is over, and so is the block. It gets a last line that says so. */
  const leave = (at) => { if (fence) put(at, `${fence.empty ? '\n' : ''}${fence.quote}${fence.mark}${FENCE}\n`); fence = null; };
  const flush = () => { if (pieces.length) inline(pieces); pieces = []; };
  const cells = (from, to) => {
    let start = from;
    for (let i = from; i <= to; i++) {
      if (i < to && source[i] === '\\') i++;
      else if (i === to || source[i] === '|') { inline([[start, i]]); start = i + 1; }
    }
  };

  for (let start = 0; start <= source.length;) {
    let stop = source.indexOf('\n', start);
    if (stop < 0) stop = source.length;
    const line = source.slice(start, stop);
    const begin = start;
    start = stop + 1;

    // GitHub moves a footnote to the end of the page, with a comment that is still open in it
    if (open >= 0 && line && ((noted && lists.length >= noted && ((line.match(/^[\s>]*/)[0].match(/>/g) ?? []).length < depth || indent(line, 0, 0).width < lists[noted - 1])) || NOTE.test(line.replace(/^[\s>]+/, '')))) {
      cut(open, begin, source.slice(open + 4, begin));
      open = -1;
      doubt = true;
    }
    // A tag in raw HTML that never ends, a comment that ends with --!>, or one that ends inside another. What a browser makes of the rest is anybody's guess, so show all of it.
    if (doubt || (inTag && !html && open < 0)) {
      for (const m of source.slice(begin).matchAll(/<!--([\s\S]*?)(?:-->|$)/g)) comments.push(m[1]);
      open = -1;
      break;
    }
    if (open >= 0) {
      // the quote or list item around it is over, so what follows is Markdown again
      const marks = (line.match(/^(?: {0,3}>[ \t]?)*/)[0].match(/>/g) ?? []).length;
      if (marks < depth || (!blankLine(line) && indent(line, 0, 0).width < (depth ? 0 : lists[lists.length - 1] ?? 0))) { outlived = true; html = null; }
      if (html === 'blank' && blankLine(line)) { outlived = true; html = null; }
      const ends = !!html && html !== 'blank' && endsHtml(line);
      const behind = close(begin, stop);
      // two comments in one, or another block that started inside it
      if (outlived && ((behind >= 0 && source.slice(begin, behind).includes('<!--')) || /^[\s>]*(?:<[!?/a-z]|```|~~~)/i.test(line))) mixed = true;
      if (behind >= 0) { doubt ||= mixed; mixed = false; }
      if (behind >= 0 && outlived) pieces.push([behind, stop]);
      else if (behind >= 0 && !doubt) raw(behind, stop);
      if (behind >= 0 && outlived) { lists = []; depth = 0; }
      if (ends) html = null;
      if (behind >= 0 || ends) outlived = open >= 0 && !html;
      continue;
    }

    // > and the indentation of open list items
    let at = 0;
    let column = 0;
    let quotes = 0;
    let space = indent(line, 0, 0);
    while (line[space.at] === '>' && space.width <= 3 && !((fence || html) && quotes === depth)) {
      quotes++;
      column += space.width + 1;
      at = space.at + 1;
      if (line[at] === ' ') { at++; column++; }
      space = indent(line, at, column);
      if (line[at] === '\t') { space.width--; column++; } // one column of the tab belongs to the >
    }
    const blank = space.at >= line.length;
    let lazy = false; // text that goes on with the paragraph of a quote or list without its > or spaces
    if (quotes !== depth) {
      // a paragraph may go on without its >
      lazy = quotes < depth && !!pieces.length && !blank && !startsBlock();
      if (!lazy) { flush(); lists = []; leave(begin); html = null; table = false; depth = quotes; }
    }
    let popped = false;
    let base = lists.length ? lists[lists.length - 1] : 0;
    if (!blank) {
      while (lists.length && column + space.width - offset() < base) {
        lazy = !!pieces.length && !startsBlock();
        if (lazy) break;
        lists.pop();
        popped = true;
        if (fence && fence.base > (lists[lists.length - 1] ?? 0)) leave(begin);
        if (html) html = null;
        table = false;
        base = lists[lists.length - 1] ?? 0;
      }
    }
    function offset() { return quotes ? at && column : 0; }
    function startsBlock() {
      const rest = line.slice(space.at);
      return space.width < 4 && (NOTE.test(rest) || MARKER.test(rest) || RULER.test(rest) || BLOCK_START.test(rest) || HTML_BLOCK.test(rest) || RAW_BLOCK.test(rest) || onlyTag(rest));
    }
    let left = column + space.width - offset() - base;

    if (fence) {
      const end = /^(`{3,}|~{3,})[ \t]*$/.exec(line.slice(space.at));
      if (end && left <= 3 && end[1][0] === fence.mark[0] && end[1].length >= fence.mark.length) {
        if (fence.empty) put(begin, '\n');
        put(begin + space.at + end[1].length, FENCE);
        fence = null;
      } else fence.empty = false;
      continue;
    }
    if (html) {
      if (html === 'blank' && blank) html = null;
      else {
        raw(begin + at, stop);
        if (html !== 'blank' && endsHtml(line)) { html = null; outlived = open >= 0; }
      }
      continue;
    }
    if (blank) {
      flush();
      table = false;
      if (emptyItem) lists.pop();
      // a line of spaces ends a footnote, an empty one does not
      if (noted && lists.length >= noted && line && space.width < 4) lists.length = noted - 1;
      emptyItem = false;
      continue;
    }
    emptyItem = false;
    if (lazy) { pieces.push([begin + space.at, stop]); continue; }
    if (pieces.length && !popped && left <= 3 && UNDERLINE.test(line.slice(space.at))) { flush(); continue; }

    // new list items, also several on one line
    for (;;) {
      const rest = line.slice(space.at);
      const note = left <= 3 && lists.length < 50 ? NOTE.exec(rest)?.[0].length : 0;
      if (note) {
        flush();
        table = false;
        if (!noted || lists.length < noted) noted = lists.length + 1;
        lists.push((lists[lists.length - 1] ?? 0) + 4);
        column += space.width + note;
        space = { at: space.at + note, width: 0 };
        left = 0;
        emptyItem = !line.slice(space.at).trim();
        continue;
      }
      const item = left <= 3 && lists.length < 50 && !RULER.test(rest) ? MARKER.exec(rest) : null;
      if (!item) break;
      const empty = !rest.slice(item[0].length).replace(/^[ \t]+\[[ x]\](?=[ \t]+$)/i, '').trim();
      if (pieces.length && !popped && (!rest.slice(item[0].length).trim() || (item[1] !== undefined && Number(item[1]) !== 1))) break;
      flush();
      table = false;
      const from = column + space.width + item[0].length;
      const inner = indent(line, space.at + item[0].length, from);
      const gap = empty || inner.width > 4 ? 1 : inner.width;
      lists.push(from + gap - offset());
      left = inner.width - gap;
      space = inner;
      column = from;
      emptyItem = empty;
      if (empty) break;
    }
    const rest = line.slice(space.at);
    const from = begin + space.at;
    if (!rest || emptyItem) continue;
    if (left >= 4) {
      // code, unless it goes on with a paragraph
      if (pieces.length) pieces.push([from, stop]);
      table = false;
      continue;
    }
    if (rest[0] === '>') { // a quote inside a list item
      flush();
      const inner = /^>[ \t]{0,4}(?:(?:>|(?:[-*+]|\d{1,9}[.)])(?=[ \t]|$))[ \t]{0,4})*/.exec(rest)[0].length;
      if (/^(?:`{3,}|~{3,}|<)/.test(rest.slice(inner))) continue;
      if (/^#{1,6}(?:[ \t]|$)/.test(rest.slice(inner))) inline([[from + inner, stop]]);
      else if (rest.slice(inner).trim() && !RULER.test(rest.slice(inner))) pieces.push([from + inner, stop]);
      continue;
    }
    const mark = /^(`{3,}(?![^\n]*`)|~{3,})/.exec(rest)?.[1];
    if (mark) { flush(); table = false; 
      const quote = '> '.repeat(quotes);
      fence = { mark, base: lists[lists.length - 1] ?? 0, quote, empty: true };
      // behind the - of a list it gets a line of its own
      if (/[^ \t>]/.test(line.slice(0, space.at))) put(from, `\n${quote}`);
      put(from + mark.length, FENCE);
      continue;
    }
    if (rest.startsWith('<!--')) {
      flush();
      if (doubt) { start = begin; continue; }
      table = false;
      raw(from, stop);
      // the block ends with the first --> on this line, a second comment may run on
      outlived = open >= 0 && rest.includes('-->');
      continue;
    }
    const until = declared(rest);
    if (/^<![a-z]/.test(rest)) { doubt = true; start = begin; continue; } // GitHub takes capitals only, other programs these too
    if (until) {
      flush();
      if (doubt) { start = begin; continue; }
      table = false;
      raw(from, stop);
      html = rest.includes(until) ? null : until;
      outlived = open >= 0 && !html;
      continue;
    }
    const tag = RAW_BLOCK.exec(rest)?.[1] ?? (HTML_BLOCK.test(rest) || ((!pieces.length || popped) && onlyTag(rest)) ? 'blank' : null);
    if (tag) {
      flush();
      if (doubt) { start = begin; continue; }
      table = false;
      raw(from, stop);
      html = tag !== 'blank' && RAW_END.test(rest) ? null : tag;
      outlived = open >= 0 && !html;
      continue;
    }
    if (/^#{1,6}(?:[ \t]|$)/.test(rest)) { flush(); inline([[from, stop]]); continue; }
    if ((popped || (table && rest[0] !== '=')) && RULER.test(rest)) { flush(); table = false; continue; }
    if (table && rest.trim() !== '|') { cells(from, stop); continue; }
    table = false;
    if (pieces.length && TABLE_LINE.test(rest) && columns(rest) === columns(source.slice(...pieces[pieces.length - 1]))) {
      const head = pieces.pop();
      flush();
      cells(...head);
      table = true;
      continue;
    }
    if (RULER.test(rest)) { flush(); continue; }
    pieces.push([from, stop]);
  }
  flush();
  if (open >= 0 && !doubt) cut(open, source.length, source.slice(open + 4));

  cuts.sort((a, b) => a[0] - b[0]);
  let shown = '';
  let done = 0;
  for (const [from, to, text = ''] of cuts) {
    if (from > done) shown += source.slice(done, from);
    if (from >= done) shown += text;
    done = Math.max(done, to);
  }
  return { shown: shown + source.slice(done), comments };
}

const columns = (row) => (row.trim() === '|' ? 0 : row.trim().replace(/\\[^]/g, '').replace(/^\||\|$/g, '').split('|').length);
const blankLine = (line) => !line.trim();

function closingRun(text, from, n) {
  for (let i = text.indexOf('`', from); i >= 0;) {
    let m = 1;
    while (text[i + m] === '`') m++;
    if (m === n) return i + m;
    i = text.indexOf('`', i + m);
  }
  return -1;
}
