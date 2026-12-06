// Scoring: letter values, length and golden bonuses, streaks and fever,
// and the rank a final score earns.
import { FEVER_STREAK } from './config.js';

/** Points for a word before any multiplier, with the breakdown the game shows. */
export function scoreWord(tiles) {
  let base = 0;
  let goldenBonus = 0;
  for (const tile of tiles) {
    base += tile.value;
    if (tile.golden) goldenBonus += tile.value * 2;
  }
  const lengthBonus = tiles.length >= 7 ? 25 : tiles.length >= 5 ? 10 : 0;
  return { base, goldenBonus, lengthBonus, subtotal: base + goldenBonus + lengthBonus };
}

/** Streak multiplier: +25% a word in a row, up to triple. */
export function streakMultiplier(streak) {
  return 1 + 0.25 * Math.min(Math.max(streak - 1, 0), 8);
}

/** Fever is lit once the streak reaches FEVER_STREAK: double points while it burns. */
export function feverMultiplier(feverSecondsLeft) {
  return feverSecondsLeft > 0 ? 2 : 1;
}

/** The title a final score earns, from sprout to grand lexicrafter. */
export function rankTitle(total) {
  if (total >= 1500) return 'Grand Lexicrafter';
  if (total >= 1000) return 'Word Weaver';
  if (total >= 600) return 'Chain Charmer';
  if (total >= 300) return 'Letter Loomer';
  return 'Word Sprout';
}
