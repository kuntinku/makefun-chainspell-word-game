// Rendering: everything the player sees — the board, the panels, the screens.
// The game owns state; this module owns the DOM and never changes a rule.
import { ROUND_TARGETS, ROUNDS } from './config.js';
import { rankTitle } from './scoring.js';

function $(id) {
  return document.getElementById(id);
}

export class Renderer {
  constructor() {
    this.boardEl = $('board');
    this.traceLine = $('trace-line');
    this.toastEl = $('toast');
    this.floatLayer = $('float-layer');
    this.renderedBoardVersion = -1;
  }

  /** Redraw everything from the game's state. */
  renderAll(game) {
    this.renderBoard(game);
    this.updateSelection(game);
    this.renderHud(game);
    this.renderScreens(game);
  }

  /** Rebuild the tile divs, but only when the board itself changed. */
  renderBoard(game) {
    if (game.boardVersion === this.renderedBoardVersion) return;
    this.renderedBoardVersion = game.boardVersion;
    this.boardEl.innerHTML = '';
    game.board.tiles.forEach((tile, index) => {
      const el = document.createElement('div');
      el.className = 'tile' + (tile.golden ? ' golden' : '') + (tile.woven ? ' woven' : '') + (tile.fresh ? ' fresh' : '');
      el.dataset.index = String(index);
      const letter = document.createElement('span');
      letter.className = 'tile-letter';
      letter.textContent = tile.letter.toUpperCase();
      const value = document.createElement('span');
      value.className = 'tile-value';
      value.textContent = String(tile.golden ? tile.value * 3 : tile.value);
      el.append(letter, value);
      this.boardEl.appendChild(el);
    });
    game.board.settleFresh();
  }

  /** Mark the traced tiles and draw the path line through them. */
  updateSelection(game) {
    const tiles = this.boardEl.children;
    for (let i = 0; i < tiles.length; i += 1) {
      const el = tiles[i];
      const order = game.path.indexOf(i);
      el.classList.toggle('selected', order >= 0);
      el.classList.toggle('hint', game.hintPath.includes(i));
      let badge = el.querySelector('.tile-order');
      if (order >= 0) {
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'tile-order';
          el.appendChild(badge);
        }
        badge.textContent = String(order + 1);
      } else if (badge) {
        badge.remove();
      }
    }
    const points = game.path.map((index) => {
      const el = tiles[index];
      if (!el) return '';
      const x = el.offsetLeft + el.offsetWidth / 2;
      const y = el.offsetTop + el.offsetHeight / 2;
      return `${x},${y}`;
    }).join(' ');
    this.traceLine.setAttribute('points', points);
  }

  /** Scores, timer, chain panel, streak, target, word list and buttons. */
  renderHud(game) {
    $('hud-score').textContent = String(game.totalScore);
    $('hud-round').textContent = `Round ${game.round} of ${ROUNDS}`;
    const seconds = Math.max(0, Math.ceil(game.timeLeft));
    $('timer-text').textContent = `${seconds}s`;
    const timerFill = $('timer-fill');
    timerFill.style.width = `${Math.max(0, (game.timeLeft / 60) * 100)}%`;
    timerFill.classList.toggle('danger', game.timeLeft <= 10);
    $('last-word').textContent = game.lastWord ? game.lastWord.toUpperCase() : '—';
    const next = $('next-letter');
    next.textContent = game.requiredLetter ? game.requiredLetter.toUpperCase() : 'ANY';
    next.classList.toggle('free', !game.requiredLetter);
    const word = game.path.map((i) => game.board.tiles[i].letter).join('').toUpperCase();
    const current = $('current-word');
    current.textContent = word || (game.requiredLetter ? `Starts with ${game.requiredLetter.toUpperCase()}…` : 'Trace letters on the grid…');
    current.classList.toggle('empty', word.length === 0);
    $('streak-num').textContent = `×${game.streak}`;
    $('streak-fill').style.width = `${Math.min(100, (game.streak / 6) * 100)}%`;
    $('fever-badge').classList.toggle('on', game.feverLeft > 0);
    $('fever-badge').textContent = game.feverLeft > 0 ? `FEVER ×2 — ${Math.ceil(game.feverLeft)}s` : 'FEVER ×2';
    const target = ROUND_TARGETS[game.round - 1];
    $('target-label').textContent = `Round target ${target} pts`;
    $('target-fill').style.width = `${Math.min(100, (game.roundScore / target) * 100)}%`;
    $('target-fill').classList.toggle('met', game.roundScore >= target);
    const list = $('words-list');
    list.innerHTML = '';
    const recent = [...game.words].reverse().slice(0, 9);
    if (recent.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'words-empty';
      empty.textContent = 'Your words will appear here.';
      list.appendChild(empty);
    }
    for (const entry of recent) {
      const item = document.createElement('li');
      const wordEl = document.createElement('span');
      wordEl.textContent = entry.word.toUpperCase();
      const pointsEl = document.createElement('span');
      pointsEl.className = 'words-points';
      pointsEl.textContent = `+${entry.points}`;
      item.append(wordEl, pointsEl);
      list.appendChild(item);
    }
    $('words-count').textContent = `${game.words.length} word${game.words.length === 1 ? '' : 's'}`;
    $('btn-submit').disabled = game.path.length === 0;
    $('btn-clear').disabled = game.path.length === 0;
    const hint = $('btn-hint');
    hint.disabled = game.hintCooldown > 0;
    $('hint-label').textContent = game.hintCooldown > 0 ? `💡 Hint (${Math.ceil(game.hintCooldown)}s)` : '💡 Hint';
    $('shuffle-label').textContent = `🔀 Shuffle · ${game.shufflesLeft} left`;
    $('btn-shuffle').disabled = game.shufflesLeft <= 0;
    $('btn-sound').textContent = game.muted ? '🔇 Sound off' : '🔊 Sound on';
  }

  /** Which overlay screen is showing, and the numbers on it. */
  renderScreens(game) {
    $('screen-title').classList.toggle('hidden', game.screen !== 'title');
    $('screen-break').classList.toggle('hidden', game.screen !== 'break');
    $('screen-results').classList.toggle('hidden', game.screen !== 'results');
    $('screen-pause').classList.toggle('hidden', game.screen !== 'pause');
    $('best-score').textContent = String(Math.max(game.best, game.totalScore));
    if (game.screen === 'break') {
      const round = game.roundScores[game.roundScores.length - 1];
      $('break-round').textContent = `Round ${round.round} complete!`;
      $('break-score').textContent = `${round.score} pts`;
      $('break-target-note').textContent = round.score >= round.target
        ? `Target ${round.target} smashed — bonus banked.`
        : `Target was ${round.target} — the next round deals kinder letters.`;
      $('break-words').textContent = `${round.words} words · best ${round.bestWord.toUpperCase() || '—'}`;
      $('btn-continue').textContent = `Start round ${game.round + 1} →`;
    }
    if (game.screen === 'results') {
      $('final-score').textContent = String(game.totalScore);
      $('final-rank').textContent = rankTitle(game.totalScore);
      $('final-words').textContent = String(game.words.length);
      const best = game.words.reduce((top, entry) => (entry.points > (top?.points ?? -1) ? entry : top), null);
      $('final-best').textContent = best ? `${best.word.toUpperCase()} (+${best.points})` : '—';
      $('final-accuracy').textContent = game.attempts === 0 ? '—' : `${Math.round((game.accepted / game.attempts) * 100)}%`;
      const list = $('final-list');
      list.innerHTML = '';
      const top = [...game.words].sort((a, b) => b.points - a.points).slice(0, 5);
      for (const entry of top) {
        const item = document.createElement('li');
        const wordEl = document.createElement('span');
        wordEl.textContent = entry.word.toUpperCase();
        const pointsEl = document.createElement('span');
        pointsEl.className = 'words-points';
        pointsEl.textContent = `+${entry.points}`;
        item.append(wordEl, pointsEl);
        list.appendChild(item);
      }
    }
  }

  /** A short message over the board: praise, or why a word was refused. */
  toast(text, kind = 'info') {
    this.toastEl.textContent = text;
    this.toastEl.className = `toast show ${kind}`;
    this.toastEl.style.animation = 'none';
    void this.toastEl.offsetWidth;
    this.toastEl.style.animation = '';
  }

  /** A floating "+48" over the tile where the word ended. */
  floatAt(index, text) {
    const tile = this.boardEl.children[index];
    if (!tile) return;
    const floater = document.createElement('span');
    floater.className = 'floater';
    floater.textContent = text;
    floater.style.left = `${tile.offsetLeft + tile.offsetWidth / 2}px`;
    floater.style.top = `${tile.offsetTop}px`;
    floater.addEventListener('animationend', () => floater.remove());
    this.floatLayer.appendChild(floater);
  }
}
