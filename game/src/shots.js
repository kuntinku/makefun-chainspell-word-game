// Screenshot scenes: each one plays the real rules forward from a fresh game
// for a fixed amount of game time, steered by a simple autopilot (always spell the
// highest-scoring word the grid offers), so the frame is what a real game looks
// like and the same seed always gives the same frame.
import { ROUND_SECONDS } from './config.js';

/** Seconds of game time between the autopilot's words. */
const WORD_EVERY_SECONDS = 2.2;
/** Game-time step the autopilot advances the clock by. */
const STEP = 0.25;

/**
 * Play `seconds` of game time: tick the clock, and every WORD_EVERY_SECONDS spell
 * the best word on the grid (or shuffle when the grid offers nothing).
 */
export function autopilot(game, seconds) {
  let elapsed = 0;
  let sinceWord = WORD_EVERY_SECONDS;
  while (elapsed < seconds && game.screen === 'play') {
    game.tick(STEP);
    elapsed += STEP;
    sinceWord += STEP;
    if (game.screen !== 'play') break;
    if (sinceWord >= WORD_EVERY_SECONDS) {
      const best = game.findBestWord();
      if (best) game.submitPath(best.path);
      else if (game.shufflesLeft > 0) game.shuffle();
      sinceWord = 0;
    }
  }
}

/** Trace the first three tiles of the best word on the grid, without sending it. */
function stageMidWord(game) {
  const best = game.findBestWord();
  if (!best || best.path.length < 3) return;
  for (const index of best.path.slice(0, 3)) game.selectTile(index);
}

/**
 * Set the game to the named scene (start, play, fever or end) and leave the
 * toast that scene should show. Any other name is the title screen.
 */
export function stageShot(name, game, renderer) {
  if (name === 'play') {
    game.newGame();
    autopilot(game, 26);
    stageMidWord(game);
    renderer.toast('Brilliant link! CHAIN +42', 'good');
    return;
  }
  if (name === 'fever') {
    game.newGame();
    autopilot(game, ROUND_SECONDS);
    if (game.screen === 'break') game.nextRound();
    autopilot(game, 18);
    stageMidWord(game);
    renderer.toast('FEVER! Double points for 10s', 'fever');
    return;
  }
  if (name === 'end') {
    game.newGame();
    while (game.screen !== 'results') {
      if (game.screen === 'play') autopilot(game, ROUND_SECONDS);
      else if (game.screen === 'break') game.nextRound();
      else break;
    }
    return;
  }
  game.toTitle();
}
