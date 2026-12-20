/** Word 3-grams with addresses, numbers and code removed, so templates still match. */
function shingles(text) {
  const words = text.toLowerCase().replace(/`[^`]{0,2000}`/g, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/[^\p{L}\s]+/gu, ' ').split(/\s+/).filter(Boolean).slice(0, 400);
  const out = new Set();
  for (let i = 0; i + 2 < words.length; i++) out.add(`${words[i]} ${words[i + 1]} ${words[i + 2]}`);
  return out;
}

/**
 * Find posts whose wording repeats in at least `min` different threads.
 * @param {{text: string, thread: string}[]} posts
 * @returns {Set<number>} indexes of the repeated posts
 */
export function repeatedPosts(posts, { threshold = 0.6, min = 3 } = {}) {
  const sets = posts.slice(0, 400).map((p) => shingles(p.text));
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
