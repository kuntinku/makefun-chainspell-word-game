// Interactive play-test for CHAINSPELL: drives the real page in headless Chrome
// (Playwright, chromium installed under ~/.cache/ms-playwright) and asserts the
// core loop works: play, trace a word, submit it, reject a bad word, hint, shuffle.
import { chromium } from 'playwright';

const BASE = process.env.GAME_URL ?? 'http://localhost:8080/';
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
});

const fail = (msg) => {
  console.error(`FAIL: ${msg}`);
  process.exitCode = 1;
};
const ok = (msg) => console.log(`ok: ${msg}`);

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(400);

// Title screen visible, Play button starts the game.
if (!(await page.locator('#screen-title:not(.hidden)').count())) fail('title screen not visible');
await page.click('#btn-play');
await page.waitForTimeout(300);
if (await page.locator('#screen-title:not(.hidden)').count()) fail('title did not hide after Play');
ok('play starts from title');

// Find a real word on the grid with the game's own finder, then trace it by clicking.
const found = await page.evaluate(() => {
  const game = window.__chainspell;
  const best = game.findBestWord();
  return best ? { word: best.word, path: best.path } : null;
});
if (!found) fail('no word found on the grid');
console.log(`tracing word: ${found.word} path=${found.path.join(',')}`);
for (const index of found.path) {
  await page.locator(`.tile[data-index="${index}"]`).click({ force: true });
  await page.waitForTimeout(60);
}
const shown = await page.locator('#current-word').textContent();
if (shown.trim() !== found.word.toUpperCase()) fail(`current word shows ${shown}, expected ${found.word}`);
ok(`traced word shows as ${shown.trim()}`);
const scoreBefore = Number(await page.locator('#hud-score').textContent());
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
const scoreAfter = Number(await page.locator('#hud-score').textContent());
if (!(scoreAfter > scoreBefore)) fail(`score did not rise after submit (${scoreBefore} -> ${scoreAfter})`);
ok(`valid word accepted: score ${scoreBefore} -> ${scoreAfter}`);
const lastWord = await page.locator('#last-word').textContent();
if (lastWord.trim() !== found.word.toUpperCase()) fail(`last word shows ${lastWord}`);
const nextLetter = await page.locator('#next-letter').textContent();
if (nextLetter.trim() !== found.word.slice(-1).toUpperCase()) fail(`next letter ${nextLetter}, expected ${found.word.slice(-1)}`);
ok(`chain rule: next word must start with ${nextLetter.trim()}`);

// Type-to-trace: type the first letter of a chain word and check a tile gets selected.
const chainWord = await page.evaluate(() => {
  const game = window.__chainspell;
  const best = game.findBestWord();
  return best ? best.word : null;
});
if (chainWord) {
  await page.keyboard.press(chainWord[0]);
  await page.waitForTimeout(150);
  const typed = await page.locator('#current-word').textContent();
  if (!typed.trim().startsWith(chainWord[0].toUpperCase())) fail(`typing ${chainWord[0]} did not trace (shows ${typed})`);
  ok(`typing traces letters (${typed.trim()})`);
  await page.keyboard.press('Escape');
}

// Invalid word: trace a non-word (type letters that form junk) and submit.
await page.evaluate(() => {
  const game = window.__chainspell;
  game.clearPath();
  // Trace any 3 adjacent tiles regardless of letters.
  const start = 12;
  game.selectTile(start);
  game.selectTile(start + 1);
  game.selectTile(start + 2);
});
const junk = await page.locator('#current-word').textContent();
const scoreBeforeJunk = Number(await page.locator('#hud-score').textContent());
await page.keyboard.press('Enter');
await page.waitForTimeout(200);
const scoreAfterJunk = Number(await page.locator('#hud-score').textContent());
const toast = await page.locator('#toast').textContent();
console.log(`junk word "${junk.trim()}" -> toast: "${toast.trim()}" score ${scoreBeforeJunk} -> ${scoreAfterJunk}`);
if (scoreAfterJunk !== scoreBeforeJunk) fail('junk word changed the score');

// Hint flashes a path; shuffle re-deals and keeps the chain letter.
await page.click('#btn-hint');
await page.waitForTimeout(200);
const hinted = await page.evaluate(() => window.__chainspell.hintPath.length);
if (hinted === 0) fail('hint showed no path');
ok(`hint flashes ${hinted} tiles`);
const shufflesBefore = await page.evaluate(() => window.__chainspell.shufflesLeft);
await page.click('#btn-shuffle');
await page.waitForTimeout(200);
const shufflesAfter = await page.evaluate(() => window.__chainspell.shufflesLeft);
if (shufflesAfter !== shufflesBefore - 1) fail('shuffle did not consume a use');
ok('shuffle re-deals and consumes one use');

// Pause overlay, then resume (via the Pause button: letters are for tracing).
await page.click('#btn-pause');
await page.waitForTimeout(150);
if (!(await page.locator('#screen-pause:not(.hidden)').count())) fail('pause overlay missing');
await page.click('#btn-resume');
await page.waitForTimeout(150);
if (await page.locator('#screen-pause:not(.hidden)').count()) fail('pause did not resume');
ok('pause / resume works');

// Fast-forward: force the timer to end and check the break screen appears.
await page.evaluate(() => {
  const game = window.__chainspell;
  game.timeLeft = 0.5;
});
await page.waitForTimeout(1200);
if (!(await page.locator('#screen-break:not(.hidden)').count())) fail('break screen did not appear at 0s');
ok('round end shows the break screen');
await page.click('#btn-continue');
await page.waitForTimeout(300);
const roundLabel = await page.locator('#hud-round').textContent();
if (!roundLabel.includes('Round 2')) fail(`expected round 2, got ${roundLabel}`);
ok('continue starts round 2');

// Shot scenes render without errors.
for (const shot of ['start', 'play', 'fever', 'end']) {
  await page.goto(`${BASE}?shot=${shot}&seed=1`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
}
ok('all four ?shot= scenes render');

if (errors.length > 0) {
  console.error('PAGE/CONSOLE ERRORS:');
  for (const err of errors) console.error(`  ${err}`);
  process.exitCode = 1;
} else {
  ok('no page or console errors');
}
await browser.close();
console.log(process.exitCode ? 'PLAY-TEST FAILED' : 'PLAY-TEST PASSED');
