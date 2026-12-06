// Input: pointer tracing on the board and the keyboard, translated into game moves.
import { neighbours } from './dictionary.js';

/** Wire the board's pointer tracing: press and drag across tiles to spell. */
export function attachBoardInput(boardEl, game, renderer) {
  let tracing = false;
  const tileIndex = (target) => {
    const tile = target.closest('[data-index]');
    return tile ? Number(tile.dataset.index) : -1;
  };
  boardEl.addEventListener('pointerdown', (event) => {
    if (game.screen !== 'play') return;
    const index = tileIndex(event.target);
    if (index < 0) return;
    tracing = true;
    game.selectTile(index);
    renderer.renderAll(game);
    event.preventDefault();
  });
  boardEl.addEventListener('pointerover', (event) => {
    if (!tracing || game.screen !== 'play') return;
    const index = tileIndex(event.target);
    if (index < 0) return;
    if (game.selectTile(index)) renderer.renderAll(game);
  });
  window.addEventListener('pointerup', () => {
    tracing = false;
  });
  boardEl.addEventListener('pointerleave', () => {
    tracing = false;
  });
}

/** Wire the keyboard: type letters, Enter to send a word, Backspace to undo. */
export function attachKeyboard(game, renderer) {
  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    if (game.screen === 'title' && (key === 'Enter' || key === ' ')) {
      game.newGame();
      renderer.renderAll(game);
      event.preventDefault();
      return;
    }
    if (game.screen === 'break' && key === 'Enter') {
      game.nextRound();
      renderer.renderAll(game);
      return;
    }
    if (game.screen === 'results' && key === 'Enter') {
      game.newGame();
      renderer.renderAll(game);
      return;
    }
    if (game.screen !== 'play') return;
    if (/^[a-zA-Z]$/.test(key)) {
      // Every letter traces: hint, shuffle, pause and mute live on buttons,
      // so no letter is ever stolen from a word.
      if (game.typeLetter(key.toLowerCase())) renderer.renderAll(game);
    } else if (key === 'Enter' || key === ' ') {
      game.submit();
      renderer.renderAll(game);
      event.preventDefault();
    } else if (key === 'Backspace') {
      game.deselectLast();
      renderer.renderAll(game);
      event.preventDefault();
    } else if (key === 'Escape') {
      game.clearPath();
      renderer.renderAll(game);
    }
  });
}

/** Is `index` a legal next tile after the tiles already traced? */
export function isNextTile(index, path) {
  if (path.length === 0) return true;
  if (path.includes(index)) return false;
  return neighbours(path[path.length - 1]).includes(index);
}
