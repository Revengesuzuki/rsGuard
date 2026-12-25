// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// Undoes the usual tricks for hiding a command. Works on text only, nothing is run.

const INVISIBLE = /[\0-\x08\x0E-\x1F\x7F-\x84\x86-\x9F\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFEFF\uFFA0\uFFF9-\uFFFB]|[\u{1D173}-\u{1D17A}\u{E0000}-\u{E01EF}]/gu;
const FOLD_LIMIT = 16_000;

// Cyrillic and Greek letters that look Latin
const LOOKALIKE = new Map(Object.entries({
  а: 'a', в: 'b', с: 'c', ԁ: 'd', е: 'e', һ: 'h', і: 'i', ј: 'j', к: 'k', ӏ: 'l', м: 'm', п: 'n', о: 'o', р: 'p', ԛ: 'q',
  г: 'r', ѕ: 's', т: 't', ц: 'u', ѵ: 'v', ԝ: 'w', х: 'x', у: 'y', А: 'A', В: 'B', С: 'C', Е: 'E', Н: 'H', І: 'I', Ј: 'J',
  К: 'K', М: 'M', О: 'O', Р: 'P', Ѕ: 'S', Т: 'T', Х: 'X', У: 'Y', α: 'a', ε: 'e', ι: 'i', κ: 'k', ν: 'v', ο: 'o', ρ: 'p',
  τ: 't', υ: 'u', χ: 'x', Α: 'A', Β: 'B', Ε: 'E', Η: 'H', Ι: 'I', Κ: 'K', Μ: 'M', Ν: 'N', Ο: 'O', Ρ: 'P', Τ: 'T', Χ: 'X', ɡ: 'g', ı: 'i',
}));
const MIXED_WORD = /[A-Za-z\u0370-\u03FF\u0400-\u052F\u0261\u0131]{2,60}/g;

/** Only touches words that mix alphabets, so normal Russian or Greek stays as it is. */
export function foldLookalikes(text) {
  return text.replace(MIXED_WORD, (w) => {
    if (!/[A-Za-z]/.test(w) || !/[^A-Za-z]/.test(w)) return w;
    const out = [...w].map((c) => LOOKALIKE.get(c) ?? c).join('');
    return /^[A-Za-z]+$/.test(out) ? out : w;
  });
}

/** Length of the longest run of characters that can smuggle text (tags, variation selectors). */
export function hiddenDataLength(text) {
  // the flags of Scotland, Wales and England are built from tags too
  const t = text.replace(/\u{1F3F4}[\u{E0020}-\u{E007F}]{1,8}/gu, '');
  let best = 0;
  for (const m of t.matchAll(/[\u{E0000}-\u{E01EF}]{4,}|[\uFE00-\uFE0E]{4,}/gu)) best = Math.max(best, m[0].length);
  return best;
}

export function decodeTags(text) {
  return [...text].map((c) => {
    const n = c.codePointAt(0);
    return n >= 0xe0020 && n <= 0xe007e ? String.fromCharCode(n - 0xe0000) : '';
  }).join('');
}

// every sign of a keyboard that has a name in HTML
const ENTITIES = {
  __proto__: null,
  tab: '\t', newline: '\n', excl: '!', quot: '"', num: '#', dollar: '$', percnt: '%', amp: '&', apos: "'", lpar: '(',
  rpar: ')', ast: '*', midast: '*', plus: '+', comma: ',', period: '.', sol: '/', colon: ':', semi: ';', lt: '<', equals: '=',
  gt: '>', quest: '?', commat: '@', lbrack: '[', lsqb: '[', bsol: '\\', rbrack: ']', rsqb: ']', hat: '^', lowbar: '_',
  underbar: '_', diacriticalgrave: '`', grave: '`', lbrace: '{', lcub: '{', verbar: '|', vert: '|', verticalline: '|',
  rbrace: '}', rcub: '}', nbsp: ' ', nonbreakingspace: ' ', ensp: ' ', emsp: ' ', emsp13: ' ', emsp14: ' ', numsp: ' ', puncsp: ' ',
  thinsp: ' ', thinspace: ' ', hairsp: ' ', verythinspace: ' ', mediumspace: ' ',
  lsquo: '‘', opencurlyquote: '‘', rsquo: '’', rsquor: '’', closecurlyquote: '’', sbquo: '‚', lsquor: '‚', ldquo: '“', opencurlydoublequote: '“',
  rdquo: '”', rdquor: '”', closecurlydoublequote: '”', bdquo: '„', ldquor: '„', ndash: '–', mdash: '—', horbar: '―',
  // nobody sees these
  zerowidthspace: '\u200b', negativeverythinspace: '\u200b', negativethinspace: '\u200b', negativemediumspace: '\u200b', negativethickspace: '\u200b',
  zwnj: '\u200c', zwj: '\u200d', shy: '\u00ad', lrm: '\u200e', rlm: '\u200f', nobreak: '\u2060', it: '\u2062', invisibletimes: '\u2062',
  ic: '\u2063', invisiblecomma: '\u2063', af: '\u2061', applyfunction: '\u2061',
};
export function decodeEntities(text) {
  return text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z][a-z\d]{1,23}));/gi, (all, dec, hex, name) => {
    if (name) return ENTITIES[name.toLowerCase()] ?? all;
    const n = dec ? Number(dec) : parseInt(hex, 16);
    return n > 8 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : all;
  });
}

export function clean(text) {
  // PowerShell takes U+0085 for a space
  return text.replace(/\r\n?/g, '\n').normalize('NFKC').replace(INVISIBLE, '').replace(/\x85/g, ' ');
}

/** Entities and what they stand for, &#8203; and &zwnj; too. Bots write @&#8203;name so that nobody gets a message, and that stays no mention. */
export function decoded(text) {
  const out = decodeEntities(text);
  return out === text ? text : out.split(/(@[\u200b-\u200d\u2060])/).map((part, i) => (i % 2 ? part : clean(part))).join('');
}

// a code block or `code`, with two groups, so split() gives text, code and fence in turns
const CODE = /((?:^|\n)[ \t>]{0,12}(`{3,}|~{3,})[^\n]{0,200}\n[\s\S]*?(?:\n[ \t>]{0,12}\2|$)|(?<!`)`[^`\n]{1,2000}`(?!`))/;
const TAG = /<\/?[a-z][a-z0-9]{0,15}(?:\s(?:[^<>"']|"[^"<]{0,300}"|'[^'<]{0,300}'){0,500})?\/?>/gi;
const LINE_TAG = /^<\/?(?:blockquote|br|caption|center|dd|details|div|dl|dt|figcaption|figure|h[1-6]|hr|li|ol|p|pre|summary|table|tr|ul)\b/i;

/** PowerShell takes the quotes and dashes of a word processor for the ones on the keyboard. */
export const plainSigns = (text) => text.replace(/[‘’‚‛]/g, "'").replace(/[“”„]/g, '"').replace(/(?<=\s)[–—―](?=[a-z])/gi, '-');

/** What the page shows once its HTML tags are gone. Code blocks and `code` show tags as they are. */
export function withoutTags(text) {
  if (!/<\/?[a-z]/i.test(text)) return text;
  return text.split(CODE)
    .map((part, i) => (i % 3 === 0 ? part
      // a <pre> is a code block, so keep its lines together. Stop at the next one, or many open ones take forever.
      .replace(/<pre(?:\s[^<>]{0,500})?>((?:(?!<pre[\s>])[\s\S]){0,20000}?)<\/pre>/gi, (_, code) => `\n~~~\n${code}\n~~~\n`)
      .replace(TAG, (tag) => (LINE_TAG.test(tag) ? '\n' : '')) : i % 3 === 1 ? part : '')).join('');
}

/** i**r**m and https\://... look like a plain command on the page. */
export function withoutMarks(text) {
  if (!/\\[!-/:-@[-`{-~]|\w[*~]{1,3}\S|\S[*~]{1,3}\w/.test(text)) return text;
  return text.split(CODE).map((part, i) => (i % 3 === 0 ? part
    .replace(/(?<=\w)(\*{1,3}|~{1,2})(?![\s*~])([^*~\n]{1,200})(?<!\s)\1|(\*{1,3}|~{1,2})(?![\s*~])([^*~\n]{1,200})(?<!\s)\3(?=\w)/g, (_, _a, x, _b, y) => x ?? y)
    .replace(/\\([!-/:-@[-`{-~])/g, '$1') : i % 3 === 1 ? part : '')).join('');
}

/**
 * [fix.zip](//www%2Eexample%2Ecom:00443/x) opens www.example.com. Write such links out in full, or no rule sees an address.
 * `disguised` is true when a letter, a digit or a dot of a host was written as a number.
 */
export function plainLinks(text) {
  let disguised = false;
  const out = text
    .replace(/\b(https?:)(?:\\\\|\\\/|\/\\)(?=[\w%])/gi, '$1//') // Windows takes these for slashes
    .replace(/(\bhref\s{0,3}=\s{0,3}["']?)(?:\\\\|\\\/|\/\\)(?=[\w%])/gi, '$1https://') // and so does every browser
    .replace(/(\]\(\s{0,3}<?|\bhref\s{0,3}=\s{0,3}["']?|^ {0,3}\[[^\]\n]{1,80}\]:\s{0,3}<?)\/\/(?=[\w%])/gim, '$1https://')
    .replace(/\b(https?:\/\/)([^\s\/?#<>()[\]"'`]{0,250}%[2-7][0-9a-f][^\s\/?#<>()[\]"'`]{0,250})/gi, (all, scheme, host) => {
      const plain = host.replace(/%(2[de]|3\d|[46][1-9a-f]|[57][0-9a])/gi, (_, code) => String.fromCharCode(parseInt(code, 16)));
      if (plain === host) return all;
      disguised = true;
      return scheme + plain;
    });
  return { text: out, disguised };
}

function atob8(s) {
  if (s.length % 4 === 1) return '';
  try { return atob(s); } catch { return ''; }
}

/** PowerShell uses UTF-16 for -EncodedCommand, everyone else UTF-8. */
export function decodeBlobs(text, limit = 120_000) {
  const out = [];
  let size = 0;
  for (const m of text.matchAll(/[A-Za-z0-9+/]{16,}={0,2}/g)) {
    if (size >= limit) break;
    const bin = atob8(m[0].slice(0, 20_000));
    if (bin.length < 8) continue;
    const wide = [...bin.slice(0, 40)].filter((c, i) => i % 2 && c === '\0').length >= Math.min(20, bin.length >> 1) * 0.7;
    const s = wide ? bin.replace(/\0/g, '') : bin;
    const readable = s.slice(0, 400).replace(/[^\x20-\x7e\n\r\t]/g, '').length / Math.min(400, s.length);
    if (readable > 0.95) { out.push(s); size += s.length; }
  }
  return out;
}

const STR = `'([^'\\n]{0,400})'|"([^"\\n$]{0,400})"`;
const joinList = (list, sep) => [...list.matchAll(new RegExp(STR, 'g'))].map((m) => m[1] ?? m[2]).join(sep);

/** 'a'+'b', -join, -f, .Replace(), [char]105, i`ex, p^owershell, $x='..' */
/** `set a=pow&set b=ershell&!a!!b!` and `!a:~2,4!`, which cmd puts together with /v:on */
function expandCmd(t) {
  if (!/![\w:~,-]{1,40}!/.test(t)) return t;
  const vars = new Map();
  for (const m of t.matchAll(/\bset\s{1,3}"?(\w{1,20})=([^&|"\n!%]{1,200})/gi)) if (vars.size < 40) vars.set(m[1].toLowerCase(), m[2].trimEnd());
  let room = FOLD_LIMIT;
  return t.replace(/!(\w{1,20})(?::~(-?\d{1,3})(?:,(-?\d{1,3}))?)?!/g, (all, name, from, count) => {
    const v = vars.get(name.toLowerCase());
    if (v === undefined || (room -= v.length) < 0) return all;
    if (from === undefined) return v;
    const start = from < 0 ? Math.max(0, v.length + Number(from)) : Number(from);
    return v.slice(start, count === undefined ? undefined : count < 0 ? Number(count) : start + Number(count));
  });
}

export function unfold(input) {
  if (input.length > FOLD_LIMIT) {
    // piece by piece, or a long harmless text in front would switch this off
    const cut = input.lastIndexOf('\n', FOLD_LIMIT);
    const at = cut > FOLD_LIMIT / 2 ? cut : FOLD_LIMIT;
    return unfold(input.slice(0, at)) + unfold(input.slice(at));
  }
  let t = input;
  for (let i = 0; i < 6; i++) {
    const before = t;
    t = t
      .replace(/([A-Za-z])[`^](?=[A-Za-z])/g, '$1')
      // cmd drops every ^, also those between the signs of an address
      .replace(/(?<=[\w:/.,@\\-])\^{1,3}(?=[\w:/.,@\\-])/g, '')
      .replace(/(\w)(?:''|"")(?=\w)/g, '$1')
      .replace(/\[char\]\s{0,3}(?:\(\s{0,3})?(0x[\da-f]{1,4}|\d{1,5})(?:\s{0,3}\))?/gi, (all, n) => {
        const c = Number(n);
        return c >= 32 && c < 127 && c !== 39 ? `'${String.fromCharCode(c)}'` : all;
      })
      .replace(/(["'])\s{0,5}\+\s{0,5}(["'])/g, (all, a, b) => (a === b ? '' : all))
      .replace(/\(\s{0,3}((?:'[^'\n]{0,400}'|"[^"\n$]{0,400}")(?:\s{0,3},\s{0,3}(?:'[^'\n]{0,400}'|"[^"\n$]{0,400}")){1,60})\s{0,3}\)\s{0,3}-join\s{0,3}(?:'([^'\n]{0,5})'|"([^"\n]{0,5})")/gi, (_, l, a, b) => `'${joinList(l, a ?? b ?? '')}'`)
      .replace(/-join\s{0,3}\(?\s{0,3}((?:'[^'\n]{0,400}'|"[^"\n$]{0,400}")(?:\s{0,3},\s{0,3}(?:'[^'\n]{0,400}'|"[^"\n$]{0,400}")){1,60})\s{0,3}\)?/gi, (_, l) => `'${joinList(l, '')}'`)
      .replace(/(?:'((?:[^'\n{}]|\{\d\}){1,400})'|"((?:[^"\n${}]|\{\d\}){1,400})")\s{0,3}-f\s{0,3}((?:'[^'\n]{0,400}'|"[^"\n$]{0,400}")(?:\s{0,3},\s{0,3}(?:'[^'\n]{0,400}'|"[^"\n$]{0,400}")){0,9})/gi, (_, a, b, l) => {
        const parts = [...l.matchAll(new RegExp(STR, 'g'))].map((m) => m[1] ?? m[2]);
        return `'${(a ?? b).replace(/\{(\d)\}/g, (x, n) => parts[n] ?? x)}'`;
      })
      .replace(/'([^'\n]{1,400})'\s{0,3}(?:\.replace\(\s{0,3}|-c?replace\s{0,3})'([^'\n]{1,20})'\s{0,3},\s{0,3}'([^'\n]{0,20})'\)?/gi, (_, s, a, b) => `'${s.split(a).join(b).slice(0, 400)}'`)
      // 'm]]s]]hta' -replace ']' takes the sign out
      .replace(/'([^'\n]{1,400})'\s{0,3}-c?replace\s{0,3}'(\\?[^'\n\w])\2{0,3}'(?!\s{0,3},)/gi, (_, s, a) => `'${s.split(a.slice(-1)).join('')}'`)
      .replace(/'([^'\n]{1,400})'\.insert\(\s{0,3}(\d{1,3})\s{0,3},\s{0,3}'([^'\n]{1,20})'\s{0,3}\)/gi, (_, s, n, x) => `'${s.slice(0, n)}${x}${s.slice(n)}'`)
      .replace(/\(\s{0,3}('[^'\n]{0,400}'|"[^"\n$]{0,400}")\s{0,3}\)/g, ' $1 ');
    const vars = new Map();
    for (const m of t.matchAll(/\$(?:env:)?(\w{1,40})\s{0,3}=\s{0,3}(?:'([^'\n]{1,400})'|"([^"\n$]{1,400})")/gi)) {
      if (vars.size < 40) vars.set(m[1].toLowerCase(), m[2] ?? m[3]);
    }
    if (vars.size) {
      const USE = /(\.?)\$(?:\{(?:env:)?(\w{1,40})\}|(?:env:)?(\w{1,40}))(?!\w|\s{0,3}=[^=])/gi;
      // Many copies of a long text would leave no room for the others, so the ones that take most of it stay as they are.
      const cost = new Map();
      for (const m of t.matchAll(USE)) {
        const name = (m[2] ?? m[3]).toLowerCase();
        if (vars.has(name)) cost.set(name, (cost.get(name) ?? 0) + vars.get(name).length);
      }
      let room = FOLD_LIMIT;
      for (const [name, n] of [...cost].sort((a, b) => a[1] - b[1])) if ((room -= n) < 0) vars.delete(name);
      t = t.replace(USE, (all, dot, a, b) => {
        const v = vars.get((a ?? b).toLowerCase());
        return v === undefined ? all : dot ? `.${v}` : `'${v}'`;
      });
    }
    t = expandCmd(t);
    if (t === before || t.length > FOLD_LIMIT * 2) break;
  }
  return t;
}
