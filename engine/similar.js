// rsGuard. Copyright (C) 2026 Revengesuzuki
// SPDX-License-Identifier: GPL-3.0-or-later
// Additional terms: see NOTICE

// Chinese, Japanese and Thai have no spaces between words, so there each letter counts as one
const NO_SPACES = /[\u0e00-\u0e7f\u3041-\u30ff\u3400-\u9fff]/g;

// three words at a time, without links, numbers and code, since those change per post
function shingles(text) {
  const words = text.toLowerCase().replace(/`[^`]{0,2000}`/g, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/[^\p{L}\s]+/gu, ' ').replace(NO_SPACES, ' $& ').split(/\s+/).filter(Boolean).slice(0, 400);
  const out = new Set();
  for (let i = 0; i + 2 < words.length; i++) out.add(`${words[i]} ${words[i + 1]} ${words[i + 2]}`);
  return out;
}

/**
 * Posts that one author repeats, with nearly the same wording, in at least `min` threads.
 * Copies by others do not count, or anyone could make an honest post look bad.
 * @param {{text: string, thread: string, author?: string}[]} posts
 * @returns {Set<number>} indexes of the repeated posts
 */
export function repeatedPosts(posts, { threshold = 0.6, min = 3 } = {}) {
  const out = new Set();
  const byAuthor = new Map();
  posts.forEach((p, i) => { if (p.author) byAuthor.set(p.author, [...(byAuthor.get(p.author) ?? []), i]); });
  // one author at a time, so that a crowd of other posts does not hide them. Nobody needs more than 200 to be found.
  for (const own of byAuthor.values()) if (own.length >= min) for (const i of repeated(own.slice(0, 200).map((n) => posts[n]), threshold, min)) out.add(own[i]);
  return out;
}

function repeated(posts, threshold, min) {
  const sets = posts.map((p) => shingles(p.text));
  const out = new Set();
  for (let i = 0; i < sets.length; i++) {
    if (sets[i].size < 5) continue;
    const threads = new Set([posts[i].thread]);
    for (let j = 0; j < sets.length; j++) {
      if (i === j || sets[j].size < 5) continue;
      let same = 0;
      for (const s of sets[i]) if (sets[j].has(s)) same++;
      if (same / (sets[i].size + sets[j].size - same) >= threshold) threads.add(posts[j].thread);
    }
    if (threads.size >= min) out.add(i);
  }
  return out;
}
