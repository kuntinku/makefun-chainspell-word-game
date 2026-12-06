# CHAINSPELL — a word game people want to play

**Every word begins where the last one ended.**

CHAINSPELL is a small, complete, original word game that runs in a desktop browser
from static files — no install, no network. Trace touching letters on a 5×5 grid to
spell words, then chain on: your next word must start with the last letter of the
word you just sent. The loom always weaves that letter back into the grid (look for
the glowing tile), so the chain can always continue.

## How to play

1. **Trace** touching letters — click, drag, or type them. Each tile is used once per word.
2. **Send** real words of 3+ letters (Enter or the Send button). Longer words and
   golden tiles (triple value) pay more.
3. **Chain** — 3 words in a row lights FEVER: double points for 10 seconds.
4. **Three rounds of 60 seconds.** Beat each round's target for a bonus. Hint
   flashes a hidden word; Shuffle re-deals the grid, 3 times a round.

Controls: mouse or touch to trace · type letters · Enter send · Backspace undo ·
Esc clear · Hint, Shuffle, Pause and Sound are buttons on the page.

## The twist

Most word games let every word stand alone. In CHAINSPELL every word constrains the
next one, so each word is a choice about what letter you leave yourself — and the
grid answers by dealing that letter back to you. Chaining is the whole game: plan
your endings, keep the streak alive, and ride the fever.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Screenshots

The four screenshots in `screenshots/` are real renders of this code in a browser,
staged deterministically with `?shot=start|play|fever|end&seed=1` (see `shots.json`
and `game/src/shots.js`): the title screen with the rules, a round in progress, a
fever streak in round 2, and the final results.

## Word list

`game/src/wordlist.min.js` is vendored data: the google-10000-english frequency
list of common English words, filtered to 3–8 letters. Everything else in `game/`
is original code written for this entry.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the vendored `vendor/makefun-game.ts`
library, exactly as the kit's starter shows.

License: MIT.
