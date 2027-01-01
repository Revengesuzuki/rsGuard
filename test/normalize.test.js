// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// What the rules get to read: the page as GitHub draws it, and commands put back together.
import test from 'node:test';
import assert from 'node:assert/strict';
import { splitComments } from '../engine/comments.js';
import { decodeBlobs, hiddenDataLength, plainLinks, unfold, withoutMarks, withoutTags } from '../engine/normalize.js';

const each = (list, get) => assert.deepEqual(list.map(([x]) => [x, get(x)]), list);
const same = (list, get) => each(list.map((x) => [x, x]), get);

test('every tag that starts a new line, and those that do not', () => {
  const LINES = ['blockquote', 'br', 'caption', 'center', 'dd', 'details', 'div', 'dl', 'dt', 'figcaption', 'figure', 'h1', 'h6', 'hr', 'li', 'ol', 'p', 'summary', 'table', 'tr', 'ul'];
  each([...LINES.map((x) => [`a<${x}>b</${x}>c`, 'a\nb\nc']), ...['b', 'span', 'td', 'code', 'h7', 'pre2', 'linear'].map((x) => [`a<${x}>b</${x}>c`, 'abc'])], withoutTags);
  each([['a<br/>b', 'a\nb'], ['a<b x="1>2" y=\'3>4\' z>c', 'ac'], ['a<pre>b\nc</pre>d', 'a\n~~~\nb\nc\n~~~\nd'], ['a<pre lang=x>b</pre>d', 'a\n~~~\nb\n~~~\nd']], withoutTags);
  same(['1 < 2 > 1', 'a <1b> c', '`<b>`', '```\n<b>\n```', '> ~~~ x\n> <b>\n> ~~~', '~~~\n<b>'], withoutTags);
});
test('every sign that Markdown takes out', () => {
  each([['i**r**m', 'irm'], ['**bold** word', 'bold word'], ['(__irm__ a)', '(irm a)'], ['i*r*m', 'irm'], ['i***r***m', 'irm'], ['i~~r~~m', 'irm'], ['i~r~m', 'irm'], ['**i**rm', 'irm'], ['~~i~~rm', 'irm'], ['https\\://a', 'https://a'], ['a\\*b', 'a*b']], withoutMarks);
  same(['a * b * c', '`i**r**m`', '```\ni**r**m\n```', 'i**r~~m', 'C:\\Users'], withoutMarks);
});
test('every way to write a link that a browser still follows', () => {
  const plain = (x) => plainLinks(x).text;
  each([...['https:\\\\', 'https:\\/', 'https:/\\'].map((x) => [`${x}a.example`, 'https://a.example']), ...['\\\\', '\\/', '/\\', '//'].flatMap((x) => [[`<a href="${x}a.example">`, '<a href="https://a.example">'], [`<a href = '${x}a.example'>`, "<a href = 'https://a.example'>"], [`<a href=${x}a.example>`, '<a href=https://a.example>']]),
    ['[x](//a.example)', '[x](https://a.example)'], ['[x]( <//a.example>)', '[x]( <https://a.example>)'], ['[x]: //a.example', '[x]: https://a.example'], ['  [x]: <//a.example>', '  [x]: <https://a.example>'], ['https://a%2Eexample/%2E', 'https://a.example/%2E'], ['https://%61%2dB%39.example', 'https://a-B9.example']], plain);
  same(['a // b', '[x](/a)', 'x: //a', 'https://a.example/%2E', 'https://a%25b.example'], plain);
  assert.deepEqual(['https://a%2Eexample', 'https://a.example', '[x](//a.example)'].map((x) => plainLinks(x).disguised), [true, false, false]);
});
test('data that no page shows', () => {
  each([[`a${'\u{e0041}'.repeat(4)}`, 8], [`a${'\ufe01'.repeat(5)}b`, 5], ['a\u{e0041}\u{e0042}\u{e0043}', 0], [`\u{1f3f4}${'\u{e0067}'.repeat(6)}`, 0], ['abc', 0]], (x) => hiddenDataLength(x));
});
test('every way to take a command apart', () => {
  each([['i`ex', 'iex'], ['p^ower^shell', 'powershell'], ['a.exa^mple^/b', 'a.example/b'], ["i''ex", 'iex'], ['i""ex', 'iex'], ["'a'+'b'", "'ab'"], ["'a' + 'b'", "'ab'"], ['"a"+"b"', '"ab"'], ["[char]105+'ex'", "'iex'"], ["[char] ( 0x69 )+'ex'", "'iex'"], ["[CHAR](105)", "'i'"],
    ["('a','b') -join ''", "'ab'"], ["( 'a' , \"b\" ) -join '-'", "'a-b'"], ["('a','b')-join\"\"", "'ab'"], ["-join ('a','b')", "'ab'"], ["-join('a' , \"b\")", "'ab'"], ["-join 'a','b'", "'ab'"], ["'{1}{0}' -f 'b','a'", "'ab'"], ["\"{0}{1}\" -f \"a\", 'b'", "'ab'"], ["'{0}{3}' -f 'a'", "'a{3}'"],
    ["'axb'.replace('x','')", "'ab'"], ["'axb'.Replace( 'x' , '')", "'ab'"], ["'axb' -replace 'x',''", "'ab'"], ["'axb' -creplace 'x' , 'y'", "'ayb'"], ["'m]]s]]hta' -replace ']'", "'mshta'"], ["'m]]s]]hta' -replace ']]'", "'mshta'"], ["'m.s' -creplace '\\.'", "'ms'"], ["'ab'.insert(1,'x')", "'axb'"], ["'ab'.Insert( 1 , 'x' )", "'axb'"],
    ["iex('a')", "iex 'a' "], ["$x='a'; b $x", "$x='a'; b 'a'"], ['$env:x = "a"; b $env:x', '$env:x = "a"; b \'a\''], ["$x='a'; b ${x}", "$x='a'; b 'a'"], ["$x='a'; b ${env:x}", "$x='a'; b 'a'"], ["$x='a'; b.$x", "$x='a'; b.a"],
    ['set a=pow&set b=er&!a!!b!', 'set a=pow&set b=er&power'], ['set "a=power" & !a:~1,3!', 'set "a=power" & owe'], ['set a=power&!a:~2!', 'set a=power&wer'], ['set a=power&!a:~-3,2!', 'set a=power&we'], ['set a=power&!a:~0,-2!', 'set a=power&pow']], unfold);
  same(["'a'+\"b\"", '[char]39', '[char]7', '[char]300', '$x = 1; b $x', "$x='a'; $xy", '!a!'], (x) => unfold(x));
  // a long harmless text in front does not switch it off
  assert.ok(unfold(`${'word\n'.repeat(20_000)}i\`ex`).endsWith('iex'));
});
test('text that was packed with Base64', () => {
  const b = (s, how) => Buffer.from(s, how).toString('base64');
  assert.deepEqual(decodeBlobs(`x ${b('echo hello world')} y ${b('echo hello', 'utf16le')}`), ['echo hello world', 'echo hello']);
  assert.deepEqual(decodeBlobs(`${b('short')} ${b(Buffer.from([1, 200, 3, 250, 4, 255, 6, 7, 8, 190, 200, 210]))} ${'A'.repeat(17)}`), []);
  assert.equal(decodeBlobs(`${b('echo hello world')} `.repeat(9), 20).length, 2, 'it stops when it has enough');
});
test('every tag that starts a block of HTML, in which a comment stays a comment', () => {
  const hidden = (x) => splitComments(x).comments.length;
  const BLOCK = ['address', 'article', 'aside', 'base', 'basefont', 'blockquote', 'body', 'caption', 'center', 'col', 'colgroup', 'dd', 'details', 'dialog', 'dir', 'div', 'dl', 'dt', 'fieldset', 'figcaption', 'figure', 'footer', 'form', 'frame', 'frameset', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'head', 'header', 'hr', 'html', 'iframe', 'legend', 'li', 'link', 'main', 'menu', 'menuitem', 'nav', 'noframes', 'ol', 'optgroup',
    'option', 'p', 'param', 'search', 'section', 'summary', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'title', 'tr', 'track', 'ul'];
  const show = (x) => hidden(`${x}\n\`<!-- a -->\``);
  each([...BLOCK.flatMap((x) => [[`<${x}>`, 1], [`</${x}>`, 1], [`<${x} a=b>`, 1], [`<${x}/>`, 1]]), ...['script', 'style', 'pre', 'textarea'].map((x) => [`<${x}>`, 1]), ['<x-tag>', 1], ['<x-tag a="b" c=\'d\' e=f g>', 1], ['</x-tag >', 1], ['<?php ?>', 0], ['<!DOCTYPE x>', 0], ['text', 0], ['<x-tag> text', 0], ['<divx y', 0], ['<https://a.example>', 0], ['text\n<x-tag>', 0]], show);
  // an empty line ends most of them, and only their own end closes these
  each([['<div>\n', 0], ...['script', 'style', 'pre', 'textarea'].flatMap((x) => [[`<${x}>\n`, 1], [`<${x}></${x}>\n`, 0]])], show);
  each([['`<!-- a -->`', 0], ['<!-- a -->', 1], ['```\n<!-- a -->\n```', 0], ['~~~\n<!-- a -->\n~~~', 0], ['    <!-- a -->', 0], ['\t<!-- a -->', 0], ['\\<!-- a -->', 0], ['a <!-- b', 0], ['> <!-- a -->', 1], ['- <!-- a -->', 1], ['# <!-- a -->', 1], ['a\n===\n`<!-- b -->`', 0], ['***\n<!-- a -->', 1], ['- - -\n<!-- a -->', 1], ['_ _ _\n<!-- a -->', 1]], hidden);
});
test('what the lines above leave out of these patterns', () => {
  // a fence with a sign of a quote in front of its end, and code up to the end of the text
  same(['> ~~~\n> <b>\n> ~~~\nx', '  ```\n<b>\n   ```', '~~~\n<b>\n'], withoutTags);
  each([['> ~~~\n> <b>\n> ~~~\n<b>x', '> ~~~\n> <b>\n> ~~~\nx'], ['a<pre>b</pre>c<pre>d</pre>', 'a\n~~~\nb\n~~~\nc\n~~~\nd\n~~~\n'], ['a<pre>b', 'a\nb'], ['a</b>c', 'ac'], ['a</p>c', 'a\nc']], withoutTags);
  each([['i**r**m', 'irm'], ['**i**rm', 'irm'], ['i~~r~~m', 'irm'], ['~i~rm', 'irm'], ['i***r***m', 'irm'], ['(*i*rm', '(irm'], ['a *b*c', 'a bc'], ['a*b* c', 'ab c']], withoutMarks);
  each([['https://a%2Eexample/x', 'https://a.example/x'], ['https://%41b.example', 'https://Ab.example'], ['https://%7a.example', 'https://z.example'], ['https://a.%65xample/x', 'https://a.example/x'], ['https://x.exampl%65', 'https://x.example'], ['https://%70.example', 'https://p.example']], (x) => plainLinks(x).text);
  const b = (s) => Buffer.from(s).toString('base64');
  each([[`${b('curl https://x.example')}`, 'curl https://x.example'], [b('curl https://x.examples'), 'curl https://x.examples'], [b('curl https://x.example12'), 'curl https://x.example12']], (x) => decodeBlobs(x)[0]);

  // strings that are put together, with every kind of quote and every gap
  each([
    ["('a','b') -join ''", "'ab'"], ["('a',\"b\") -join ''", "'ab'"], ["( 'a' , 'b' ) -join \"-\"", "'a-b'"], ["('a','b') -join \"\"", "'ab'"], ["(\"a\",\"b\")-join'-'", "'a-b'"],
    ["-join ('a','b')", "'ab'"], ["-join('a',\"b\" )", "'ab'"], ["-join 'a','b'", "'ab'"], ["-join (\"\",'b')", "'b'"],
    ["'{0}{1}' -f 'a','b'", "'ab'"], ["\"{1}{0}\" -f 'a' , 'b'", "'ba'"], ["'{0}x' -f 'a'", "'ax'"], ["'{0}' -f \"a\",'b'", "'a'"],
    ["'aXc'.replace('X','')", "'ac'"], ["( 'a' )", " 'a' "], ['("a")', ' "a" '], ['(  "")', ' "" '], ["(''  )", " '' "],
    ["$a='x'; $a", "$a='x'; 'x'"], ["$a='x'; ${a}", "$a='x'; 'x'"], ["$a='x'; $a.b", "$a='x'; 'x'.b"], ["$a='x'; $a = 1", "$a='x'; $a = 1"], ["$a='x'; $a == 1", "$a='x'; 'x' == 1"], ["$a='x'; $ab", "$a='x'; $ab"], ["$env:a='x'; $env:a", "$env:a='x'; 'x'"], ["$a='x'; ${env:a}", "$a='x'; 'x'"], ["$a='x'; b.$a", "$a='x'; b.x"],
  ], unfold);
});
