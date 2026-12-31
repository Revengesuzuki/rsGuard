// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// The samples carry a "¦" inside every command and address, so nothing in this
// repository works when someone copies it.
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Whether node was started with this file, also on Windows and in a folder with a space in its name. */
export const startedAs = (url) => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(url)); } catch { return false; } };

export function loadCorpus(name) {
  return readFileSync(new URL(`../corpus/${name}.jsonl`, import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => {
    const o = JSON.parse(l);
    for (const k of ['text', 'previous']) if (o[k]) o[k] = o[k].replaceAll('¦', '');
    for (const k in o.ctx) if (typeof o.ctx[k] === 'string') o.ctx[k] = o.ctx[k].replaceAll('¦', '');
    return o;
  });
}
