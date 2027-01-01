// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// Packs rsGuard, installs that package into an empty folder, and lets it read this commit twice: from GitHub with
// `repo`, and from the disk with `folder`. Both have to say the same.
// GITHUB_REPOSITORY=owner/name node scripts/repo-check.js
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const repo = process.env.GITHUB_REPOSITORY;
if (!repo) throw new Error('Set GITHUB_REPOSITORY to owner/name.');
const windows = process.platform === 'win32';
const dir = mkdtempSync(join(tmpdir(), 'rsguard-check-'));
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1e8 });
// npm is a .cmd on Windows, which only a shell starts. Every word below is written here, apart from the folders of this script.
const npm = (args, cwd) => execFileSync('npm', args.map((x) => (windows ? `"${x}"` : x)), { cwd, encoding: 'utf8', shell: windows, stdio: ['ignore', 'pipe', 'inherit'] });

try {
  const commit = git('rev-parse', 'HEAD').trim();
  npm(['pack', '--pack-destination', dir], process.cwd());
  const app = join(dir, 'app');
  mkdirSync(app);
  writeFileSync(join(app, 'package.json'), '{"private":true}');
  npm(['install', '--ignore-scripts', '--no-audit', '--no-fund', join(dir, readdirSync(dir).find((x) => x.endsWith('.tgz')))], app);
  // the files of the commit, with the ends of the lines as Git keeps them
  const copy = join(dir, 'copy');
  git('-c', 'core.autocrlf=false', 'worktree', 'add', '--detach', copy, commit);
  rmSync(join(copy, '.git'));
  const cli = join(app, 'node_modules', 'rsguard', 'bin', 'rsguard.js');
  const run = (...args) => {
    const r = spawnSync(process.execPath, [cli, ...args, '--json'], { cwd: app, encoding: 'utf8', maxBuffer: 1e8 });
    assert.ok(r.stdout, r.stderr);
    const { found, runs, unread, read, others, stopped, commit: at } = JSON.parse(r.stdout);
    const sorted = (list) => list.map((x) => JSON.stringify(x)).sort();
    return { at, code: r.status, all: { read, others, stopped, found: sorted(found), runs: sorted(runs), unread: sorted(unread) } };
  };
  const online = run('repo', repo, '--ref', commit);
  const local = run('folder', copy);
  assert.equal(online.at, commit);
  assert.deepEqual(online.all, local.all);
  assert.equal(online.code, local.code);
  assert.ok(online.all.read > 50 && !online.all.stopped);
  console.log(`repo and folder say the same about ${commit}: ${online.all.read} files read, ${online.all.found.length} to look at, ${online.all.unread.length} not read`);
} finally {
  rmSync(dir, { recursive: true, force: true });
  git('worktree', 'prune');
}
