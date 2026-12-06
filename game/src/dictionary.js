// The wordbook: lookups, prefix checks and the grid search behind hints.
// The words themselves live in wordlist.min.js (vendored frequency data).
import { WORDS } from './wordlist.min.js';
import { GRID_COLS, GRID_ROWS, MAX_WORD, MIN_WORD } from './config.js';

export const WORD_SET = new Set(WORDS);

/** Every prefix of every word, so the grid search can prune dead paths early. */
const PREFIX_SET = new Set();
for (const word of WORDS) {
  for (let end = 1; end < word.length; end += 1) PREFIX_SET.add(word.slice(0, end));
}

/** True when `word` is a word the game accepts. */
export function isWord(word) {
  return word.length >= MIN_WORD && WORD_SET.has(word);
}

/** True when some word starts with `prefix`. */
export function isPrefix(prefix) {
  return PREFIX_SET.has(prefix);
}

/** The 8 neighbours (with diagonals) of a grid cell, as flat indices. */
export function neighbours(index) {
  const col = index % GRID_COLS;
  const row = Math.floor(index / GRID_COLS);
  const out = [];
  for (let dc = -1; dc <= 1; dc += 1) {
    for (let dr = -1; dr <= 1; dr += 1) {
      if (dc === 0 && dr === 0) continue;
      const c = col + dc;
      const r = row + dr;
      if (c >= 0 && c < GRID_COLS && r >= 0 && r < GRID_ROWS) out.push(r * GRID_COLS + c);
    }
  }
  return out;
}

/**
 * Every word the grid can spell right now, as { word, path } with the tiles used.
 * `requiredLetter` (the chain rule) narrows the first tile when set; paths stop at
 * MAX_WORD letters. The search prunes on prefixes, so it finishes in milliseconds.
 */
export function findWords(letters, requiredLetter) {
  const found = new Map();
  const visited = new Array(letters.length).fill(false);
  const path = [];
  const walk = (word) => {
    if (word.length >= MIN_WORD && WORD_SET.has(word) && !found.has(word)) {
      found.set(word, { word, path: [...path] });
    }
    if (word.length >= MAX_WORD) return;
    const last = path[path.length - 1];
    for (const next of neighbours(last)) {
      if (visited[next]) continue;
      const longer = word + letters[next];
      if (!isPrefix(longer) && !WORD_SET.has(longer)) continue;
      visited[next] = true;
      path.push(next);
      walk(longer);
      path.pop();
      visited[next] = false;
    }
  };
  for (let start = 0; start < letters.length; start += 1) {
    if (requiredLetter && letters[start] !== requiredLetter) continue;
    visited[start] = true;
    path.push(start);
    walk(letters[start]);
    path.pop();
    visited[start] = false;
  }
  return [...found.values()];
}
