// Letters: what each letter is worth, and how often it is dealt.
// Values follow the familiar Scrabble scale; the bag follows English frequency.
export const LETTER_VALUES = {
  a: 1, b: 3, c: 3, d: 2, e: 1, f: 4, g: 2, h: 4, i: 1, j: 8, k: 5, l: 1, m: 3,
  n: 1, o: 1, p: 3, q: 10, r: 1, s: 1, t: 1, u: 1, v: 4, w: 4, x: 8, y: 4, z: 10,
};

/** Letter counts in the dealing bag (Scrabble's distribution). */
const BAG_COUNTS = {
  a: 9, b: 2, c: 2, d: 4, e: 12, f: 2, g: 3, h: 2, i: 9, j: 1, k: 1, l: 4, m: 2,
  n: 6, o: 8, p: 2, q: 1, r: 6, s: 4, t: 6, u: 4, v: 2, w: 2, x: 1, y: 2, z: 1,
};

export const LETTER_BAG = Object.entries(BAG_COUNTS).flatMap(([letter, count]) => Array(count).fill(letter));

/** What a letter is worth. */
export function letterValue(letter) {
  return LETTER_VALUES[letter] ?? 1;
}

/** Deal one letter from the bag with `rng`. */
export function drawLetter(rng) {
  return LETTER_BAG[Math.floor(rng() * LETTER_BAG.length)];
}
