// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// Usage: npm run use-version 2.6.1
// Lets the examples and the workflows of this repository name another release.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { startedAs } from './corpus.js';
const url = (f) => new URL(`../${f}`, import.meta.url);
const list = (dir) => readdirSync(url(dir)).map((f) => `${dir}/${f}`);

/** Files that somebody copies or that GitHub runs, so the release they name has to be there. */
export const FILES = [...list('examples'), ...list('.github/workflows')];
export const PAGES = ['README.md', ...list('docs').filter((f) => f.endsWith('.md'))];

const NAMED = [
  /(\brsguard(?:\/[\w./-]{1,100})?@)(v?\d[\w.-]*)/gi, // uses: owner/rsguard/some/file.yml@v1.2.3
  /(\brsguard#)(v?\d[\w.-]*)/gi, // npx github:owner/rsguard#v1.2.3
  /(\brsguard\/(?:blob|tree|raw|releases\/tag|releases\/download)\/(?:refs\/tags\/)?)(v?\d[\w.-]*)/gi,
  /(\breplace |followed by "# )(v\d[\w.-]*)/g,
];

/** Every release of rsGuard that this text names. */
export const named = (text) => [...new Set(NAMED.flatMap((re) => [...text.matchAll(re)].map((m) => m[2])))];
export const rename = (text, version) => NAMED.reduce((t, re) => t.replace(re, (_, before) => before + version), text);

if (startedAs(import.meta.url)) {
  const version = /^v?(\d+\.\d+\.\d+(?:-[\w.]+)?)$/.exec(process.argv[2] ?? '')?.[1];
  if (!version) { console.error('Name a version: npm run use-version 2.6.1'); process.exit(2); }
  for (const f of FILES) writeFileSync(url(f), rename(readFileSync(url(f), 'utf8'), `v${version}`));
  console.log(`The examples and workflows name v${version} now.`);
}
