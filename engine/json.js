// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

const TOKEN = /\s+|\/\/[^\n]*|\/\*(?:[^*]|\*(?!\/))*(?:\*\/)?|"(?:[^"\\\n]|\\.)*"?|[{}[\]:,]|[^\s{}[\]:,"/]+|\//gu;
const ESCAPES = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f' };
const DEEPEST = 200;

const textOf = (s) => s.replace(/^"((?:[^"\\]|\\.)*)"?$/su, '$1').replace(/\\(?:u([\da-f]{4})|(.)|$)/giu, (_, x, c) => (x ? String.fromCharCode(parseInt(x, 16)) : /["\\/]/.test(c) ? c : ESCAPES[c] ?? '')); // an editor drops what is no escape

/**
 * JSON the way an editor reads it: comments, commas too many or too few and a missing end do no harm. A name that
 * stands there twice is in `entries` twice, so nothing can hide behind the other one. Every node has in `at` where it starts.
 * Throws a RangeError for a text with more levels than any honest file has.
 */
export function parse(text) {
  const tokens = [];
  for (const m of text.matchAll(TOKEN)) if (!/^(?:\s|\/[/*]|\ufeff$)/.test(m[0])) tokens.push({ at: m.index, x: m[0] });
  let i = 0;
  const value = (depth) => {
    if (depth > DEEPEST) throw new RangeError('too many levels in it');
    const { at, x } = tokens[i++];
    if (x === '{') {
      const entries = [];
      while (i < tokens.length && tokens[i].x !== '}') {
        const key = tokens[i++];
        if (key.x[0] !== '"') continue;
        if (tokens[i]?.x === ':') i++;
        if (i < tokens.length && !/^[},\]:]$/.test(tokens[i].x)) entries.push({ key: textOf(key.x), at: key.at, value: value(depth + 1) });
      }
      i++;
      return { kind: 'object', at, entries };
    }
    if (x === '[') {
      const items = [];
      while (i < tokens.length && tokens[i].x !== ']') { if (/^[,:}]$/.test(tokens[i].x)) i++; else items.push(value(depth + 1)); }
      i++;
      return { kind: 'array', at, items };
    }
    if (x[0] === '"') return { kind: 'string', at, value: textOf(x) };
    const n = Number(x);
    // letters without quotes in front of a text
    if (Number.isNaN(n) && !/^(?:true|false|null)$/.test(x) && tokens[i]?.x[0] === '"') return value(depth + 1);
    return { kind: 'other', at, value: x === 'true' ? true : x === 'false' ? false : x === 'null' || Number.isNaN(n) ? null : n };
  };
  while (i < tokens.length && /^[,:}\]]$/.test(tokens[i].x)) i++;
  return i < tokens.length ? value(0) : { kind: 'other', at: 0, value: undefined };
}
