// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// rsGuard must not do any harm itself: to files, to the memory of a computer, or to the log that it writes to.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { lstatSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { State } from '../src/memory.js';

const CLI = fileURLToPath(new URL('../bin/rsguard.js', import.meta.url));
const windows = process.platform === 'win32';
const folder = (t) => { const dir = mkdtempSync(join(tmpdir(), 'rsguard-')); t.after(() => rmSync(dir, { recursive: true, force: true })); return dir; };
const save = (path) => { const s = new State(path, '9.9.9'); s.set(1, { head: 'a', base: 'b' }); s.save(); };

test('a state file never replaces a file of somebody else', (t) => {
  const dir = folder(t);
  for (const text of ['{"name":"my project"}', 'plain words', '[1,2]', 'null', '"x"']) {
    writeFileSync(join(dir, 'a'), text);
    assert.throws(() => save(join(dir, 'a')), /not from rsGuard/);
    assert.equal(readFileSync(join(dir, 'a'), 'utf8'), text);
  }
  assert.throws(() => save(dir), /cannot be read, so it was left/);
  // a new one, an empty one, an old one and one that was cut off are fine
  for (const text of [null, '', ' \n', '{"version":"1.0.0","last":1,"pulls":[]}', '{"version":"1.0.0","last":1,"pul']) {
    rmSync(join(dir, 'b'), { force: true });
    if (text !== null) writeFileSync(join(dir, 'b'), text);
    save(join(dir, 'b'));
    assert.equal(new State(join(dir, 'b'), '9.9.9').get(1).head, 'a');
  }
  assert.deepEqual(readdirSync(dir).sort(), ['a', 'b']);
});
test('a state file that is a link does not write to where the link leads', { skip: windows && 'needs a right that Windows seldom gives' }, (t) => {
  const dir = folder(t);
  for (const text of ['precious', '{"version":"1.0.0","last":1,"pulls":[]}']) {
    writeFileSync(join(dir, 'outside'), text);
    rmSync(join(dir, 'link'), { force: true });
    symlinkSync(join(dir, 'outside'), join(dir, 'link'));
    try { save(join(dir, 'link')); } catch (e) { assert.match(e.message, /not from rsGuard/); }
    assert.equal(readFileSync(join(dir, 'outside'), 'utf8'), text);
  }
  assert.equal(lstatSync(join(dir, 'link')).isSymbolicLink(), false);
});
test('an input without an end stops the program before it fills the memory', { timeout: 60_000 }, async (t) => {
  const p = spawn(process.execPath, ['--max-old-space-size=512', CLI, 'check', '-'], { stdio: ['pipe', 'ignore', 'pipe'] });
  t.after(() => p.kill());
  let said = '';
  p.stderr.on('data', (x) => { said += x; });
  p.stdin.on('error', () => {}); // it has stopped reading
  const more = Buffer.alloc(1_000_000, 'honest words ');
  let sent = 0;
  let over = false;
  const done = new Promise((r) => { p.on('close', (code) => { over = true; r(code); }); });
  while (!over && sent < 500) { sent++; if (!p.stdin.write(more)) await Promise.race([new Promise((r) => { p.stdin.once('drain', r); }), done]); }
  p.stdin.end();
  assert.equal(await done, 2);
  assert.match(said, /larger than 64 MB/);
  assert.ok(sent < 200, `${sent} MB were taken`);
});
test('the name of a file gives no orders to a terminal or to GitHub', { skip: windows && 'Windows allows no such names' }, (t) => {
  const dir = folder(t);
  for (const name of ['::error::x', ' ::stop-commands::x', 'a\n::add-mask::e', '\x1b[2Jx', 'a##[add-mask]e', '\x9b2J']) {
    writeFileSync(join(dir, name), '');
    for (const file of [name, `${name}-missing`]) {
      const { status, stderr } = spawnSync(process.execPath, [CLI, 'check', file], { cwd: dir, encoding: 'utf8' });
      assert.equal(status, 2);
      assert.doesNotMatch(stderr, /^\s*::|##\[|[\0-\x09\x0b-\x1f\x7f-\x9f]/m, JSON.stringify(stderr));
    }
  }
});
