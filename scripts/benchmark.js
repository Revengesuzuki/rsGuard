// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// Usage: node scripts/benchmark.js [--verbose]
import { analyze, verdict } from '../engine/detector.js';
import { loadCorpus } from './corpus.js';

export function runBenchmark() {
  const rows = [];
  for (const set of ['malicious', 'benign']) {
    for (const s of loadCorpus(set)) {
      // worst case for harmless posts: a two-day-old account that replied after 30 seconds
      const ctx = { repo: 'acme/app', ...(set === 'benign' ? { accountAgeDays: 2, replySeconds: 30 } : {}), ...s.ctx, previousBody: s.previous };
      const r = analyze(s.text, ctx);
      rows.push({ set, id: s.id, family: s.family, expect: s.expect, got: verdict(r), score: r.score, signals: r.signals.map((x) => x.id) });
    }
  }
  return rows;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rows = runBenchmark();
  const bad = rows.filter((r) => r.set === 'malicious');
  const good = rows.filter((r) => r.set === 'benign');
  const n = (list, f) => list.filter(f).length;
  console.log(`Malicious samples: ${bad.length}  flagged ${n(bad, (r) => r.got !== 'clean')}  would be hidden ${n(bad, (r) => r.got === 'malicious')}`);
  console.log(`Harmless samples:  ${good.length}  flagged ${n(good, (r) => r.got !== 'clean')}  would be hidden ${n(good, (r) => r.got === 'malicious')}`);
  for (const r of rows.filter((x) => x.got !== x.expect || process.argv.includes('--verbose'))) {
    console.log(`${r.got === r.expect ? 'ok  ' : 'DIFF'} ${r.id}: expected ${r.expect}, got ${r.got} (${r.score}) ${r.signals.join(', ')}`);
  }
}
