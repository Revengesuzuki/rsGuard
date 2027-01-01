// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// Reads the files of a project into memory. Nothing is written, started or opened behind a link.
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { open, readdir, readlink } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { createGunzip } from 'node:zlib';
import { BINARY } from '../engine/files.js';
import { GIT_STORE, inspectProject, isRead, isSpecial } from '../engine/project.js';
import { decode } from './scan.js';

export const LIMITS = {
  file: 3_000_000, // bytes of one file
  total: 150_000_000, // of all that are read
  entries: 300_000, // files and folders
  unpacked: 3_000_000_000, // of an archive, also of what is not read
  extra: 200, // files that GitHub is asked for one by one
};
const MB = 1_000_000;
const tooLarge = (limits) => `larger than ${limits.file / MB} MB`;
const PICTURE = /^(?:wOF[2F]|OTTO|ttcf|true|\0\x01\0\0|\x89PNG|GIF8|\xff\xd8|RIFF|\0\0\x01\0|[^]{4}ftyp|ID3|\xff[\xf0-\xff]|OggS|BM|[^]{34}LP)/;

const PROGRAM = /^(?:\x7fELF|MZ|PK\x03\x04|[\xce\xcf]\xfa\xed\xfe|\xca\xfe\xba\xbe)/; // of Linux, Windows, Java and a Mac
const HEAD = 40; // bytes that tell what a picture is
const isPicture = (bytes, path) => BINARY.test(path) && PICTURE.test(bytes.toString('latin1', 0, HEAD));
/** The text of a file. Undefined for a picture, a font or a sound that is one. */
function textOf(bytes, path) {
  if (isPicture(bytes, path)) return undefined;
  // a zero in a comment does not keep a program from running
  return decode(bytes) ?? new TextDecoder().decode(bytes).replace(/\0/g, ' ');
}

/** Takes the files one after the other and keeps those that matter, as long as there is room. */
class Shelf {
  constructor(limits) { this.limits = limits; this.files = []; this.others = 0; this.size = 0; this.rest = new Set(); }

  /** A file that is not read. Something in the project can still start it, and then it is asked for by its name. */
  other(path) { this.others++; if (path) this.rest.add(path); }

  /** The same for a file of Git, which is not one of the project and is not counted. */
  ofGit(path) { this.rest.add(path); }

  no(path, why) { this.files.push({ path, text: null, why }); }

  link(path, link) { this.files.push({ path, link }); }

  /** Is there room for a file of this size? If not, it is named. */
  takes(path, size) {
    if (size > this.limits.file) { this.no(path, tooLarge(this.limits)); return false; }
    if (this.size + size > this.limits.total) { this.no(path, `more than ${this.limits.total / MB} MB of code`); return false; }
    return true;
  }

  /** How many bytes of a file to read. The start of a large picture is enough to know it. */
  wants(path, size) { return BINARY.test(path) && size > this.limits.file ? HEAD : this.takes(path, size) ? size : 0; }

  put(path, bytes, size = bytes.length) {
    if (size > bytes.length) { if (isPicture(bytes, path)) this.other(); else this.no(path, tooLarge(this.limits)); return; }
    const text = textOf(bytes, path);
    if (text === undefined) { this.other(); return; }
    this.size += bytes.length;
    if (this.rest.has(path) && PROGRAM.test(bytes.toString('latin1', 0, HEAD))) { this.no(path, 'starts by itself and is a program, not a text'); return; }
    const asked = this.rest.delete(path);
    if (asked && !IN_GIT.test(path)) this.others--;
    this.files.push({ path, text, ...(asked && { asked }) });
    if (asked && bytes.includes(0)) this.no(path, 'starts by itself and is not only text');
  }
}

const asProject = (shelf, more) => ({ files: shelf.files, rest: shelf.rest, more, get others() { return shelf.others; } });

const MOST_ASKED = 200;
/** inspectProject, after the files were read that something starts although their names do not say that they are code. */
export async function inspect(project) {
  const asked = new Set();
  for (let round = 0; round < 6 && project.rest.size; round++) {
    const wants = inspectProject(project.files, { rest: project.rest, quick: true }).wants.filter((x) => !asked.has(x)).slice(0, MOST_ASKED - asked.size);
    if (!wants.length) break;
    for (const x of wants) asked.add(x);
    await project.more(wants);
  }
  const { wants, ...result } = inspectProject(project.files, { rest: project.rest });
  const said = new Set(result.unread.map((x) => x.file));
  for (const file of wants) if (!said.has(file)) result.unread.push({ file, why: 'something starts it, and it was not read' });
  return result;
}

/* ---------- a folder ---------- */

const SKIPPED = 'node_modules';
// of the folder .git only the settings and the hooks start something by themselves, the rest is only known by name
const IN_GIT = /(?:^|\/)\.git\//i;
const OF_GIT = /(?:^|\/)\.git\/(?:modules\/(?:.+\/)?)?(?:config(?:\.worktree)?|commondir|hooks\/(?![^/]+\.sample$)[^/]+)$/i;

async function readFile(path, max, head) {
  // the kind of the file could have changed since its folder was read
  const file = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
  try {
    if (!(await file.stat()).isFile()) return undefined;
    const parts = [];
    let size = 0;
    for (;;) {
      const { bytesRead, buffer } = await file.read(Buffer.alloc(Math.min(65_536, max + 1 - size)), 0, null, null);
      if (!bytesRead) return Buffer.concat(parts);
      parts.push(buffer.subarray(0, bytesRead));
      if ((size += bytesRead) > max) return head ? { start: Buffer.concat(parts).subarray(0, HEAD) } : null;
    }
  } finally { await file.close(); }
}

/** @returns {{files: object[], others: number, skipped: string[], stopped?: string}} `files` for inspectProject, how many more there are, and which folders were left out */
export async function readFolder(dir, limits = LIMITS) {
  const shelf = new Shelf(limits);
  const skipped = [];
  const wanted = [];
  let stopped;
  let entries = 0;
  const folders = [''];
  while (folders.length && !stopped) {
    const at = folders.pop();
    let list;
    try { list = await readdir(join(dir, at), { withFileTypes: true }); } catch (e) {
      if (!at) throw e;
      shelf.no(at, e.code);
      continue;
    }
    for (const e of list) {
      const path = at ? `${at}/${e.name}` : e.name;
      if (++entries > limits.entries) { stopped = `the folder has more than ${limits.entries} files`; break; }
      const git = IN_GIT.test(path);
      if (e.isSymbolicLink()) {
        try { shelf.link(path, await readlink(join(dir, path))); } catch (x) { shelf.no(path, x.code); }
      } else if (e.isDirectory()) {
        if (e.name === SKIPPED) skipped.push(path);
        else if (!GIT_STORE.test(path)) folders.push(path);
      } else if (git && !OF_GIT.test(path)) { if (e.isFile()) shelf.ofGit(path); } else if (!git && !isRead(path)) shelf.other(path); else if (e.isFile()) wanted.push(path);
      else shelf.no(path, 'not a regular file');
    }
  }
  // when there is too much, the files that start something come first
  const [first, rest] = [wanted.filter(isSpecial).sort(), wanted.filter((p) => !isSpecial(p)).sort()];
  const take = async (path) => {
    if (!shelf.takes(path, 0)) return;
    try {
      const bytes = await readFile(join(dir, path), limits.file, BINARY.test(path));
      if (bytes === undefined) shelf.no(path, 'not a regular file');
      else if (bytes === null) shelf.no(path, tooLarge(limits));
      else if (bytes.start) shelf.put(path, bytes.start, Infinity);
      else if (shelf.takes(path, bytes.length)) shelf.put(path, bytes);
    } catch (e) { shelf.no(path, e.code === 'ELOOP' ? 'a link' : e.code); }
  };
  for (const path of [...first, ...rest]) await take(path);
  return Object.assign(asProject(shelf, async (paths) => { for (const path of paths) await take(path); }), { skipped: skipped.sort() }, stopped && { stopped });
}

/* ---------- a repository on GitHub ---------- */

class Stop extends Error {}
const word = (b, from, to) => { const x = b.toString('utf8', from, to); const end = x.indexOf('\0'); return end < 0 ? x : x.slice(0, end); };

/** The entries of a tar archive. `wants(path, size)` says how many bytes of a file to keep. */
async function* unpack(stream, wants, limits) {
  let have = Buffer.alloc(0);
  let total = 0;
  const parts = stream[Symbol.asyncIterator]();
  /** The next `n` bytes, or how many there were when `drop` is set and nothing has to be kept. */
  const next = async (n, drop) => {
    const kept = [];
    let left = n;
    while (left) {
      if (!have.length) {
        const { value, done } = await parts.next();
        if (done) { if (left === n && n === 512) return null; throw new Stop('the archive ends too early'); }
        have = value;
        total += value.length;
        if (total > limits.unpacked) throw new Stop(`the archive holds more than ${limits.unpacked / MB} MB`);
      }
      const part = have.subarray(0, left);
      have = have.subarray(part.length);
      left -= part.length;
      if (!drop) kept.push(part);
    }
    return Buffer.concat(kept);
  };
  let more = {};
  for (let entries = 0; ; entries++) {
    if (entries > limits.entries) throw new Stop(`the archive has more than ${limits.entries} files`);
    const h = await next(512);
    if (!h || h.every((x) => !x)) return;
    if (h.toString('latin1', 257, 262) !== 'ustar') throw new Stop('the archive is not one that rsGuard can read');
    const size = more.size ?? parseInt(word(h, 124, 136).trim() || '0', 8);
    if (!(size >= 0)) throw new Stop('the archive is damaged');
    const type = String.fromCharCode(h[156]);
    const padded = Math.ceil(size / 512) * 512;
    if (type === 'x' || type === 'g' || type === 'L' || type === 'K') {
      if (size > MB) throw new Stop('the archive is damaged');
      const text = (await next(padded)).toString('utf8', 0, size);
      if (type === 'L') more.path = text.replace(/\0[^]*/, '');
      if (type === 'K') more.link = text.replace(/\0[^]*/, '');
      if (type === 'x') for (const m of paxOf(text)) { if (m[0] === 'path') [, more.path] = m; if (m[0] === 'linkpath') [, more.link] = m; if (m[0] === 'size') more.size = Number(m[1]); }
      continue;
    }
    const prefix = word(h, 345, 500);
    const path = (more.path ?? (prefix ? `${prefix}/` : '') + word(h, 0, 100)).replace(/^[^/]*\/?/, ''); // all of it is in one folder with the name of the commit
    const link = more.link ?? word(h, 157, 257);
    more = {};
    const keep = (type === '0' || type === '\0') && path ? wants(path, size) : 0;
    const bytes = await next(keep);
    await next(padded - keep, true);
    if (path) yield { path, type, link, size, bytes: keep || !size ? bytes : null };
  }
}
/** "18 path=some/file\n", where the number is the length of all of it in bytes */
function* paxOf(text) {
  let b = Buffer.from(text);
  while (b.length) {
    const n = parseInt(b.toString('latin1', 0, 20), 10);
    if (!(n > 0)) return;
    const m = /^\d+ ([^=]+)=([^]*)\n$/.exec(b.toString('utf8', 0, n));
    if (m) yield [m[1], m[2]];
    b = b.subarray(n);
  }
}

const shaOf = (bytes) => createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
const sameAs = (bytes, sha) => shaOf(bytes) === sha || (bytes.includes('\r\n') && shaOf(Buffer.from(bytes.toString('latin1').replaceAll('\r\n', '\n'), 'latin1')) === sha);

/**
 * A repository in three requests: the commit, the list of its files and the archive. A repository can keep files out of its own
 * archive or change them there, so whatever differs from the list is asked for one by one.
 */
export async function readRepo(gh, repo, { ref = 'HEAD', limits = LIMITS } = {}) {
  const { sha: commit } = await gh.request('GET', `/repos/${repo}/commits/${encodeURIComponent(ref)}`);
  const list = await gh.request('GET', `/repos/${repo}/git/trees/${commit}?recursive=1`);
  const shelf = new Shelf(limits);
  let stopped = list.truncated ? 'GitHub cut the list of files off' : undefined;
  const tree = new Map(list.tree.filter((x) => x.type !== 'tree').map((x) => [x.path, x]));
  const skipped = new Set();
  const inPackages = (path) => { const m = /^(?:.*?\/)?node_modules(?=\/)/.exec(path); if (m) skipped.add(m[0]); return !!m; };
  const seen = new Set();
  const changed = [];
  try {
    const packed = Readable.fromWeb(await gh.archive(`/repos/${repo}/tarball/${commit}`));
    const stream = createGunzip();
    packed.on('error', (e) => stream.destroy(e));
    try {
      for await (const f of unpack(packed.pipe(stream), (path, size) => (!inPackages(path) && isRead(path) ? shelf.wants(path, size) : 0), limits)) {
        if (f.type === '5') continue;
        seen.add(f.path);
        if (f.type === '2') { if (!inPackages(f.path)) shelf.link(f.path, f.link); continue; }
        if (!f.bytes || !isRead(f.path) || inPackages(f.path)) { if (!inPackages(f.path) && !isRead(f.path)) shelf.other(f.path); continue; }
        const known = tree.get(f.path);
        if (f.size > f.bytes.length) shelf.put(f.path, f.bytes, f.size);
        else if (known && !sameAs(f.bytes, known.sha)) changed.push(known);
        else shelf.put(f.path, f.bytes);
      }
    } finally { packed.destroy(); stream.destroy(); }
  } catch (e) {
    if (e.status) throw e;
    stopped ??= e instanceof Stop ? e.message : `the archive could not be read (${e.cause?.code ?? e.code ?? e.message})`;
  }
  let asked = 0;
  const missing = [...tree.values()].filter((x) => !seen.has(x.path) && !inPackages(x.path));
  const take = async (x, link) => {
    if (!shelf.takes(x.path, x.size ?? 0)) return;
    if (asked++ >= limits.extra) { shelf.no(x.path, 'missing in the archive'); return; }
    try {
      const bytes = await gh.raw(`/repos/${repo}/git/blobs/${x.sha}`, limits.file);
      if (!bytes) shelf.no(x.path, tooLarge(limits)); else if (link) shelf.link(x.path, bytes.toString()); else shelf.put(x.path, bytes);
    } catch (e) { shelf.no(x.path, e.message); }
  };
  for (const x of [...changed, ...missing.sort((a, b) => isSpecial(b.path) - isSpecial(a.path))]) {
    if (x.type === 'commit') { shelf.no(x.path, 'another repository that belongs to this one'); continue; }
    const link = x.mode === '120000';
    if (!link && !isRead(x.path)) { shelf.other(x.path); continue; }
    if (stopped && !isSpecial(x.path)) { shelf.no(x.path, 'missing in the archive'); continue; }
    await take(x, link);
  }
  // what the archive held of these was not kept
  const more = async (paths) => { for (const path of paths) { const x = tree.get(path); if (x) await take(x); else shelf.no(path, 'not in the list of files'); } };
  return Object.assign(asProject(shelf, more), { skipped: [...skipped].sort(), commit }, stopped && { stopped });
}
