// The letter grid: dealing, popping a word, gravity, and the loom's promise —
// after every word, the letter the chain needs next is woven back into the grid.
import { GRID_COLS, GRID_ROWS, GOLDEN_CHANCE } from './config.js';
import { drawLetter, letterValue } from './letters.js';
import { roll } from './random.js';

let nextTileId = 1;

/** A tile: one letter on the grid. `golden` pays triple, `woven` is the chain's next letter. */
export function makeTile(letter, rng, golden = false) {
  return {
    id: nextTileId,
    letter,
    value: letterValue(letter),
    golden: golden || rng() < GOLDEN_CHANCE,
    woven: false,
    fresh: true,
  };
}

export class Board {
  constructor(rng) {
    this.rng = rng;
    this.tiles = [];
    this.fill();
  }

  fill() {
    nextTileId = 1;
    this.tiles = Array.from({ length: GRID_COLS * GRID_ROWS }, () => makeTile(drawLetter(this.rng), this.rng));
    this.settleFresh();
  }

  /** The letters on the grid, as a flat array of single letters. */
  letters() {
    return this.tiles.map((tile) => tile.letter);
  }

  settleFresh() {
    for (const tile of this.tiles) tile.fresh = false;
  }

  /**
   * Remove the tiles at `path`, let the rest fall, and deal new letters in at the top.
   * When `requiredLetter` is set and no tile carries it afterwards, one tile is rewoven
   * into that letter so the chain can always continue.
   */
  pop(path, requiredLetter) {
    const taken = new Set(path);
    const next = new Array(this.tiles.length).fill(null);
    for (let col = 0; col < GRID_COLS; col += 1) {
      const kept = [];
      for (let row = GRID_ROWS - 1; row >= 0; row -= 1) {
        const tile = this.tiles[row * GRID_COLS + col];
        if (!taken.has(row * GRID_COLS + col)) kept.push(tile);
      }
      let row = GRID_ROWS - 1;
      for (const tile of kept) {
        next[row * GRID_COLS + col] = tile;
        row -= 1;
      }
      while (row >= 0) {
        next[row * GRID_COLS + col] = makeTile(drawLetter(this.rng), this.rng);
        row -= 1;
      }
    }
    this.tiles = next;
    if (requiredLetter) this.weaveRequired(requiredLetter);
  }

  /** Guarantee the chain's next letter is on the grid, glowing as a woven tile. */
  weaveRequired(requiredLetter) {
    for (const tile of this.tiles) tile.woven = false;
    if (this.tiles.some((tile) => tile.letter === requiredLetter)) return;
    const plain = this.tiles.map((tile, i) => (tile.golden ? -1 : i)).filter((i) => i >= 0);
    const pick = plain.length > 0 ? plain[roll(plain.length, this.rng)] : roll(this.tiles.length, this.rng);
    const tile = this.tiles[pick];
    tile.letter = requiredLetter;
    tile.value = letterValue(requiredLetter);
    tile.golden = false;
    tile.woven = true;
  }

  /** Re-deal every tile (a shuffle), keeping the chain's next letter woven in. */
  shuffleAll(requiredLetter) {
    this.tiles = this.tiles.map(() => makeTile(drawLetter(this.rng), this.rng));
    if (requiredLetter) this.weaveRequired(requiredLetter);
  }
}
