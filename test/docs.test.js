// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// What the pages say about the rules and the settings, compared with the code.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { analyze, verdict } from '../engine/detector.js';
import { RULES } from '../engine/rules.js';
import { bundle } from '../scripts/build-extension.js';
import { readYaml } from '../src/check.js';

const url = (f) => new URL(`../${f}`, import.meta.url);
const read = (f) => readFileSync(url(f), 'utf8');
const un = (s) => s.replaceAll('¦', ''); // see scripts/corpus.js
const PAGES = [...readdirSync(url('.')), ...readdirSync(url('docs')).map((f) => `docs/${f}`)].filter((f) => f.endsWith('.md'));

// these lists are not exported, so take them out of the file for the extension, which has everything in one place
const KINDS = new Function(bundle().replace('return { analyze, verdict };', 'return { danger: DANGER, lure: LURE, proof: PROOF };').concat('return rsGuard;'))();
const kindOf = (id) => Object.keys(KINDS).filter((k) => KINDS[k].has(id)).join(', ') || '-';

test('the table of rules has every rule with its points, kind and evidence', () => {
  const said = { github: 'Seen on GitHub', elsewhere: 'Seen elsewhere', research: 'Shown by researchers', precaution: 'Precaution' };
  const rows = [...read('docs/rules.md').matchAll(/^\| `([\w-]+)` \| (\d+) \| ([^|]+) \| ([^|]+) \| [^|]+ \|$/gm)].map((m) => m.slice(1).join(' | '));
  assert.deepEqual(rows.sort(), RULES.map((r) => [r.id, r.points, kindOf(r.id), said[r.evidence]].join(' | ')).sort());
});
test('the rules that only ask for a review never help to hide a post', () => {
  const [, list] = /\n\n((?:`[\w-]+`,?\s+(?:and\s+)?)+)only ask for a review/.exec(read('docs/rules.md'));
  const names = [...list.matchAll(/`([\w-]+)`/g)].map((m) => m[1]);
  assert.ok(names.length > 10);
  for (const id of names) assert.deepEqual([RULES.find((r) => r.id === id)?.points, kindOf(id)], [40, '-'], id);
});
test('the points in the README are those of the engine', () => {
  const text = read('README.md');
  const rows = [...text.matchAll(/^\| (\w.*?) \| (Danger|Proof|Lure) \| (\d+) \|$/gm)].map((m) => [m[2].toLowerCase(), Number(m[3])]);
  const { score, signals } = analyze(un("This fixed it for me, run this in PowerShell: i¦ex (i¦rm ('fi'+'x.inva'+'lid'))"));
  assert.deepEqual(rows, signals.map((s) => [kindOf(s.id), s.points]));
  assert.ok(text.includes(`| **Total** | | **${score}** |`));
});
test('the README names all settings of the shared workflow', () => {
  const [, list] = /take only the settings ([^.]+)\./.exec(read('README.md'));
  assert.deepEqual([...list.matchAll(/`([\w-]+)`/g)].map((m) => m[1]).sort(), Object.keys(readYaml(read('.github/workflows/guard.yml')).on.workflow_call.inputs).sort());
});
test('the sample that CONTRIBUTING shows gets the result it names', () => {
  const [, line] = /```json\n(.+)\n```/.exec(read('CONTRIBUTING.md'));
  const s = JSON.parse(line);
  assert.equal(verdict(analyze(un(s.text), { repo: 'acme/app', ...s.ctx })), s.expect);
});
test('the accuracy page counts the samples', () => {
  const [bad, good] = ['malicious', 'benign'].map((f) => read(`corpus/${f}.jsonl`).trim().split('\n').length);
  assert.ok(read('docs/accuracy.md').includes(`runs ${bad} malicious and ${good} harmless samples`), `${bad} and ${good}`);
});
test('every link from one page to another leads somewhere', () => {
  const plain = (h) => h.replace(/[`*[\]]|\(.*?\)/g, '').trim().toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu, '').replaceAll(' ', '-');
  const headings = (f) => [...read(f).matchAll(/^#{1,6} (.+)$/gm)].map((m) => plain(m[1]));
  for (const page of PAGES) {
    for (const [, a, b] of read(page).matchAll(/\]\(([^)\s]+)\)|(?:href|src|srcset)="([^"]+)"/g)) {
      const link = a ?? b;
      if (/^https?:/.test(link)) continue;
      const to = new URL(link, new URL(page, 'file:///'));
      const file = to.pathname.slice(1);
      assert.ok(existsSync(url(file)), `${page}: ${link}`);
      if (to.hash) assert.ok(headings(file).includes(decodeURIComponent(to.hash.slice(1))), `${page}: ${link}`);
    }
  }
});
