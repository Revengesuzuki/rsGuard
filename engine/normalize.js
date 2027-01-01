// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// Undoes the usual tricks for hiding a command. Works on text only, nothing is run.

import { FENCE } from './comments.js';

const INVISIBLE = /[\0-\x08\x0E-\x1F\x7F-\x84\x86-\x9F\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFEFF\uFFA0\uFFF9-\uFFFB]|[\u{1D173}-\u{1D17A}\u{E0000}-\u{E01EF}]/gu;
export const FOLD_LIMIT = 16_000;
const MOST_NAMES = 5000; // variables in one text. With a low number, harmless ones in front would switch this off.

/** What was put into a variable, in the order of the text. A value that comes later says nothing about a command above it. */
export class Values {
  constructor() { this.names = new Map(); this.size = 0; }
  set(name, at, value) {
    if (this.size >= MOST_NAMES) return;
    this.size++;
    if (!this.names.has(name)) this.names.set(name, []);
    this.names.get(name).push([at, value]);
  }
  /** The last value above this place, or the first one, for a function that is called further down. */
  get(name, at) {
    const all = this.names.get(name);
    if (!all) return undefined;
    let [low, high] = [0, all.length];
    while (low < high) { const mid = (low + high) >> 1; if (all[mid][0] < at) low = mid + 1; else high = mid; }
    return all[Math.max(0, low - 1)][1];
  }
  has(name) { return this.names.has(name); }
  delete(name) { this.names.delete(name); }
}

// Cyrillic and Greek letters that look Latin
const LOOKALIKE = new Map(Object.entries({
  а: 'a', в: 'b', с: 'c', ԁ: 'd', е: 'e', һ: 'h', і: 'i', ј: 'j', к: 'k', ӏ: 'l', м: 'm', п: 'n', о: 'o', р: 'p', ԛ: 'q',
  г: 'r', ѕ: 's', т: 't', ц: 'u', ѵ: 'v', ԝ: 'w', х: 'x', у: 'y', А: 'A', В: 'B', С: 'C', Е: 'E', Н: 'H', І: 'I', Ј: 'J',
  К: 'K', М: 'M', О: 'O', Р: 'P', Ѕ: 'S', Т: 'T', Х: 'X', У: 'Y', α: 'a', ε: 'e', ι: 'i', κ: 'k', ν: 'v', ο: 'o', ρ: 'p',
  τ: 't', υ: 'u', χ: 'x', Α: 'A', Β: 'B', Ε: 'E', Η: 'H', Ι: 'I', Κ: 'K', Μ: 'M', Ν: 'N', Ο: 'O', Ρ: 'P', Τ: 'T', Χ: 'X', ɡ: 'g', ı: 'i',
}));
const OTHER_ALPHABET = /[\u0261\u0131\u0370-\u052F]/;
const MIXED_WORD = /[A-Za-z\u0370-\u03FF\u0400-\u052F\u0261\u0131]{2,60}/g;

/** Only touches words that mix alphabets, so normal Russian or Greek stays as it is. */
export function foldLookalikes(text) {
  if (!OTHER_ALPHABET.test(text)) return text;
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

/** A line that begins with ``` and starts no code block, without these signs. */
function unfenced(line) {
  const [, before, code] = /^([ \t>]*)(?:`{3,}(?!`)([^`]+)(?=`{3}))?/.exec(line);
  if (code) return `${before}\`${code}\`${line.slice(line.indexOf(code) + code.length).replace(/^`+/, '')}`;
  return before + line.slice(before.length).replace(/^(?:(?:`{3,}|~{3,})[ \t>]*)+/, '');
}
const STARTS_FENCE = /^[ \t>]*(?:`{3,}|~{3,})[^\n]*/gm;
/** Leaves only the ``` that start or end a code block on GitHub, in the way that CODE and withoutFences look for them. */
export const settleFences = (text) => text.replace(STARTS_FENCE, (line) => {
  const [, before, mark, real, rest] = /^([ \t>]*)(`{3,}|~{3,})(\ue0fe?)(.*)$/s.exec(line);
  return real ? `${before.length < 13 ? before : before.includes('>') ? '>' : ''}${mark}${rest.slice(0, 100)}` : unfenced(line);
}).replaceAll(FENCE, '');

/** The text around the code blocks, and around ```code``` in a line. */
export const withoutFences = (text) => text.replace(/(^|\n)[ \t>]{0,12}(`{3,}|~{3,})[^\n]{0,200}\n[\s\S]*?(?:\n[ \t>]{0,12}\2|$)/g, '$1 ')
  .replace(/(?<!`)(`{3,})(?!`)[^\n]{1,2000}?(?<!`)\1(?!`)/g, ' ');

// a code block or `code`, with two groups, so split() gives text, code and fence in turns
const CODE = /((?:^|\n)[ \t>]{0,12}(`{3,}|~{3,})[^\n]{0,200}\n[\s\S]*?(?:\n[ \t>]{0,12}\2|$)|(?<![`\\])`[^`\n]{1,2000}`(?!`))/;
/** Changes only what stands in no code. */
export const outsideCode = (text, change) => text.split(CODE).map((part, i) => (i % 3 === 0 ? change(part) : i % 3 === 1 ? part : '')).join('');
const TAG = /<\/?[a-z][a-z0-9]{0,15}(?:\s(?:[^<>"']|"[^"<]{0,300}"|'[^'<]{0,300}'){0,500})?\/?>/gi;
// the same by the book, with an attribute of any length and a > or < in it
const WHOLE_TAG = /<[a-z][a-z0-9-]*(?:\s+[a-z_:][\w.:-]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)+\s*\/?>/gi;
const LINE_TAG = /^<\/?(?:blockquote|br|caption|center|dd|details|div|dl|dt|figcaption|figure|h[1-6]|hr|li|ol|p|pre|summary|table|tr|ul)\b/i;

/**
 * A command that goes on in the next line, with all the spaces in front of it, as one line. `run: |` in YAML is something else.
 * Behind a |, a $( and an iex ( the shell takes empty lines and remarks as well.
 */
export const oneLine = (text) => text.replace(/(?<!:[ \t]{0,3})\|[ \t]*(?:[`\\^]|#[^\n]*)?\n(?:[ \t]*(?:#[^\n]*|[`\\])?\n)*[ \t]*(?:>[ \t]{1,3})?(?=\S)/g, '| ')
  .replace(/([<$]\(|\b(?:iex|invoke-expression)[ \t]{0,3}\()[ \t]*(?:#[^\n]*|\\)?\n(?:[ \t]*(?:#[^\n]*|\\)?\n)*[ \t]*/gi, '$1\n')
  .replace(/[ \t][`\\^]\n(?:[ \t]*[`\\^]\n)*[ \t]*/g, ' ').replace(/(?<=\|)[ \t]{4,}/g, ' ');

/** Four spaces between two words mean the same as one, also to a shell, and most patterns look for up to three. */
export const narrow = (text) => text.replace(/(?<=\S)[ \t]{4,}(?=\S)/g, ' ');

const LONG = 100; // most patterns look over this much of a harmless text, and none of them over any length
const shortName = (name) => (name.length > LONG ? name.slice(0, 25) + name.slice(-25) : name);
/** A long word without its middle. The name of a file at its end stays the same wherever it stands. */
function shortWord(word) {
  const cut = Math.max(word.lastIndexOf('/'), word.lastIndexOf('\\')) + 1;
  return (cut > 60 ? `${word.slice(0, 60).replace(/[/\\]+$/, '')}${word[cut - 1]}` : word.slice(0, cut)) + shortName(word.slice(cut));
}
const LONG_CALL = /\b(?:curl|wget)(?:\.exe)?[ \t](?:[^\n|;&"'\\`()]|\\[^\n]|"(?:[^"\\\n]|\\[^\n])*"|'[^'\n]*')+/gi;
/** A long call of curl with nothing but its addresses and the file that it saves. */
function shortCall(call) {
  if (call.length < 300) return call;
  const words = call.match(/(?:[^\s"'\\]|\\[^\n]|"(?:[^"\\\n]|\\[^\n])*"|'[^'\n]*')+/g);
  const kept = words.filter((x, i) => i && (/^["']?https?:\/\//i.test(x) || /^(?:-\w{0,8}[oOdFTxK]\S*|--(?:output|data|form|upload-file|json|post|body|p\w{0,8}prox|pre|res|connect-to|sock|conf|doh|dns|int|un|abs)\S*|--remote-name|\d?>.*)$/s.test(x) || /^(?:-\w{0,8}[oOdFTxK]|--(?:output(?:-document)?|data[\w-]*|form|upload-file|json|[\w-]*prox\w*|res\w*|connect-to|sock[\w-]*|conf\w*|doh-url|dns-[\w-]+|int\w*|unix-[\w-]+|abs[\w-]+)|\d?>{1,2})$/.test(words[i - 1])));
  if (!kept.some((x) => /^["']?https?:/i.test(x))) kept.push(words.findLast((x, i) => i && x[0] !== '-' && /\w[.:][\w[]/.test(x) && !/^-\w?[HAbedo]$/.test(words[i - 1])) ?? words.at(-1));
  return `${words[0]} ${[...new Set(kept)].filter((x, i, all) => i < 6 || i > all.length - 7).join(' ')} `;
}
/**
 * A command without the length of its parts: a signed address, a header, one option many times. A shell takes words of any
 * length, and curl <700 letters> | sh is still a download that runs. For finding a command only, because the addresses are no longer whole.
 * `whole` gets what they were.
 */
export function brief(text, whole = new Map()) {
  if (!/[^\s"'<>|;&()`$]{100}|(["'])[^\n"']{100,}\1|(?:\s-{1,2}[\w-]{1,30}){8}|(?:\s-\w{1,3}\s{1,3}(?:"[^"\n]*"|'[^'\n]*')){4}|@\{[^}\n]{100}|\b(?:curl|wget)\b[^\n]{300}/i.test(text)) return text;
  return text
    // the page of a header says nothing about what is run
    .replace(/\s(?:-H|--header|-A|--user-agent|-b|--cookie|--referer|-headers|-useragent)[ \t=:]{1,3}(?:"(?:[^"\\\n$`]|\\[^\n])*"|'[^'\n]*'|@\{[^{}\n$]*\})(?=\s)/gi, ' ')
    .replace(/(["'])(?=[^\s"']{0,200}\s)[^\n"'$`|;<>(){}]{100,}\1/g, (all, quote) => (/:\/\//.test(all) ? all : `${quote}${all.slice(1, 9).trim()}${quote}`))
    .replace(/(["'])https?:\/\/[^\s"'<>|()`$]{100,}\1/gi, (all, quote) => all.slice(0, -1).replace(/[?#].*$/s, '?q') + quote)
    .replace(/https?:\/\/[^\s"'<>|;&()`$]{60,}/gi, (all) => { const x = shortWord(all.replace(/(?<=^https?:\/\/)[^/?#@]{60,}@/, 'a@').replace(/[?#].{60,}$/, '?q')); if (x !== all) whole.set(x, all); return x; })
    .replace(/[^\s"'<>|;&()`$=]{100,}/g, shortWord)
    .replace(/(?:\s-{1,2}[\w-]{1,30}(?=\s)){8,}/g, (all) => { const [last, ...rest] = all.trim().split(/\s+/).reverse(); return ` ${[...new Set(rest)].filter((x) => /^-\w*[oO]$|^--output|^-(?:e\w*|w\w*)$/.test(x)).slice(0, 4).join(' ')} ${last}`; })
    .replace(/(\s{1,3}[-/][\w-]{1,30})\1{3,}(?=\s)/g, '$1').replace(LONG_CALL, shortCall);
}

/** PowerShell takes the quotes and dashes of a word processor for the ones on the keyboard. */
export const plainSigns = (text) => text.replace(/[‘’‚‛]/g, "'").replace(/[“”„]/g, '"').replace(/(?<=\s)[–—―](?=[a-z])/gi, '-');

/** What the page shows once its HTML tags are gone. Code blocks and `code` show tags as they are. */
export function withoutTags(text) {
  if (!/<\/?[a-z]/i.test(text)) return text;
  return text.split(CODE)
    .map((part, i) => (i % 3 === 0 ? part
      // a <pre> is a code block, so keep its lines together. Stop at the next one, or many open ones take forever.
      .replace(/<pre(?:\s[^<>]*)?>((?:(?!<pre[\s>])[\s\S]){0,20000}?)<\/pre>/gi, (_, code) => `\n~~~\n${code.replace(STARTS_FENCE, unfenced)}\n~~~\n`)
      .replace(WHOLE_TAG, (tag) => (tag.length < 300 && !/[<>]/.test(tag.slice(1, -1)) ? tag : LINE_TAG.test(tag) ? '\n' : ''))
      .replace(TAG, (tag) => (LINE_TAG.test(tag) ? '\n' : '')) : i % 3 === 1 ? part : '')).join('');
}

/** i**r**m, **irm** and https\://... look like a plain command on the page. */
export function withoutMarks(text) {
  if (!/\\[!-/:-@[-`{-~]|[*~]\S|(?<!\w)_{1,3}[^\s_]/.test(text)) return text;
  return text.split(CODE).map((part, i) => (i % 3 === 0 ? part
    .replace(/(\*{1,3}|~{1,2})(?![\s*~])([^*~\n]{1,200})(?<!\s)\1/g, '$2')
    // a_b_c keeps its lines, and so does an address
    .replace(/https?:\/\/[^\s<>"'`]{1,4000}|(?<![\p{L}\p{N}_])(_{1,3})(?![\s_])([^_\n]{1,200})(?<!\s)\1(?![\p{L}\p{N}_])/gu, (all, mark, x) => (mark ? x : all))
    .replace(/\\([!-/:-@[-`{-~])/g, '$1').replace(STARTS_FENCE, unfenced) : i % 3 === 1 ? part : '')).join('');
}

// what cmd takes in front of a command without a word: , ; = ^ @ ( and "", another place for the output, call, an if, and one more cmd /c
const CMD_SKIPS = /(^|[\n&|])((?:[ \t,;=^@(]{1,200}|\d?[<>]{1,2}[ \t]{0,3}(?:&\d|[\w.%\\-]{1,60})[ \t]|""|call[ \t]|if[ \t]{1,3}(?:\/i[ \t]{1,3})?(?:not[ \t]{1,3})?[^\s=]{1,40}==[^\s=]{1,40}[ \t]|"?(?:cmd(?:\.exe)?|%comspec%)"?(?:[ \t]{0,3}\/[a-z](?::\w{1,8})?){0,4}[ \t]{0,3}\/[cr][ \t]{0,3}"?){1,20})/gi;
export function asCmd(text) {
  if (!/\bcmd\b|%comspec%|\.(?:bat|cmd|exe|ps1|vbs|js|hta|msi)\b|powershell|pwsh/i.test(text)) return text;
  // (fix.exe) on a line of its own names a file
  return text.replace(CMD_SKIPS, (all, sign, skipped) => (/^[\s(]*$/.test(skipped) && (skipped.trim() === '' || !/[&|]/.test(sign)) ? all : `${sign} `));
}

// and a shell: ! ( {, another place for the output, A=1, a variable that is empty, if and for, nice and time. A > with a space behind it can be a quote.
const SH_SKIPS = new RegExp(`(^|[\\n&|;])((?:${[
  '[ \\t]{1,200}', '[({!](?=[ \\t(\\w./$])', '""|\'\'', '\\$(?:\\w{1,20}|\\{\\w{1,20}\\})[ \\t](?=[\\w./])', '(?:\\$\\([ \\t]{0,3}(?::|true)[ \\t]{0,3}\\)|`(?::|true)`)',
  '(?:&|\\d)?[<>]{1,3}[|&]?(?:[ \\t]{0,3}/dev/\\w{1,20}|[^\\s<>|;&()]{1,60})[ \\t]', '[A-Za-z_]\\w{0,30}=(?:"[^"\\n]{0,120}"|\'[^\'\\n]{0,120}\'|[^\\s;&|()<>"\'`]{0,120})[ \\t]',
  '(?:if|while|until)[ \\t](?![^;|\\n]{0,40}(?:sh|python|perl|ruby|node|osascript|curl|wget|nc|\\./))[^;|\\n]{1,40};\\s{0,3}(?:then|do)\\b', 'for[ \\t]{1,3}\\w{1,20}[ \\t]{1,3}in[ \\t][^;|\\n]{0,60};\\s{0,3}do\\b', 'case[ \\t]{1,3}[^\\s;|]{1,40}[ \\t]{1,3}in[ \\t]{1,3}[^)\\n;|]{1,30}\\)', '(?::|true)[ \\t]{0,3};',
  '(?:if|while|until|then|do|else|elif|coproc|eval|builtin|(?:sudo|nice|ionice|timeout|stdbuf|nohup|setsid|exec|command|time|env)(?:[ \\t]{1,3}(?:-{1,2}[\\w-]{1,20}|\\d{1,5}[smhd]?)){0,4})[ \\t]',
].join('|')}){1,20})(?!\\w{1,20}=)`, 'g');
export const asShell = (text) => (/\b(?:ba|z|da|k|a)?sh\b|python|perl|ruby|node|osascript|chmod|<\(/.test(text) ? bareShell(text) : text);
export function bareShell(text) {
  return text.replace(SH_SKIPS, (all, sign, skipped) => (skipped.trim() ? `${sign} ` : all));
}

// > [!TIP] in the first line of a quote that is not empty makes a coloured box of it, also with a \ or an entity in it or a <br> behind it
const ALERT = /^\s*\[!(?:note|tip|important|warning|caution)\]\s*$/i;
const isAlert = (line) => ALERT.test(line) || (/[\\&<]/.test(line) && ALERT.test(decodeEntities(line).replace(TAG, '').replace(/\\(?=[[\]!])/g, '')));
/** The author's own words stand in such a box, and nobody is quoted. */
export function openAlerts(text) {
  if (!/^ {0,3}>[^\n]{0,60}(?:note|tip|important|warning|caution|&#)/im.test(text)) return text;
  let state = ''; // '' for no quote, 'box', or 'quote'
  return text.split('\n').map((line) => {
    const marked = /^ {0,3}>/.test(line);
    if (!marked) {
      if (!line.trim()) state = '';
      return line;
    }
    const inside = line.replace(/^ {0,3}>[ \t]?/, '');
    if (!state && inside.trim()) {
      state = isAlert(inside) ? 'box' : 'quote';
      if (state === 'box') return '';
    }
    return state === 'box' ? inside : line;
  }).join('\n');
}

/** The words of a sentence as the page shows them: it **works** now, f<b></b>ixed, [it helped](https://...) */
export function asShown(text) {
  if (!/[*~_\\<]|\]\(|[ \t]\n/.test(text)) return text;
  return withoutTags(text).split(CODE).map((part, i) => (i % 3 === 0 ? part
    .replace(/\[([^[\]\n]{1,200})\]\((?:https?:|\/|#)[^\s()]{0,400}(?:[ \t]{1,3}"[^"\n]{0,100}")?\)/g, '$1')
    .replace(/(?<=\S)(?:\*{1,3}|~{1,2})|(?:\*{1,3}|~{1,2})(?=\S)|(?<![\p{L}\p{N}_])_{1,3}(?=[^\s_])|(?<=[^\s_])_{1,3}(?![\p{L}\p{N}_])/gu, '')
    .replace(/(?:\\|[ \t]{1,20})(?=\n)/g, '').replace(/\\([!-/:-@[-`{-~])/g, '$1') : i % 3 === 1 ? part : '')).join('');
}

/**
 * **pass**word: <b>1234</b> without what makes it bold, for the rules that look at words next to an address. The addresses stay as they are,
 * and so does code.
 */
export function withoutStyle(text) {
  if (!/[*_~\\]|<\/?[a-z]/i.test(text)) return text;
  return withoutTags(text).split(CODE).map((part, i) => (i % 3 === 0 ? part
    .replace(/https?:\/\/[^\s<>()[\]"'`*~]{1,4000}|(?<=\S)(?:\*{1,3}|~{1,2})|(?:\*{1,3}|~{1,2})(?=\S)|(?<![\p{L}\p{N}_])_{1,3}(?=[^\s_])|(?<=[^\s_])_{1,3}(?![\p{L}\p{N}_])/gu, (x) => (x[0] === 'h' ? x : ''))
    .replace(/\\([!-/:-@[-`{-~])/g, '$1') : i % 3 === 1 ? part : '')).join('');
}

// An attribute as long as it likes, and the other places on a page that hold words nobody sees
const ANY_TAG = /<[a-z][a-z0-9-]{0,30}(?=[\s/])(?:[^<>"']|"[^"]{0,20000}"|'[^']{0,20000}'){0,2000}>/gi;
const UNSEEN_PARTS = [
  /<\?[\s\S]*?(?:\?>|$)|<!\[CDATA\[[\s\S]*?(?:\]\]>|$)|<![a-z][^>]*>?|<(rp|video)(?:\s[^<>]{0,300})?>[^<]{0,20000}<\/\1>/gi,
  /!\[[^\]\n]{0,2000}\](?:\((?:[^()\n]|\([^()\n]{0,200}\)){0,4000}\)|\[[^\]\n]{0,300}\])?/g, // the words for an image
  /\$\$?(?=[^$\n]{0,2000}\\[a-z]*(?:phantom|color|tiny)\b)[^$\n]{1,2000}\$\$?/gi, // formulas can be empty or white
  /^[ \t>]{0,12}\[(?!\^)[^\]\n]{1,1000}\]:[ \t]{0,20}(?:\n[ \t]{0,20})?\S{1,2000}(?:[ \t]{0,20}\n?[ \t]{0,20}(?:"[^"]{0,2000}"|'[^']{0,2000}'|\([^()]{0,2000}\)))?[ \t]{0,20}$/gm,
];
const LINK_TITLE = /(\]\([ \t]{0,9}<?(?:[^\s()<>]|\([^\s()]{0,200}\)){0,2000}>?)[ \t\n]{1,9}(?:"[^"]{0,60000}"|'[^']{0,60000}'|\([^()]{0,60000}\))[ \t]{0,9}\)/g;
/** Without the long texts that only show when the mouse stands still on a link, or when an image does not load. They keep two words apart. */
export const withoutTitles = (text) => (/\]\([^\n]{100}/.test(text) || /!\[[^\]\n]{100}/.test(text) ? text.split(CODE).map((part, i) => (i % 3 === 0 ? part
  .replace(LINK_TITLE, (all, link) => (all.length - link.length > 100 ? `${link})` : all)).replace(/!\[[^[\]\n]{100,}\]\([^()\s]{1,4000}(?:[ \t]{1,9}"[^"\n]{0,2000}")?\)/g, ' ') : i % 3 === 1 ? part : '')).join('') : text);
const FOOTNOTE = /^ {0,3}(\[\^[^\]\s]{1,100}\]):[^\n]*(?:\n(?:[ \t]{2,}[^\n]*|[^\S\n]*(?=\n[ \t]{4})|(?![ \t]*[[#>*+-])[^\n]*\S[^\n]*))*/gm;

/**
 * Only what a reader has in front of his eyes. A warning or a question makes rsGuard hold back, and one that stands in the title of a
 * link, in the words for an image or in a footnote that nothing points to has warned nobody.
 */
export const inSight = (text) => asShown(withoutUnseen(text));

export function withoutUnseen(text) {
  if (!/[<[$]/.test(text)) return text;
  const named = {};
  for (const [name] of text.matchAll(/\[\^[^\]\s]{1,100}\]/g)) named[name] = (named[name] ?? 0) + 1;
  const parts = text.split(CODE).map((part, i) => {
    if (i % 3) return i % 3 === 1 ? part : '';
    for (const re of UNSEEN_PARTS) part = part.replace(re, ' ');
    return part.replace(LINK_TITLE, '$1)').replace(FOOTNOTE, (all, name) => (named[name] > 1 ? all : ' '))
      .replace(ANY_TAG, (tag) => (tag.length < 300 ? tag : ' '));
  });
  return parts.join('');
}

/** The page before anybody opens a <details>, of which only the summary shows. */
export function withoutFolded(text) {
  let out = text;
  for (let i = 0, last; i < 9 && last !== out; i++) { // the inner ones first
    out = (last = out).replace(/<details(?:(?!\sopen\b)[^<>"']|"[^"]{0,2000}"|'[^']{0,2000}'){0,4000}>((?:(?!<\/?details\b)[\s\S]){0,60000})<\/details>/gi,
      (_, inside) => `\n${/<summary(?:\s[^<>]{0,300})?>([\s\S]{0,2000}?)<\/summary>/i.exec(inside)?.[1] ?? ''}\n`);
  }
  return out;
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
    // GitHub makes a link of these as well
    .replace(/(^|[\s*_~(])(?=www\.[\p{L}\p{N}_-]{1,63}\.?[\p{L}\p{N}])/gmu, '$1http://')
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
  // bytes.fromhex("63..."), a commit is no text
  if (/fromhex|unhexlify|["']hex["']|\bpack\s{0,3}\(/i.test(text)) for (const m of text.matchAll(/(?:[0-9a-f]{2}){12,5000}/gi)) {
    if (size >= limit) break;
    const s = m[0].replace(/../g, (x) => String.fromCharCode(parseInt(x, 16)));
    if (!/[^\x20-\x7e\n\r\t]/.test(s)) { out.push(s); size += s.length; }
  }
  return out;
}

const STR = `'([^'\\n]{0,400})'|"([^"\\n$]{0,400})"`;
const joinList = (list, sep) => [...list.matchAll(new RegExp(STR, 'g'))].map((m) => m[1] ?? m[2]).join(sep);

// 'mQshta' -replace 'Q', 'm]]shta'.Replace(']]', '') and ('mQshta' -split 'Q') -join ''
const [TEXT, PART, NEW] = ['1,400', '1,20', '0,20'].map((n) => `(?:'([^'\\n]{${n}})'|"([^"\\n$]{${n}})")`);
const SWAP = new RegExp(`${TEXT}\\s{0,3}(?:(\\.)replace\\(|-(c)?i?replace)\\s{0,3}${PART}(?:\\s{0,3},\\s{0,3}${NEW})?(?:\\s{0,3}\\))?`, 'gi');
const SPLIT = new RegExp(`${TEXT}\\s{0,3}(?:-[ci]?split\\s{0,3}${PART}|\\.split\\(\\s{0,3}${PART}\\s{0,3}\\))\\s{0,3}\\)?\\s{0,3}-join\\s{0,3}(?:''|"")`, 'gi');
/** The operator takes a pattern and no notice of capitals, the method neither. Only simple patterns, or a post could make this slow. */
function swap(text, what, by, method, cased) {
  if (method) return text.split(what).join(by);
  const source = /^(?:\\[dDsSwW]|\[(?:[a-z\d]-[a-z\d]|[^\]\\^\n-]){1,20}\])\+?$/i.test(what) ? what : what.split(/(?<!\\)\|/).map((x) => x.replace(/\\(?=\W)/g, '').replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&')).join('|');
  try { return text.replace(new RegExp(source, cased ? 'g' : 'gi'), () => by); } catch { return text; }
}

// what cmd puts in for these on nearly every computer, so that %ComSpec:~-7,3% is cmd
const WINDOWS = Object.entries({ comspec: 'C:\\WINDOWS\\system32\\cmd.exe', systemroot: 'C:\\WINDOWS', windir: 'C:\\WINDOWS', systemdrive: 'C:', programfiles: 'C:\\Program Files', programdata: 'C:\\ProgramData', allusersprofile: 'C:\\ProgramData', public: 'C:\\Users\\Public', os: 'Windows_NT', pathext: '.COM;.EXE;.BAT;.CMD;.VBS;.VBE;.JS;.JSE;.WSF;.WSH;.MSC' });
const WINDOWS_VALUES = Object.fromEntries(WINDOWS);
const CMD_USE = '([%!])(\\w{1,30})(?::(?:~(-?\\d{1,3})(?:,(-?\\d{1,3}))?|([^=\\n%!]{1,20})=([^\\n%!]{0,20})))?';
const CMD_VARIABLE = new RegExp(`(\\bset\\s{1,3}(/p\\s{1,3})?"?(\\w{1,30})=)([^&|"\\n]{0,200})|${CMD_USE}\\5`, 'gi');
export const HAS_VARIABLE = new RegExp(`${CMD_USE}\\1`);
const CMD_PROGRAM = /^(?:curl|cmd|powershell|pwsh|mshta|msiexec|regsvr32|rundll32|wscript|cscript|certutil|bitsadmin|finger|ssh|pcalua|conhost|forfiles|wmic|start|call)(?:\.exe)?$/i;

/** `set a=pow&set b=ershell&!a!!b!`, %a:~2,4% and %a:x=y%, in the order in which cmd reads them */
function expandCmd(t) {
  if (!HAS_VARIABLE.test(t)) return t;
  const vars = new Map(WINDOWS);
  let room = FOLD_LIMIT;
  const value = (all, name, from, count, old, by) => {
    name = name.toLowerCase();
    let v = vars.get(name);
    if (from === undefined && old === undefined && v === WINDOWS_VALUES[name]) return name === 'comspec' ? 'cmd.exe' : all;
    if (v === undefined || (room -= v.length) < 0) return all;
    if (old !== undefined) return v.replace(new RegExp(old.replace(/[^\w\s]/g, '\\$&'), 'gi'), () => by);
    if (from === undefined) return v;
    const start = from < 0 ? Math.max(0, v.length + Number(from)) : Number(from);
    return v.slice(start, count === undefined ? undefined : count < 0 ? Number(count) : start + Number(count));
  };
  return t.replace(CMD_VARIABLE, (all, head, asks, name, text, _, ...use) => {
    if (!head) return value(all, ...use);
    const v = text.replace(new RegExp(`${CMD_USE}\\1`, 'g'), (x, _sign, ...u) => value(x, ...u));
    if (asks || !v) vars.delete(name.toLowerCase()); // what set /p reads is not in the text
    else if (vars.size < MOST_NAMES) vars.set(name.toLowerCase(), v.trimEnd());
    return head + v;
  });
}

/** cu"rl" and cu%nothing%rl are curl to cmd, and so is %i in: for %i in (curl) do %i x.example */
function shapeCmd(t) {
  if (!/["%]/.test(t)) return t;
  return t.replace(/\bfor\s{1,3}(%{1,2}[a-z])\s{1,3}in(?:\s{0,3}\(\s{0,3}([^()\n]{1,8000}?)\s{0,3}\)|\s{0,4}("[^"\n]{1,100}"))\s{0,4}do\s{1,3}([^\n]{1,600})/gi, (all, name, list, one, body) => {
    let items = one ? [one] : list.split(/[\s,;]+/);
    // of a long list only the programs, each of them once
    if (items.length > 5) items = [...new Set(items.map((x) => x.replace(/["^]|\.exe\b/gi, '').toLowerCase()).filter((x) => CMD_PROGRAM.test(x)))];
    return !items.length || !body.includes(name) ? all : items.map((x) => body.replaceAll(name, () => x.replace(/^"(.*)"$/, '$1'))).join('\n');
  }).replace(/(?<=\b[a-z]{1,10})%\w{1,20}%(?=[a-z\d]{1,10}\b)/gi, (all, at) => {
    const word = /[a-z\d]*$/i.exec(t.slice(Math.max(0, at - 12), at))[0] + /^[a-z\d]*/i.exec(t.slice(at + all.length, at + all.length + 12))[0];
    return CMD_PROGRAM.test(word) ? '' : all;
  }).replace(/(?<=^|[\s&|(@;'`])(?=[\w.]{0,14}")[\w."]{3,30}(?=[\s<>|&/)]|$)/gm, (all, at) => {
    const word = all.replaceAll('"', '');
    if (!CMD_PROGRAM.test(word) || (/^"[^"]*"$/.test(all) && !/(?:^|[\n&|(@'`])\s{0,3}$/.test(t.slice(Math.max(0, at - 4), at)))) return all;
    return all[0] === '"' && (all.length - word.length) % 2 && !/[|&]\s{0,3}$/.test(t.slice(Math.max(0, at - 4), at)) ? `"${word}` : word;
  });
}

const PS_WORD = /\b(?:irm|iwr|iex|invoke-\w|new-object|download(?:string|file|data)|powershell|pwsh|scriptblock|webclient|httpclient|webrequest)/i;
const PS_ARGS = /\b(irm|iwr|invoke-restmethod|invoke-webrequest)(?=\s)((?:"[^"\n]{0,400}"|'[^'\n]{0,400}'|@\{[^}\n]{0,300}\}|&(?!&)|[^\n;|&"']){1,600})/gi;
// -Method Get, -Headers @{a='b'}. A value that is worked out on the spot stays where it is.
const PS_OPTION = /\s-([a-z]{1,40})(?:(?::\s{0,3}|\s{1,5})((?!-[a-z])(?:"(?:[^"\n$]|\$(?!\()){0,400}"|'[^'\n]{0,400}'|@\{[^}\n$(]{0,300}\}|\$\w[\w./\\:-]{0,200}|[^\s"'()@$;|}]{1,300})))?(?=[\s;|)}]|$)/gi;
const PS_OPERATOR = /^(?:f|[ci]?(?:join|replace|split|match|like|eq|ne|gt|lt|ge|le)|as|is|and|or|not|xor|b(?:and|or|xor|not)|sh[lr])$/i;
const PS_SWITCH = /^(?:use[bd]\w*|skip\w+|disablek\w*|nop\w*|verb\w*|debug|allow\w+|passt\w*|pres\w+|resume)$/i;

/** Signs that mean the same to PowerShell: & 'irm', .'DownloadString'(...), names from Set-Alias, and options that say nothing about the address. */
function shapePowerShell(t) {
  t = t.replace(/<#[^\n]{0,300}?#>/g, ' ').replace(/(?<=[\s)])(?:[\d*]>&1|[\d*]>{1,2}\s{0,3}\$null)(?=[\s;|)}]|$)/gi, ' ')
    .replace(/(?<=[\w)\]}"']\.|::)(["'])([a-z]{3,30})\1(?=\s{0,3}["'(])/gi, '$2')
    .replace(/\bmicrosoft\.powershell\.utility\\(?=\w)/gi, '')
    .replace(/(?<=^|[\s;|&({="'])[&.]\s{0,3}(?:(["'])([a-z]{1,30}(?:-[a-z]{1,30})?)\1|\(\s{0,3}(?:gcm|gal|get-command|get-alias)\s{1,3}["']?([\w-]{1,30})["']?\s{0,3}\))(?=[\s(;|)}]|$)/gim, (_, q, a, b) => a ?? b);
  const names = new Values();
  for (const m of t.matchAll(/\b(?:sal|nal|set-alias|new-alias)\s{1,3}(?:-n\w{0,3}\s{1,3})?["']?([\w-]{1,30})["']?\s{1,3}(?:-v\w{0,4}\s{1,3})?["']?(irm|iwr|iex|curl|wget|invoke-(?:restmethod|webrequest|expression))\b/gi)) names.set(m[1].toLowerCase(), m.index, m[2]);
  if (names.size) t = t.replace(/(?<=(?:^|[;|&({=])\s{0,5})[\w-]{1,30}(?=[\s("';|)}]|$)/gm, (word, at) => names.get(word.toLowerCase(), at) ?? word);
  // fix'.'example and fix`.example are one word
  return t.replace(PS_ARGS, (_, name, rest) => name + rest.replace(/`(?=[\w./:?#&-])/g, '').replace(/(?<=\s[\w./:-]{1,80})(["'])([\w./:-]{1,60})\1(?=[\w./:-])/g, '$2').replace(PS_OPTION, (all, flag, value) => {
    if (PS_OPERATOR.test(flag)) return all;
    if (/^(?:ur?i?|o(?:u(?:t(?:f\w*)?)?)?)$/i.test(flag)) return ` -${flag} ${value ?? ''}`;
    return PS_SWITCH.test(flag) && value && !/^\$(?:true|false)$/i.test(value) ? ` ${value}` : ' ';
  }).replace(/[ \t]{2,}/g, ' '));
}

const SHELL_WORD = /^(?:curl|wget|(?:ba|z|da|k)?sh|eval|source|sudo|chmod|base64|python3?|perl|osascript|iex|irm|iwr|mshta)$/i;
const SH = '(?:ba|z|da|k)?sh';
// Longer ways to say sh <(...), sh -c "...", eval "$(...)", x=$(...) or a | sh. Each pair is the longer one and what it becomes.
const LONGER = [
  ['(?<![\\w.-])(?:busybox|exec|command)[ \\t]{1,3}(?=(?:ba|z|da|k)?sh\\b(?!\\s{0,3}[=:(]))', ''],
  // bash -x <(...) and bash -ec "..."; -n only looks for mistakes
  [`\\b(${SH})(?:\\s{1,3}(?:[-+](?![a-z]{0,5}[nc]\\b)[a-z]{1,6}|[-+]o\\s{1,3}\\w{1,12}|--(?:login|noprofile|norc|posix|verbose))){1,4}(?=\\s{1,3}(?:-[abe-mo-z]{0,5}c\\s|<<<|[<=]\\(|<\\s{1,3}<\\())`, '$1'],
  [`\\b(${SH}\\s{1,3})-[abe-mo-z]{1,5}c(?=\\s{1,3}["'$\`])`, '$1-c'],
  // source /dev/stdin < <(...), bash /dev/fd/3 3< <(...), bash < <(...)
  [`(?:\\bsource|(?<=^|[\\s;&|({"'\`])\\.|\\b${SH})\\s{1,3}(?:/dev/(?:stdin|fd/\\d{1,2})\\s{0,3})?(?:\\d{0,2}<\\s{1,3}(?=<\\()|(?<=/\\S{5,10}\\s{0,3})(?=<<<))`, 'bash '],
  ['\\btrap\\s{1,3}(?:--\\s{1,3})?(?=["\'\\\\]{0,6}(?:\\$\\(|`))', 'eval '],
  ['\\bread\\s{1,3}(?:-(?:\\w{1,4})(?:\\s{1,3}(?:[\'\\\\]{2,8}|""|\\$\'\\\\(?:0|x00)\'|\\d{1,6}))?\\s{1,3}){0,4}(\\w{1,20})\\s{0,3}<\\s{0,3}(?:<\\(|<<\\s{0,3}"?\\$\\()', '$1=$$('],
  ['\\b(?:mapfile|readarray)\\s{1,3}(?:-\\w{1,3}(?:\\s{1,3}(?:\'\'|""))?\\s{1,3}){0,3}(\\w{1,20})\\s{0,3}<\\s{0,3}<\\(', '$1=$$('],
  ['\\bprintf\\s{1,3}-v\\s{1,3}(\\w{1,20})\\s{1,3}["\'\\\\]{0,6}%[sb](?:\\\\n)?["\'\\\\]{0,6}\\s{1,3}(?=["\'\\\\]{0,6}\\$\\()', '$1='],
  // a | xargs -0 sh -c, and the address of a download from a pipe
  [`\\|\\s{0,3}(?:sudo\\s{1,3})?xargs\\s{1,3}(?:-\\S{1,12}\\s{1,3}(?:['"]\\S{1,3}['"]\\s{1,3})?){0,4}${SH}\\s{1,3}-c(?:\\s{0,3}(["']?)(?:\\{\\}|%|\\$0)\\1(?!\\w)|(?=["'\\\\]|(?:\\s{1,3}[-+]{1,2}\\w{0,4}){0,3}\\s{0,3}(?:$|[\\n;)}&\`#|<>]|\\d[<>])))`, '| sh '],
  ['\\b(?:echo|printf)\\s{1,3}(["\']?)([\\w:./?=&%-]{4,300})\\1\\s{0,3}\\|\\s{0,3}xargs\\s{1,3}(?:-\\S{1,6}\\s{1,3}){0,3}((?:curl|wget)\\b[^\\n|;&]{0,200})', '$3 $2 '],
  ['\\bxargs\\s{1,3}(?:-\\S{1,6}\\s{1,3}){0,3}((?:curl|wget)\\b[^\\n|;&<]{0,200})<<<\\s{0,3}(?=["\']?[\\w$])', '$1 '],
].map(([from, to]) => [new RegExp(from, 'gim'), to]);
const EACH_LINE = new RegExp(`\\bwhile\\s{1,3}(?:IFS=\\S{0,4}\\s{1,3})?read\\s{1,3}(?:-\\w{1,2}\\s{1,3}){0,3}(\\w{1,20})\\s{0,3}[;\\n]\\s{0,8}do\\s{1,8}(?:eval|${SH}\\s{0,3}(?:-c|<<<))\\s{0,3}[\\\\"']{0,4}\\$\\{?\\1\\}?[\\\\"']{0,4}\\s{0,3}[;\\n]?\\s{0,8}done\\b(?:\\s{0,3}<\\s{0,3}(?=<))?`, 'gi');
const FUNCTION = /(?:\bfunction\s{1,3}(\w{1,20})\s{0,3}(?:\(\s{0,3}\))?|(?<![\w$.])(\w{1,20})\s{0,3}\(\s{0,3}\))\s{0,3}\{\s{1,8}((?:[^{}]|\$\{[\w@*]{1,20}\}){0,200}\b(?:curl|wget)\b(?:[^{}]|\$\{[\w@*]{1,20}\}){0,300}?)[\s;]{0,8}\}/gi;
const ALIAS = /\balias\s{1,3}(\w{1,20})=(["']?)((?:\/[\w/]{1,20}\/)?(?:curl|wget|(?:ba|z|da|k)?sh)\b(?:(?<=["'][^"'\n]{0,60})[^"'\n]{0,80})?)\2/gi;
const WITHOUT = /\b(?:echo|printf)\s{1,3}(?:-\w\s{1,3}|["']?%s(?:\\n)?["']?\s{1,3})?(?:'((?:[^']|'\\''){1,3000})'|"([^"\n$`]{1,3000})")\s{0,3}\|\s{0,3}(?:tr\s{1,3}-d\s{1,3}(["']?)([^\s"'|]{1,30})\3|sed\s{1,3}(?:-e\s{1,3})?(["']?)s([/|#,])([^\n"']{1,20}?)\6([^\n"']{0,20}?)\6g?\5)(?=\s{0,3}[|)`]|\s{0,3}$)/gim;
const VALUE = /(?<![\w$:-])(\w{1,20})=(?:'((?:[^']|'\\''){1,3000})'|"([^"\n$`]{1,3000})"|([\w.:/-]{1,200})(?=[\s;&)]|$))/g;
const VALUE_PART = /\$\{(\w{1,20})(?:\/\/\\?([^\s/}]{1,10})(?:\/([^}\n]{0,10}))?|:(\d{1,3})(?::(\d{1,3}))?)\}/g;

const CLASSES = { digit: '0-9', lower: 'a-z', upper: 'A-Z', alpha: 'a-zA-Z', punct: '!-/:-@[-`{-~' };
/** The text without the signs that tr -d takes out: '~', '0-9' or '[:punct:]' */
const without = (text, signs) => {
  const list = signs.replace(/\[:(\w{5}):\]/g, (all, name) => CLASSES[name] ?? all).replace(/\\(?=\W)/g, '');
  try { return text.replace(new RegExp(`[${list.replace(/[\]\\^]/g, '\\$&')}]`, 'g'), ''); } catch { return text; }
};

/** Other ways to write what a shell runs, in the form that the rules know. */
function shorter(t) {
  if (/[|<]|\btrap\s|\s-\w{0,5}c\s|\bprintf\s{1,3}-v/im.test(t)) {
    for (const [from, to] of LONGER) t = t.replace(from, to);
    if (/\bread\s/i.test(t)) t = t.replace(EACH_LINE, 'sh ');
  }
  if (/\)\s{0,3}\{|\bfunction\s/i.test(t)) {
    const count = new Map();
    for (const [word] of t.matchAll(/\w{1,20}/g)) count.set(word, (count.get(word) ?? 0) + 1);
    const used = (name) => count.get(name) > 1;
    const bodies = new Values();
    for (const m of t.matchAll(FUNCTION)) if (used(m[1] ?? m[2]) && !new RegExp(`\\b${m[1] ?? m[2]}\\b`).test(m[3])) bodies.set(m[1] ?? m[2], m.index, m[3]);
    if (bodies.size) {
      const name = `(?:${[...bodies.names.keys()].join('|')})\\b`;
      t = t.replace(new RegExp(`(\\$\\(|<\\(|\`|(?:^|[;&\\n{]|\\b(?:do|then))\\s{0,3}(?=${name}[^\\n;&]{0,300}[|>]))\\s{0,3}(${name})((?:[ \\t]{1,3}[^\\s;&|<>()\`]{1,300}){0,3})(?=\\s{0,3}(?:[|)\`>]))`, 'g'), (_, before, called, args, at) => {
        const words = args.trim().split(/\s+/);
        return before + bodies.get(called, at).replace(/["']?\$(?:\{([1-3@*])\}|([1-3@*]))["']?/g, (_all, x, y) => (/[@*]/.test(x ?? y) ? args : words[(x ?? y) - 1] ?? ''));
      });
    }
  }
  if (/\balias\s/i.test(t)) {
    const reals = new Values();
    for (const m of t.matchAll(ALIAS)) if (!new RegExp(`\\b${m[1]}\\b`, 'i').test(m[3])) reals.set(m[1], m.index, m[3]);
    t = t.replace(/(?<=(?:^|[;&|\n({`])\s{0,3})\w{1,20}(?=\s|$)/gm, (name, at) => reals.get(name, at) ?? name);
  }
  // echo 'cQuQrl' | tr -d Q
  if (/\|\s{0,3}(?:tr|sed)\s/.test(t)) t = t.replace(WITHOUT, (_, a, b, _q, gone, _r, _s, what, by) => {
    const text = a?.replaceAll("'\\''", "'") ?? b;
    return `echo '${gone === undefined ? swap(text, what, by, false, true).slice(0, 3000) : without(text, gone)}'`;
  });
  if (/\$\{\w{1,20}(?:\/\/|:\d)/.test(t)) {
    const vars = new Values();
    for (const { index, 1: name, 2: a, 3: b, 4: c } of t.matchAll(VALUE)) vars.set(name, index, a?.replaceAll("'\\''", "'") ?? b ?? c);
    let room = FOLD_LIMIT;
    t = t.replace(VALUE_PART, (all, name, what, by, from, count, at) => {
      const v = vars.get(name, at);
      if (v === undefined || (room -= v.length) < 0) return all;
      return what === undefined ? v.slice(Number(from), count === undefined ? undefined : Number(from) + Number(count)) : v.split(what).join(by ?? '');
    });
  }
  return t;
}
/** What a shell puts together before it looks for a program: 'cu'rl, $(printf cu)rl, and $a$b after a=cu;b=rl */
function shapeShell(t) {
  if (/\$\(\s{0,3}(?:echo|printf)\s/.test(t)) t = t.replace(/\$\(\s{0,3}(?:echo|printf)\s{1,3}(["']?)([\w.:/-]{1,60})\1\s{0,3}\)/g, '$2');
  if (/(?:`|\$\()\s{0,3}(?:echo|printf|which|command|type)\s/.test(t)) t = t.replace(/(?:\\?`|\$\()\s{0,3}(?:echo|printf|which|(?:command|type)\s{1,3}-[vp])\s{1,3}(["']?)((?:\/[\w/]{1,20}\/(?:env\s{1,3})?|env\s{1,3})?([a-z\d]{2,10})(?:\s{1,3}-[a-z]{1,5})?)\1\s{0,3}(?:\\?`|\))/g, (all, _, whole, word) => (SHELL_WORD.test(word) ? whole : all));
  t = shorter(t);
  t = t.replace(/(?<![\w"'.\\-])(?=[a-z\d]{0,8}["'])(?:[a-z\d]{1,8}|"[a-z\d]{1,8}"|'[a-z\d]{1,8}'){2,4}(?![\w"'])/gi, (all) => { const word = all.replace(/["']/g, ''); return SHELL_WORD.test(word) ? word : all; });
  if (!/(?<![\w$])\w{1,20}\+?=["']?[a-z]/i.test(t) || !/\$\{?[a-z_]/i.test(t)) return t;
  const vars = new Values();
  for (const m of t.matchAll(/(?<![\w$:-])(\w{1,20})(\+?)=(["']?)([a-z\d]{1,12})\3(?=[\s;&)]|$)/gi)) vars.set(m[1], m.index, m[2] ? `${vars.get(m[1], m.index) ?? ''}${m[4]}`.slice(0, 12) : m[4]);
  return vars.size ? t.replace(/(?<![\w$\\/.:=-])(?:(?:\$\w{1,20}|\$\{\w{1,20}\}|[a-z\d]{1,8}(?=\$))){1,4}(?:(?<=\})[a-z\d]{1,8})?(?![\w=])/gi, (all, at) => {
    const word = all.replace(/\$\{?(\w{1,20})\}?/g, (_, name) => vars.get(name, at) ?? '$');
    return SHELL_WORD.test(word) ? word : all;
  }) : t;
}

/** `limit` is where the first piece of a long text ends at the latest. */
export function unfold(input, limit = FOLD_LIMIT) {
  if (input.length > FOLD_LIMIT) {
    // piece by piece, or a long harmless text in front would switch this off
    const cut = input.lastIndexOf('\n', limit);
    const at = cut > limit / 2 ? cut : limit;
    return unfold(input.slice(0, at)) + unfold(input.slice(at));
  }
  let t = input
    // what a shell reads as a space, {curl,-s,x.example} for the same reason, and curl>a x.example
    .replace(/\$\{IFS\}|\$IFS(?:\$\d|\b|(?=[a-z]))/g, ' ')
    .replace(/\{((?:[^\s{},]{0,60}\/)?(?:curl|wget|(?:ba|z)?sh)),([^\s{}]{1,400})\}/gi, (_, a, b) => `${a} ${b.replaceAll(',', ' ')}`)
    .replace(/\b(curl|wget)(?=\d?[<>])/gi, '$1 ')
    // c\url and s\h
    .replace(/(?<![\w\\/.:-])[a-z0-9]{0,8}(?:\\[a-z0-9]{1,8}){1,8}(?![\w\\/.:-])/gi, (all) => { const word = all.replaceAll('\\', ''); return SHELL_WORD.test(word) ? word : all; });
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
      .replace(SWAP, (_, a, b, method, cased, c, d, e, f) => `'${swap(a ?? b, c ?? d, e ?? f ?? '', method, cased).slice(0, 400)}'`)
      .replace(SPLIT, (_, a, b, c, d, e, f) => `'${(c === undefined && d === undefined ? (a ?? b).split(e ?? f) : swap(a ?? b, c ?? d, '\0').split('\0')).join('')}'`)
      .replace(/(?:'([^'\n]{1,400})'|"([^"\n$]{1,400})")\.trim(?:end|start)?\(\s{0,3}['"]([^'"\n]{1,20})['"]\s{0,3}\)/gi, (_, a, b, ends) => { const l = [...(a ?? b)]; while (ends.includes(l.at(-1) ?? 0)) l.pop(); while (ends.includes(l[0] ?? 0)) l.shift(); return `'${l.join('')}'`; })
      .replace(/'([^'\n]{1,400})'\.insert\(\s{0,3}(\d{1,3})\s{0,3},\s{0,3}'([^'\n]{1,20})'\s{0,3}\)/gi, (_, s, n, x) => `'${s.slice(0, n)}${x}${s.slice(n)}'`)
      // "https://$('x').example"
      .replace(/\$\(\s{0,3}(["'])([\w.:/-]{1,60})\1\s{0,3}\)/g, '$2')
      .replace(/\(\s{0,3}('[^'\n]{0,400}'|"[^"\n$]{0,400}")\s{0,3}\)/g, ' $1 ');
    const vars = new Values();
    for (const m of t.matchAll(/\$(?:env:)?(\w{1,40})\s{0,3}(\+?)=\s{0,3}(?:'([^'\n]{1,400})'|"([^"\n$]{1,400})")/gi)) {
      const [name, v] = [m[1].toLowerCase(), m[3] ?? m[4]];
      vars.set(name, m.index, m[2] ? `${vars.get(name, m.index) ?? ''}${v}`.slice(0, 400) : v);
    }
    if (vars.size) {
      const USE = /(\.?)\$(?:\{(?:env:)?(\w{1,40})\}|(?:env:)?(\w{1,40}))(?!\w|\s{0,3}\+?=[^=])/gi;
      // Many copies of a long text would leave no room for the others, so the ones that take most of it stay as they are.
      const cost = new Map();
      for (const m of t.matchAll(USE)) {
        const name = (m[2] ?? m[3]).toLowerCase();
        if (vars.has(name)) cost.set(name, (cost.get(name) ?? 0) + vars.get(name, m.index).length);
      }
      let room = FOLD_LIMIT;
      for (const [name, n] of [...cost].sort((a, b) => a[1] - b[1])) if ((room -= n) < 0) vars.delete(name);
      t = t.replace(USE, (all, dot, a, b, at) => {
        const v = vars.get((a ?? b).toLowerCase(), at);
        return v === undefined ? all : dot ? `.${v}` : `'${v}'`;
      });
    }
    // "cu" & "rl" in AppleScript, and the lines of osascript -e 'a' -e 'b'
    if (/\bdo\s{1,3}(?:shell\s{1,3})?script\b/i.test(t)) t = t.replace(/(["'])\s{1,3}-e\s{1,3}\1/g, '\n').replace(/(?<=[^\\(&]|\$\()"\s{0,3}&\s{0,3}"|\\"\s{0,3}&\s{0,3}\\"/g, '');
    t = shapeShell(shapeCmd(expandCmd(t)));
    if (t === before || t.length > FOLD_LIMIT * 2) break;
  }
  return PS_WORD.test(t) ? shapePowerShell(t) : t;
}
