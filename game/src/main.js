// CHAINSPELL: the game itself — state, rules, timer and the chain.
// The twist: every word must begin with the last letter of the word before it,
// and the loom always weaves that letter back into the grid.
import { Board } from './board.js';
import { findWords, isWord } from './dictionary.js';
import { isNextTile, attachBoardInput, attachKeyboard } from './input.js';
import { Sound } from './audio.js';
import { Renderer } from './render.js';
import { stageShot } from './shots.js';
import { feverMultiplier, scoreWord, streakMultiplier } from './scoring.js';
import { makeRng } from './random.js';
import {
  FEVER_SECONDS, FEVER_STREAK, GRID_COLS, HINT_COOLDOWN_SECONDS, MIN_WORD, ROUND_SECONDS,
  ROUND_TARGETS, ROUNDS, SHOT_SEED, SHUFFLES_PER_ROUND, TARGET_BONUS,
} from './config.js';

const PRAISE = ['Lovely!', 'Sharp!', 'Wordsmith!', 'Brilliant link!', 'Neatly woven!'];

function loadBest() {
  try {
    return Number(localStorage.getItem('chainspell-best') ?? 0) || 0;
  } catch {
    return 0;
  }
}

function loadMuted() {
  try {
    return localStorage.getItem('chainspell-muted') === '1';
  } catch {
    return false;
  }
}

export class Game {
  constructor(seed, quiet = false) {
    this.rng = makeRng(seed);
    this.sound = new Sound();
    this.quiet = quiet;
    this.board = new Board(this.rng);
    this.boardVersion = 0;
    this.screen = 'title';
    this.round = 1;
    this.timeLeft = ROUND_SECONDS;
    this.roundScore = 0;
    this.totalScore = 0;
    this.words = [];
    this.streak = 0;
    this.bestStreak = 0;
    this.feverLeft = 0;
    this.lastWord = '';
    this.requiredLetter = null;
    this.path = [];
    this.hintPath = [];
    this.hintUntil = 0;
    this.hintCooldown = 0;
    this.shufflesLeft = SHUFFLES_PER_ROUND;
    this.targetHit = false;
    this.roundScores = [];
    this.attempts = 0;
    this.accepted = 0;
    this.elapsed = 0;
    this.best = loadBest();
    this.muted = loadMuted();
    this.sound.muted = this.muted || quiet;
    /** Set by boot: the renderer that shows this game. */
    this.renderer = null;
  }

  /** Back to the title screen. */
  toTitle() {
    this.screen = 'title';
  }

  /** A fresh game: round 1, empty score, new letters. */
  newGame() {
    this.board = new Board(this.rng);
    this.boardVersion += 1;
    this.screen = 'play';
    this.round = 1;
    this.timeLeft = ROUND_SECONDS;
    this.roundScore = 0;
    this.totalScore = 0;
    this.words = [];
    this.streak = 0;
    this.bestStreak = 0;
    this.feverLeft = 0;
    this.lastWord = '';
    this.requiredLetter = null;
    this.path = [];
    this.hintPath = [];
    this.hintCooldown = 0;
    this.shufflesLeft = SHUFFLES_PER_ROUND;
    this.targetHit = false;
    this.roundScores = [];
    this.attempts = 0;
    this.accepted = 0;
  }

  /** Set up round `n` with fresh letters and a free first word. */
  startRound(n) {
    this.round = n;
    this.board = new Board(this.rng);
    this.boardVersion += 1;
    this.screen = 'play';
    this.timeLeft = ROUND_SECONDS;
    this.roundScore = 0;
    this.streak = 0;
    this.feverLeft = 0;
    this.lastWord = '';
    this.requiredLetter = null;
    this.path = [];
    this.hintPath = [];
    this.hintCooldown = 0;
    this.shufflesLeft = SHUFFLES_PER_ROUND;
    this.targetHit = false;
  }

  /** Advance the clock: timer, fever, hint cooldown. Ends the round at zero. */
  tick(dt) {
    if (this.screen !== 'play') return;
    this.elapsed += dt;
    this.timeLeft -= dt;
    this.feverLeft = Math.max(0, this.feverLeft - dt);
    this.hintCooldown = Math.max(0, this.hintCooldown - dt);
    if (this.hintPath.length > 0 && this.elapsed > this.hintUntil) this.hintPath = [];
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.endRound();
    }
  }

  /** The word the traced tiles spell. */
  word() {
    return this.path.map((i) => this.board.tiles[i].letter).join('');
  }

  /** Trace tile `index`: legal when it is free and touches the last traced tile. */
  selectTile(index) {
    if (this.screen !== 'play') return false;
    if (this.path.length > 0 && this.path[this.path.length - 1] === index) {
      this.path.pop();
      return true;
    }
    if (!isNextTile(index, this.path)) return false;
    this.path.push(index);
    this.sound.pick();
    return true;
  }

  deselectLast() {
    this.path.pop();
  }

  clearPath() {
    this.path = [];
  }

  /** Type a letter: it finds a matching tile next to the traced word. */
  typeLetter(letter) {
    if (this.screen !== 'play') return false;
    const last = this.path.length > 0 ? this.path[this.path.length - 1] : -1;
    const candidates = [];
    for (let i = 0; i < this.board.tiles.length; i += 1) {
      if (this.board.tiles[i].letter !== letter || this.path.includes(i)) continue;
      if (last < 0) candidates.push(i);
      else {
        const col = i % GRID_COLS;
        const row = Math.floor(i / GRID_COLS);
        const lcol = last % GRID_COLS;
        const lrow = Math.floor(last / GRID_COLS);
        if (Math.abs(col - lcol) <= 1 && Math.abs(row - lrow) <= 1) candidates.push(i);
      }
    }
    if (candidates.length === 0) return false;
    return this.selectTile(candidates[0]);
  }

  /** Send the traced word: the heart of the game. */
  submit() {
    if (this.screen !== 'play' || this.path.length === 0) return null;
    const word = this.word();
    this.attempts += 1;
    const refuse = (message) => {
      this.streak = 0;
      this.feverLeft = 0;
      this.sound.reject();
      this.renderer?.toast(message, 'bad');
      this.path = [];
      return { ok: false, reason: message };
    };
    if (word.length < MIN_WORD) return refuse(`Too short — ${MIN_WORD} letters at least`);
    if (this.requiredLetter && word[0] !== this.requiredLetter) {
      return refuse(`The chain needs ${this.requiredLetter.toUpperCase()} first`);
    }
    if (!isWord(word)) return refuse(`"${word.toUpperCase()}" is not in the wordbook`);
    const tiles = this.path.map((i) => this.board.tiles[i]);
    const scored = scoreWord(tiles);
    this.streak += 1;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    const multiplier = streakMultiplier(this.streak) * feverMultiplier(this.feverLeft);
    const points = Math.round(scored.subtotal * multiplier);
    const lastTile = this.path[this.path.length - 1];
    this.lastWord = word;
    this.requiredLetter = word[word.length - 1];
    this.board.pop(this.path, this.requiredLetter);
    this.boardVersion += 1;
    this.path = [];
    this.roundScore += points;
    this.totalScore += points;
    this.words.push({ word, points, round: this.round });
    this.accepted += 1;
    this.sound.accept();
    if (!this.quiet) this.renderer?.floatAt(lastTile, `+${points}`);
    if (this.streak % FEVER_STREAK === 0) {
      this.feverLeft = FEVER_SECONDS;
      this.renderer?.toast(`FEVER! Double points for ${FEVER_SECONDS}s`, 'fever');
    } else {
      this.renderer?.toast(`${PRAISE[this.streak % PRAISE.length]} ${word.toUpperCase()} +${points}`, 'good');
    }
    if (!this.targetHit && this.roundScore >= ROUND_TARGETS[this.round - 1]) {
      this.targetHit = true;
      this.roundScore += TARGET_BONUS;
      this.totalScore += TARGET_BONUS;
      this.sound.target();
      this.renderer?.toast(`TARGET SMASHED! +${TARGET_BONUS} bonus`, 'fever');
    }
    if (this.totalScore > this.best) {
      this.best = this.totalScore;
      try {
        localStorage.setItem('chainspell-best', String(this.best));
      } catch {
        // Best score is a nicety, never a failure.
      }
    }
    return { ok: true, word, points };
  }

  /** Flash a word the grid can spell, on a cooldown. */
  hint() {
    if (this.screen !== 'play' || this.hintCooldown > 0) return null;
    const best = this.findBestWord();
    if (!best) {
      this.renderer?.toast('No word here — shuffle the letters!', 'bad');
      return null;
    }
    this.hintPath = best.path;
    this.hintUntil = this.elapsed + 1.6;
    this.hintCooldown = HINT_COOLDOWN_SECONDS;
    this.renderer?.toast(`A ${best.word.length}-letter word is hiding — follow the glow`, 'info');
    return best;
  }

  /** Re-deal the grid. Limited each round, and the chain's letter is woven back in. */
  shuffle() {
    if (this.screen !== 'play' || this.shufflesLeft <= 0) return false;
    this.shufflesLeft -= 1;
    this.board.shuffleAll(this.requiredLetter);
    this.boardVersion += 1;
    this.path = [];
    this.sound.pick();
    this.renderer?.toast('Letters re-dealt', 'info');
    return true;
  }

  /** The highest-scoring word the grid can spell under the chain rule. */
  findBestWord() {
    const options = findWords(this.board.letters(), this.requiredLetter);
    let best = null;
    for (const option of options) {
      const tiles = option.path.map((i) => this.board.tiles[i]);
      const points = scoreWord(tiles).subtotal;
      if (!best || points > best.points) best = { ...option, points };
    }
    return best;
  }

  /** Trace a path and submit it — what the screenshot autopilot uses. */
  submitPath(path) {
    for (const index of path) this.selectTile(index);
    return this.submit();
  }

  /** The round ran out: bank it and show the break, or the results after round 3. */
  endRound() {
    const wordsThisRound = this.words.filter((entry) => entry.round === this.round);
    const bestWord = wordsThisRound.reduce((top, entry) => (entry.points > (top?.points ?? -1) ? entry : top), null);
    this.roundScores.push({
      round: this.round,
      score: this.roundScore,
      target: ROUND_TARGETS[this.round - 1],
      words: wordsThisRound.length,
      bestWord: bestWord ? bestWord.word : '',
    });
    this.sound.roundEnd();
    this.screen = this.round >= ROUNDS ? 'results' : 'break';
  }

  /** On from the break into the next round. */
  nextRound() {
    if (this.screen !== 'break') return;
    this.startRound(this.round + 1);
  }

  togglePause() {
    if (this.screen === 'play') this.screen = 'pause';
    else if (this.screen === 'pause') this.screen = 'play';
  }

  toggleMute() {
    this.muted = !this.muted;
    this.sound.muted = this.muted || this.quiet;
    try {
      localStorage.setItem('chainspell-muted', this.muted ? '1' : '0');
    } catch {
      // Mute is a nicety, never a failure.
    }
  }
}

// ---- boot: wire the game to the page ----
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? '') || ((Math.random() * 1e9) | 0);
const shot = params.get('shot');
const game = new Game(shot ? SHOT_SEED : seed, Boolean(shot));
const renderer = new Renderer();
game.renderer = renderer;

attachBoardInput(renderer.boardEl, game, renderer);
attachKeyboard(game, renderer);

const on = (id, fn) => {
  const el = document.getElementById(id);
  if (el) el.addEventListener('click', fn);
};
on('btn-play', () => { game.newGame(); renderer.renderAll(game); });
on('btn-continue', () => { game.nextRound(); renderer.renderAll(game); });
on('btn-again', () => { game.newGame(); renderer.renderAll(game); });
on('btn-submit', () => { game.submit(); renderer.renderAll(game); });
on('btn-clear', () => { game.clearPath(); renderer.renderAll(game); });
on('btn-hint', () => { game.hint(); renderer.renderAll(game); });
on('btn-shuffle', () => { game.shuffle(); renderer.renderAll(game); });
on('btn-sound', () => { game.toggleMute(); renderer.renderAll(game); });
on('btn-pause', () => { game.togglePause(); renderer.renderAll(game); });
on('btn-resume', () => { game.togglePause(); renderer.renderAll(game); });
on('btn-help', () => document.getElementById('panel-howto').classList.remove('hidden'));
on('btn-howto-title', () => document.getElementById('panel-howto').classList.remove('hidden'));
on('btn-close-howto', () => document.getElementById('panel-howto').classList.add('hidden'));

if (shot) {
  document.documentElement.classList.add('shot');
  stageShot(shot, game, renderer);
  renderer.renderAll(game);
} else {
  renderer.renderAll(game);
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    game.tick(dt);
    renderer.renderAll(game);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

window.__chainspell = game;
