// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// Writes every phrase of engine/languages.js out, with each of its choices, and looks if rsGuard finds it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LANGUAGES, says } from '../engine/languages.js';

/** "(a|b) c~ … (d )?e" becomes all of "a c x e", "b c x d e" and so on. */
function spell(phrase) {
  const m = /\((?!\?)([^()]*)\)(\?)?/.exec(phrase);
  if (m) return [...m[1].split('|'), ...(m[2] ? [''] : [])].flatMap((x) => spell(phrase.slice(0, m.index) + x + phrase.slice(m.index + m[0].length)));
  const letter = /(?<=[^\s(])\?/.exec(phrase); // "hackers?" is also "hacker"
  if (letter) return [phrase.slice(0, letter.index), phrase.slice(0, letter.index - 1)].flatMap((x) => spell(x + phrase.slice(letter.index + 1)));
  return [phrase.replace(/\\p\{L\}\{1,20\}/g, 'abc').replace(/\(\?[^()]*\)/g, '').replace(/~/g, '').replace(/ \?/g, ' ').replace(/ {2,}/g, ' ').trim()];
}
const words = (language, key) => (language[key] ?? []).flatMap(spell).flatMap((x) => (x.includes('…') ? [x.replace(/ … /g, ' ')] : [x]));
/** The phrases of all languages that `says` does not answer as it should. */
function wrong(want, what, write) {
  const out = [];
  for (const [name, language] of Object.entries(LANGUAGES)) for (const text of write(language, (key) => words(language, key))) if (says(what, text) !== want) out.push(`${name}: ${text}`);
  return out;
}

test('every phrase that stands alone', () => {
  for (const what of ['fix', 'same', 'robot', 'alert', 'patched', 'warn', 'harmless', 'support', 'help']) assert.deepEqual(wrong(true, what, (_, all) => all(what)), [], what);
  assert.deepEqual(wrong(true, 'doubt', (_, all) => all('doubt').map((x) => `${x}?`)), []);
  assert.deepEqual(wrong(true, 'run', (_, all) => all('ask')), []);
  assert.deepEqual(wrong(true, 'rescuer', (_, all) => [...all('rescue'), ...all('praise')]), []);
});
test('every phrase that needs another one next to it', () => {
  const both = (what, a, b) => assert.deepEqual(wrong(true, what, (_, all) => [...all(a).flatMap((x) => [`${x} ${all(b)[0]}`, `${all(b)[0]} ${x}`]), ...all(b).flatMap((x) => [`${all(a)[0]} ${x}`, `${x} ${all(a)[0]}`])].filter((x) => !x.includes('undefined'))), [], `${a} and ${b}`);
  both('run', 'run', 'thing');
  both('run', 'run', 'place');
  both('run', 'paste', 'thing');
  both('paste', 'paste', 'place');
  both('off', 'off', 'shield');
  both('rescuer', 'hire', 'helper');
  both('lostCoins', 'back', 'loss');
  assert.deepEqual(wrong(true, 'password', (_, all) => all('password').flatMap((x) => [`${x}: abc`, ...all('is').map((y) => `${x} ${y} abc`)])), []);
});
test('every word that turns a claim into its opposite', () => {
  assert.deepEqual(wrong(false, 'fix', ({ dense }, all) => all('not').flatMap((x) => [`${x}${dense ? '' : ' '}${all('fix')[0]}`, ...all('amid').map((y) => `${x} ${y} ${all('fix')[0]}`)])), []);
  assert.deepEqual(wrong(false, 'fix', (_, all) => all('none').map((x) => `${x} ${all('fix')[0]}`)), []);
  assert.deepEqual(wrong(false, 'fix', (_, all) => all('late').map((x) => `${all('fix')[0]} ${x}`)), []);
});
test('capitals, accents and the ’ of a word processor change nothing', () => {
  const upper = (t) => t.toUpperCase();
  for (const what of ['fix', 'same', 'alert', 'warn']) assert.deepEqual(wrong(true, what, (_, all) => all(what).map(upper)), [], what);
  assert.deepEqual(wrong(true, 'fix', (l, all) => (l.accents ? [] : all('fix').map((x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC')))), []);
  for (const sign of ["'", '’', '‘']) for (const [text, want] of [[`ça n${sign}a pas marché`, false], [`ce n${sign}est pas résolu`, false], ['ça a marché', true]]) assert.equal(says('fix', text), want, text);
  // a letter of an alphabet that no phrase uses is a letter all the same
  for (const text of ['ωdüzeldi', 'düzeldiω', 'กdüzeldi']) assert.equal(says('fix', text), false, text);
  for (const text of ['ω düzeldi ω', 'ก düzeldi']) assert.equal(says('fix', text), true, text);
  // four scripts in one text, and still each of them is read
  for (const own of ['düzeldi', '修复了', '해결됐', 'починилось', 'حل المشكلة']) { const alone = says('fix', own); assert.equal(says('fix', `ы 한 あ ا अ ${own}`), alone, own); }
});
