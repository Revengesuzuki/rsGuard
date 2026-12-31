// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

const SPACE = /(?:[ \t\r]+)/y;
const GAPS = /(?:\s+|#[^\n]*)+/y; // between the parts of a list, where a line can end
const BARE = /[^\s=.,#"'[\]{}]+/y;
const STRING = /"""(?:[^"\\]|\\[^]|"(?!""))*(?:"{3,5}|$)|'''(?:[^']|'(?!''))*(?:'{3,5}|$)|"(?:[^"\\\n]|\\.)*"?|'[^'\n]*'?/y;
const ESCAPES = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', e: '\x1b' };
const DEEPEST = 200;

function textOf(s) {
  const long = /^("""|''')/.exec(s)?.[1];
  let x = long ? s.slice(3).replace(/^\r?\n/, '') : s.slice(1);
  const end = long ?? s[0];
  if (x.endsWith(end)) x = x.slice(0, -end.length);
  if (s[0] === "'") return x;
  return x.replace(/\\(?:x([\da-fA-F]{2})|u([\da-fA-F]{4})|U([\da-fA-F]{8})|([ \t\r]*\n\s*)|([^]))/g, (all, a, b, c, line, d) => {
    if (line !== undefined) return '';
    const code = parseInt(a ?? b ?? c, 16);
    if (code >= 0) return code <= 0x10ffff ? String.fromCodePoint(code) : '';
    return ESCAPES[d] ?? d;
  });
}

/**
 * TOML as the same nodes that json.js makes, so both kinds of settings go through one check. A line that is no TOML is left out,
 * and a name that stands there twice is in `entries` twice. Throws a RangeError for too many levels.
 */
export function parse(text) {
  let i = 0;
  const skip = (re) => { re.lastIndex = i; const m = re.exec(text); if (m) i += m[0].length; return m?.[0]; };
  const object = (at) => ({ kind: 'object', at, entries: [] });
  const root = object(0);
  const last = new Map(); // of every object the last value of each name
  const lastOf = (node, key) => last.get(node)?.get(key);
  const push = (node, { key, at }, value) => { node.entries.push({ key, at, value }); if (!last.has(node)) last.set(node, new Map()); last.get(node).set(key, value); return value; };
  /** a.b."c" as a list, or null */
  const keys = () => {
    const out = [];
    for (;;) {
      skip(SPACE);
      const at = i;
      const x = /["']/.test(text[i] ?? '') ? skip(STRING) : skip(BARE);
      if (!x) return null;
      out.push({ at, key: /^["']/.test(x) ? textOf(x) : x });
      skip(SPACE);
      if (text[i] !== '.') return out;
      i++;
      if (out.length > DEEPEST) throw new RangeError('too many levels in it');
    }
  };
  /** The object behind a name. Of a list of tables it is the last one. */
  const into = (node, name) => {
    let next = lastOf(node, name.key);
    if (next?.kind === 'array') next = next.items.at(-1);
    return next?.kind === 'object' ? next : push(node, name, object(name.at));
  };
  const put = (node, path, value) => { const name = path.pop(); push(path.reduce(into, node), name, value); };
  const pair = (node, depth) => {
    const path = keys();
    if (!path || text[i] !== '=') return false;
    i++;
    skip(SPACE);
    put(node, path, value(depth + path.length));
    return true;
  };
  const value = (depth) => {
    if (depth > DEEPEST) throw new RangeError('too many levels in it');
    const at = i;
    const c = text[i];
    if (c === '"' || c === "'") return { kind: 'string', at, value: textOf(skip(STRING)) };
    if (c === '[' || c === '{') {
      const node = c === '[' ? { kind: 'array', at, items: [] } : object(at);
      const end = c === '[' ? ']' : '}';
      i++;
      for (;;) {
        skip(GAPS);
        if (i >= text.length) return node;
        if (text[i] === end) { i++; return node; }
        if (text[i] === ',') { i++; continue; }
        const from = i;
        if (c === '[') node.items.push(value(depth + 1)); else pair(node, depth + 1);
        if (i === from) i++;
      }
    }
    const x = skip(/[^\s,#\]}]+/y) ?? '';
    const n = Number(x.replaceAll('_', ''));
    return { kind: 'other', at, value: x === 'true' ? true : x === 'false' ? false : !x || Number.isNaN(n) ? null : n };
  };
  let table = root;
  let levels = 0;
  if (text[0] === '\ufeff') i++;
  while (i < text.length) {
    skip(GAPS);
    if (i >= text.length) break;
    if (text[i] === '[') {
      const list = text[i + 1] === '[';
      const back = i;
      i += list ? 2 : 1;
      const path = keys();
      if (path && text[i] === ']') {
        levels = path.length;
        if (list) {
          const name = path.pop();
          const above = path.reduce(into, root);
          const known = lastOf(above, name.key);
          table = object(name.at);
          if (known?.kind === 'array') known.items.push(table); else push(above, name, { kind: 'array', at: name.at, items: [table] });
        } else table = path.reduce(into, root);
        skip(/\]+/y);
        continue;
      }
      i = back;
    } else if (pair(table, levels)) continue;
    skip(/[^\n]*/y);
  }
  return root;
}
