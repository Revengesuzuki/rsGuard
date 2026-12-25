// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// Which release the examples name. One that is not published yet stops every workflow that somebody copies today.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { FILES, PAGES, named, rename } from '../scripts/use-version.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const examples = FILES.filter((f) => f.startsWith('examples/'));

test('package and extension have the same version', () => {
  assert.equal(JSON.parse(read('extension/manifest.json')).version_name, JSON.parse(read('package.json')).version);
});
test('the examples and the workflows name one release, and always the tag', () => {
  for (const f of [...examples, '.github/workflows/guard.yml', '.github/workflows/rsguard-try.yml']) assert.ok(named(read(f)).length, f);
  const all = new Set(FILES.flatMap((f) => named(read(f))));
  assert.equal(all.size, 1, [...all].join(', '));
  assert.match([...all][0], /^v\d/);
  // A branch can have the name of the tag, and the pages of GitHub would show the branch. "refs/tags/" always means the release.
  for (const f of FILES) assert.doesNotMatch(read(f), /\brsguard\/(?:blob|tree)\/v?\d/i, f);
});
test('no page and no example names a release that is not published', (t) => {
  const git = spawnSync('git', ['ls-remote', '--tags', 'https://github.com/Revengesuzuki/rsGuard.git'], { encoding: 'utf8', timeout: 30_000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
  const tags = new Set([...(git.stdout ?? '').matchAll(/refs\/tags\/([^\s^]+)/g)].map((m) => m[1]));
  if (!tags.size && !process.env.CI) { t.skip('GitHub cannot be reached'); return; }
  assert.ok(tags.size, `the tags could not be read: ${git.stderr}`);
  for (const f of [...FILES, ...PAGES]) {
    for (const v of named(read(f))) assert.ok(tags.has(v), `${f} names ${v}, which is not published. Publish the release first, or run: npm run use-version <the last published version>`);
  }
});
test('every way to name a release is found and changed', () => {
  const lines = ['uses: Revengesuzuki/rsguard@v1.0.0', 'uses: Revengesuzuki/rsguard/.github/workflows/guard.yml@v1.0.0', 'https://github.com/Revengesuzuki/rsGuard/blob/refs/tags/v1.0.0/.github/workflows/guard.yml', 'https://github.com/Revengesuzuki/rsGuard/releases/tag/v1.0.0',
    'npx github:Revengesuzuki/rsGuard#v1.0.0 check a.txt', '# Safer: replace v1.0.0 with the full commit SHA of the release, followed by "# v1.0.0".'];
  for (const line of lines) {
    assert.deepEqual(named(line), ['v1.0.0'], line);
    assert.equal(rename(line, 'v2.0.0-beta.1'), line.replaceAll('v1.0.0', 'v2.0.0-beta.1'));
  }
  for (const line of ['uses: actions/checkout@v5', 'uses: Revengesuzuki/rsguard@main', 'restore-keys: rsguard-state-', '# v6.1.0', 'https://github.com/Revengesuzuki/rsguard/releases/latest']) assert.equal(rename(line, 'v9.9.9'), line);
});
