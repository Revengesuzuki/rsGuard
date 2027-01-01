// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE
// What $(Name), @(Name) and %(Name) stand for in the project files of Visual Studio, with the functions that MSBuild
// itself brings along. A function that reads a file, the registry or the environment stays as it is written.

/** Puts `comment(...)` and `data(...)` in place of the comments and CDATA blocks. One that is still open at a \0, where a part of a change ends, is plain text. */
function eachBlock(text, comment, data) {
  let out = '';
  let at = 0;
  const next = { '<!--': -1, '<![CDATA[': -1, '-->': -1, ']]>': -1, '\0': -1 };
  // a search that found nothing is not made again, or many open comments take forever
  const find = (sign, from) => (next[sign] >= from ? next[sign] : next[sign] = text.indexOf(sign, from) >>> 0);
  const NONE = -1 >>> 0;
  for (;;) {
    const [a, b] = [find('<!--', at), find('<![CDATA[', at)];
    if (a === NONE && b === NONE) return out + text.slice(at);
    const [from, open, close, by] = a < b ? [a, '<!--', '-->', comment] : [b, '<![CDATA[', ']]>', data];
    const end = find(close, from + open.length);
    const whole = end !== NONE && end < find('\0', from);
    const until = whole ? end + 3 : from + open.length;
    const block = text.slice(from, until);
    out += text.slice(at, from) + (whole ? by(block, block.slice(open.length, -3)) : block);
    at = until;
  }
}
/** XML without its comments, and with the text of a CDATA block written like any other. */
export const plainXml = (text) => (text.includes('<!') ? eachBlock(text, () => '', (_, inside) => inside.replace(/&/g, '&amp;').replace(/</g, '&lt;')) : text);
/** The same length as before, with nothing in comments and CDATA blocks that looks like a tag. */
export const maskedXml = (text) => (text.includes('<!') ? eachBlock(text, (all) => ' '.repeat(all.length), (all) => all.replace(/</g, ' ')) : text);

const SIGN = { quot: '"', amp: '&', lt: '<', gt: '>', apos: "'" };
const char = (n) => String.fromCodePoint(Math.min(n, 0x10ffff));
/** The text that XML means: &quot; and &#x63; written out. */
export const xmlText = (text) => plainXml(text).replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(quot|amp|lt|gt|apos));/gi, (_, h, n, name) => (name ? SIGN[name.toLowerCase()] : char(h ? parseInt(h, 16) : Number(n))));

export const unescaped = (text) => text.replace(/%([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
const escaped = (text) => text.replace(/%/g, '%25');

const LONGEST = 20_000;
const stop = (why) => { throw new Error(why); };
const text = (v) => (v === null || v === undefined ? '' : Array.isArray(v) ? 'System.String[]' : v === true ? 'True' : v === false ? 'False' : String(v));
const whole = (v) => (/^\s*[-+]?\d{1,9}\s*$/.test(text(v)) ? Number(text(v)) : stop('no number'));
const within = (n, most) => (n >= 0 && n <= most ? n : stop('out of range'));
const letters = (args) => args.map(text).join('');
const trim = (s, chars, [start, end]) => {
  const is = chars ? (c) => chars.includes(c) : (c) => /\s/.test(c);
  let [a, b] = [0, s.length];
  while (start && a < b && is(s[a])) a++;
  while (end && b > a && is(s[b - 1])) b--;
  return s.slice(a, b);
};

/** An expression that can take no long time: at most one repetition, and none of a group. */
function safePattern(source, room, input) {
  const bare = source.replace(/\\[^\d]/g, 'x').replace(/\[\^?[^\]]*\]/g, 'x');
  const repeats = bare.match(/[*+?{]/g)?.length ?? 0;
  if (/\\\d|\(\?|\)[*+?{]/.test(bare) || repeats > 1 || input.length > 2000) { room.short = true; stop('pattern'); }
  room.left -= repeats ? 20_000 : input.length;
  return new RegExp(source, 'gu');
}

const ON_TEXT = {
  replace(s, [a, b]) {
    if (!text(a)) stop('nothing to replace');
    const parts = s.split(text(a));
    return parts.length * text(b).length > 10 * LONGEST ? stop('too long') : parts.join(text(b));
  },
  substring: (s, [a, n]) => { const at = within(whole(a), s.length); return s.slice(at, n === undefined ? undefined : at + within(whole(n), s.length - at)); },
  remove: (s, [a, n]) => { const at = within(whole(a), s.length); return s.slice(0, at) + (n === undefined ? '' : s.slice(at + within(whole(n), s.length - at))); },
  insert: (s, [a, b]) => { const at = within(whole(a), s.length); return s.slice(0, at) + text(b) + s.slice(at); },
  trim: (s, args) => trim(s, letters(args), [1, 1]),
  trimstart: (s, args) => trim(s, letters(args), [1, 0]),
  trimend: (s, args) => trim(s, letters(args), [0, 1]),
  padleft: (s, [n, c]) => s.padStart(within(whole(n), LONGEST), text(c) || ' '),
  padright: (s, [n, c]) => s.padEnd(within(whole(n), LONGEST), text(c) || ' '),
  split(s, args) {
    const most = args.length === 2 && /^\d+$/.test(text(args[1])) ? Number(args[1]) : 0;
    const by = letters(most ? args.slice(0, 1) : args);
    const parts = [''];
    for (const c of s) if ((by ? by.includes(c) : /\s/.test(c)) && !(most && parts.length >= most)) parts.push(''); else parts[parts.length - 1] += c;
    return parts;
  },
  tolower: (s) => s.toLowerCase(), tolowerinvariant: (s) => s.toLowerCase(),
  toupper: (s) => s.toUpperCase(), toupperinvariant: (s) => s.toUpperCase(),
  tostring: (s) => s, normalize: (s) => s, clone: (s) => s,
  tochararray: (s) => [...s],
  get_chars: (s, [i]) => s[within(whole(i), s.length - 1)],
  indexof: (s, [x]) => s.indexOf(text(x)), lastindexof: (s, [x]) => s.lastIndexOf(text(x)),
  contains: (s, [x]) => s.includes(text(x)), startswith: (s, [x]) => s.startsWith(text(x)), endswith: (s, [x]) => s.endsWith(text(x)), equals: (s, [x]) => s === text(x),
};
const MOST = { replace: 2, substring: 2, remove: 2, insert: 2, padleft: 2, padright: 2, indexof: 1, lastindexof: 1, contains: 1, startswith: 1, endswith: 1, equals: 1, get_chars: 1 };

const file = (path) => path.slice(Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')) + 1);
const ending = (name) => (name.lastIndexOf('.') >= 0 ? name.lastIndexOf('.') : name.length);
const math = (f) => ([a, b]) => f(whole(a), whole(b));
const OF_CLASS = {
  'system.string': {
    concat: (args) => args.map((x) => (Array.isArray(x) ? x.join('') : text(x))).join(''),
    copy: ([x]) => text(x), new: ([x]) => text(x), empty: () => '',
    join: ([by, ...args]) => args.flat().map(text).join(text(by)),
    format: ([form, ...args]) => text(form).replace(/\{\{|\}\}|\{(\d{1,3})\}|[{}]/g, (all, n) => (n ? (Number(n) < args.length ? text(args[n]) : stop('format')) : all.length === 2 ? all[0] : stop('format'))),
  },
  'system.char': { convertfromutf32: ([n]) => char(whole(n)), tostring: ([c]) => text(c), toupper: ([c]) => text(c).toUpperCase(), tolower: ([c]) => text(c).toLowerCase() },
  'system.convert': { tostring: ([x], n) => (n === 1 ? text(x) : stop('base')), tochar: ([c]) => (text(c).length === 1 ? text(c) : stop('char')), toint32: ([n], k) => (k === 1 ? whole(n) : stop('base')) },
  'system.int32': { parse: ([n]) => whole(n) },
  'system.math': { max: math(Math.max), min: math(Math.min) },
  'system.io.path': {
    getfilename: ([p]) => file(text(p)), getfilenamewithoutextension: ([p]) => file(text(p)).slice(0, ending(file(text(p)))), getextension: ([p]) => file(text(p)).slice(ending(file(text(p)))),
    changeextension: ([p, e]) => text(p).slice(0, text(p).length - file(text(p)).length + ending(file(text(p)))) + (text(e).startsWith('.') ? '' : '.') + text(e),
    combine: (args) => args.map(text).reduce((a, b) => (/^[/\\]/.test(b) || !a ? b : b ? a.replace(/\/$/, '') + '/' + b : a)),
  },
  'system.text.regularexpressions.regex': {
    replace: ([s, p, to], n, room) => (n !== 3 || /\$\{|\$0\d/.test(text(to)) ? stop('replacement') : text(s).replace(safePattern(text(p), room, text(s)), text(to).replace(/\$0/g, '$$&'))),
    match: ([s, p], n, room) => (n === 2 ? safePattern(text(p), room, text(s)).exec(text(s))?.[0] ?? '' : stop('options')),
    unescape: ([s]) => text(s).replace(/\\x([0-9a-f]{2})|\\u([0-9a-f]{4})|\\([^\w])/gi, (_, a, b, c) => c ?? String.fromCharCode(parseInt(a ?? b, 16))),
  },
  msbuild: {
    unescape: ([x]) => unescaped(text(x)), escape: ([x]) => text(x),
    valueordefault: ([a, b]) => text(a) || text(b),
    convertfrombase64: ([x]) => new TextDecoder().decode(Uint8Array.from(atob(text(x)), (c) => c.charCodeAt(0))),
    converttobase64: ([x]) => btoa(String.fromCharCode(...new TextEncoder().encode(text(x)))),
    ensuretrailingslash: ([x]) => (/[/\\]$/.test(text(x)) || !text(x) ? text(x) : `${text(x)}/`),
    add: math((a, b) => a + b), subtract: math((a, b) => a - b), multiply: math((a, b) => a * b), modulo: math((a, b) => (b ? a % b : stop('zero'))),
    bitwiseand: math((a, b) => a & b), bitwiseor: math((a, b) => a | b), bitwisexor: math((a, b) => a ^ b),
  },
};
const pickOf = (table, name) => (Object.hasOwn(table, name) ? table[name] : stop('unknown function'));

/** Where the bracket that is open at `at` closes, or -1. Brackets in quotes do not count. */
function closing(s, at, room) {
  let depth = 1;
  for (let i = at; i < s.length; i++) {
    const c = s[i];
    if (c === "'" || c === '"' || c === '`') { const end = s.indexOf(c, i + 1); if (end < 0) { room.left -= s.length - at; return -1; } i = end; }
    else if (c === '(') depth++;
    else if (c === ')' && --depth === 0) { room.left -= i - at; return i; }
  }
  room.left -= s.length - at;
  return -1;
}

/** The arguments of a call, cut at the commas that stand in no quotes and no brackets. */
function cut(s, room) {
  const parts = [];
  let from = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "'" || c === '"' || c === '`') { const end = s.indexOf(c, i + 1); if (end < 0) stop('quote'); i = end; }
    else if (c === '(') { i = closing(s, i + 1, room); if (i < 0) stop('bracket'); }
    else if (c === ',') { parts.push(s.slice(from, i)); from = i + 1; }
  }
  return s.trim() || parts.length ? [...parts, s.slice(from)] : [];
}

/**
 * Writes out the names and functions in a text. `get(key)` gives the text behind `$name` and `%name` and the list behind
 * `@name`, undefined when it is not known. What cannot be written out stays as it is.
 */
export function expand(t, get, room, depth = 0) {
  if (!/[$@%]\(/.test(t)) return t;
  let out = '';
  let at = 0;
  for (const m of t.matchAll(/[$@%]\(/g)) {
    if (m.index < at) continue;
    if (room.left < 0 || depth > 30 || out.length > LONGEST) { room.short = true; break; }
    const end = closing(t, m.index + 2, room);
    out += t.slice(at, m.index);
    at = m.index;
    if (end < 0) { out += m[0]; at += 2; continue; }
    const body = t.slice(at + 2, end);
    let value;
    try {
      value = t[at] === '$' ? property(body, get, room, depth) : t[at] === '@' ? items(body, get, room, depth) : metadata(body, get);
      if (value !== undefined && value !== null && typeof value !== 'string') value = text(value);
    } catch (e) { if (e instanceof RangeError) room.short = true; value = undefined; }
    out += value ?? `${m[0]}${expand(body, get, room, depth + 1)})`;
    at = end + 1;
  }
  out += t.slice(at);
  room.left -= out.length;
  if (out.length > LONGEST) room.short = true;
  return out.slice(0, LONGEST);
}

function metadata(body, get) {
  const m = /^\s*(?:([\w-]{1,60})\s*\.\s*)?([A-Za-z_][\w-]{0,60})\s*$/.exec(body);
  if (!m) return undefined;
  // a command runs once for each item
  if (m[1] && /^identity$/i.test(m[2])) return get(`@${m[1].toLowerCase()}`)?.join('\n');
  return get(`%${m[2].toLowerCase()}`);
}

function args(s, get, room, depth) {
  return cut(s, room).map((raw) => {
    const x = raw.trim();
    if (/^null$/i.test(x)) return null;
    const quoted = /^(['"`])([^]*)\1$/.exec(x);
    // a list stays a list when it is all of the argument
    if (!quoted && x.startsWith('$(') && closing(x, 2, room) === x.length - 1) { const v = property(x.slice(2, -1), get, room, depth + 1, true); if (v !== undefined) return typeof v === 'string' ? unescaped(v) : v; }
    return unescaped(expand(quoted ? quoted[2] : x, get, room, depth + 1));
  });
}

/** $(Name), $(Name.Function(...)) and $([Class]::Function(...)). With `raw` a list is not made a text. */
function property(body, get, room, depth, raw = false) {
  if (depth > 30) { room.short = true; return undefined; }
  if (/^[A-Za-z_][\w-]*$/.test(body)) return get(`$${body.toLowerCase()}`);
  let rest = body.trim();
  let value;
  const read = (n) => { const found = rest.slice(0, n); rest = rest.slice(n).trimStart(); return found; };
  const call = () => { if (rest[0] !== '(') return null; const end = closing(rest, 1, room); if (end < 0) stop('bracket'); return args(read(end + 1).slice(1, -1), get, room, depth); };
  const of = /^\[([\w.]{1,80})\]::([A-Za-z]\w{0,60})\s*/.exec(rest);
  if (of) {
    read(of[0].length);
    const f = pickOf(pickOf(OF_CLASS, of[1].toLowerCase()), of[2].toLowerCase());
    const given = call() ?? [];
    value = f(given, given.length, room);
  } else {
    const name = /^([A-Za-z_][\w-]{0,60})\s*(?=[.[])/.exec(rest);
    if (!name) return undefined;
    read(name[0].length);
    value = get(`$${name[1].toLowerCase()}`);
    if (value === undefined) return undefined;
    value = unescaped(value);
  }
  while (rest) {
    room.left -= 20;
    if (room.left < 0) { room.short = true; return undefined; }
    if (rest[0] === '[') {
      const end = rest.indexOf(']');
      if (end < 0) stop('bracket');
      const i = whole(args(read(end + 1).slice(1, -1), get, room, depth)[0]);
      value = (Array.isArray(value) ? value : text(value))[within(i, value.length - 1)];
      continue;
    }
    const next = /^\.\s*([A-Za-z]\w{0,60})\s*/.exec(rest);
    if (!next) return undefined;
    read(next[0].length);
    const name = next[1].toLowerCase();
    const given = call();
    if (name === 'length' && !given) value = Array.isArray(value) ? value.length : text(value).length;
    else if (name === 'value' && !given) continue;
    else if (!given) return undefined;
    else if (Array.isArray(value)) value = name === 'getvalue' ? value[within(whole(given[0]), value.length - 1)] : stop('list');
    else value = given.length > (MOST[name] ?? 50) ? stop('options') : pickOf(ON_TEXT, name)(text(value), given);
    if (text(value).length > LONGEST) { room.short = true; stop('too long'); }
  }
  return raw && typeof value !== 'string' ? value : escaped(text(value));
}

/** @(Name), @(Name, ' '), @(Name->'%(Identity).x') and @(Name->Replace('a', 'b')) */
function items(body, get, room, depth) {
  const name = /^\s*([A-Za-z_](?:\w|-(?!>)){0,60})\s*/.exec(body);
  let list = name && get(`@${name[1].toLowerCase()}`);
  if (!list) return undefined;
  let rest = body.slice(name[0].length);
  while (rest.startsWith('->')) {
    rest = rest.slice(2).trimStart();
    if (rest[0] === "'") {
      const end = rest.indexOf("'", 1);
      if (end < 0) return undefined;
      const form = rest.slice(1, end);
      room.left -= list.length * form.length;
      if (room.left < 0) { room.short = true; return undefined; }
      const own = { identity: (x) => x, filename: (x) => file(x).slice(0, ending(file(x))), extension: (x) => file(x).slice(ending(file(x))), relativedir: (x) => x.slice(0, x.length - file(x).length), fullpath: (x) => x }; // the folder of the project is not known
      list = list.map((x) => expand(form, (key) => (key[0] === '%' && Object.hasOwn(own, key.slice(1)) ? own[key.slice(1)](x) : key[0] === '%' ? get(key) ?? '' : get(key)), room, depth + 1));
      rest = rest.slice(end + 1).trimStart();
    } else {
      const f = /^([A-Za-z]\w{0,60})\s*\(/.exec(rest);
      const end = f ? closing(rest, f[0].length, room) : -1;
      if (end < 0) return undefined;
      const given = args(rest.slice(f[0].length, end), get, room, depth);
      const what = f[1].toLowerCase();
      room.left -= list.length * 20;
      if (what === 'reverse') list = [...list].reverse();
      else if (what === 'distinct') list = [...new Set(list)];
      else if (what === 'count') list = [String(list.length)];
      else if (what === 'metadata') { const v = get(`%${text(given[0]).toLowerCase()}`); if (v === undefined) return undefined; list = list.map(() => v); }
      else list = list.map((x) => escaped(text(pickOf(ON_TEXT, what)(unescaped(x), given))));
      rest = rest.slice(end + 1).trimStart();
    }
  }
  let by = ';';
  if (rest[0] === ',') { const m = /^,\s*'([^']*)'\s*$/.exec(rest); if (!m) return undefined; by = expand(m[1], get, room, depth + 1); } else if (rest) return undefined;
  return list.join(by);
}
