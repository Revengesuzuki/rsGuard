// Samples are stored with a "¦" inside commands and addresses, so nothing in
// this repository works when copied. It is removed only in memory.
import { readFileSync } from 'node:fs';
export function loadCorpus(name) {
  return readFileSync(new URL(`../corpus/${name}.jsonl`, import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => {
    const o = JSON.parse(l);
    for (const k of ['text', 'previous']) if (o[k]) o[k] = o[k].replaceAll('¦', '');
    return o;
  });
}
