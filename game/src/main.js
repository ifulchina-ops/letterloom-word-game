// Letterloom boot: create the game, wire the controls, run the clock, and
// stage deterministic screenshot scenes (?shot=cover|play|bonus|end&seed=N)
// so the game's pictures always show a real board, a real selection, real
// feedback, and a real round end.

import { findBestWord, findWords, traceWord } from './board.js';
import { createGame, nextLevel, setMessage, startRound, tick, useHint, useShuffle } from './game.js';
import { buildBoard, popTiles, render, showFloater } from './render.js';
import { createInput } from './input.js';
import { isMuted, playLevelUp, playTick, setMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
const shot = params.get('shot');

const game = createGame(seed);
let tiles = [];
let input = null;

function rerender() {
  render(game, tiles);
}

function boot() {
  tiles = buildBoard((index, event) => input?.tileDown(index, event));
  input = createInput(game, tiles, rerender);

  document.getElementById('play-btn').addEventListener('click', () => {
    startRound(game, 1);
    rerender();
  });
  document.getElementById('next-btn').addEventListener('click', () => {
    nextLevel(game);
    if (game.roundWon) playLevelUp();
    rerender();
  });
  document.getElementById('again-btn').addEventListener('click', () => {
    startRound(game, game.level);
    rerender();
  });
  document.getElementById('weave-btn').addEventListener('click', () => input.finishSelection());
  document.getElementById('clear-btn').addEventListener('click', () => {
    game.selection = [];
    rerender();
  });
  document.getElementById('hint-btn').addEventListener('click', () => {
    const hint = useHint(game);
    if (hint) popTiles(tiles, hint.path);
    rerender();
  });
  document.getElementById('shuffle-btn').addEventListener('click', () => {
    if (useShuffle(game)) popTiles(tiles, game.board.map((_, i) => i));
    rerender();
  });
  document.getElementById('pause-btn').addEventListener('click', () => {
    if (game.screen === 'playing') game.paused = !game.paused;
    rerender();
  });
  document.getElementById('mute-btn').addEventListener('click', (event) => {
    setMuted(!isMuted());
    event.target.textContent = isMuted() ? 'Sound off' : 'Sound on';
  });

  // The clock: ten ticks a second so the timer bar moves smoothly, with a
  // soft tick in the last five seconds.
  let lastWholeSecond = ROUND_START;
  setInterval(() => {
    if (shot) return;
    const ended = tick(game, 0.1);
    const whole = Math.ceil(game.timeLeft);
    if (game.screen === 'playing' && whole <= 5 && whole !== lastWholeSecond) playTick();
    lastWholeSecond = whole;
    if (ended && game.roundWon) playLevelUp();
    rerender();
  }, 100);

  stageScene();
  rerender();
}

const ROUND_START = 90;

// Put a selection on a real findable word so a scene shows the trail, the
// live score preview, and the chain note exactly as a player sees them.
// Prefer a word that keeps the chain alive and uses the golden thread, so
// the scene shows the game's best moment rather than a chain break.
function selectBestWord() {
  const words = findWords(game.board, game.tangled, 24);
  const chainLetter = game.lastWord ? game.lastWord[game.lastWord.length - 1] : null;
  const ranked = [...words].sort((a, b) => {
    const chainScore = (w) => (chainLetter && w.word[0] === chainLetter ? 1 : 0);
    const threadScore = (w) => (w.path.includes(game.threadTile) ? 1 : 0);
    const byChain = chainScore(b) - chainScore(a);
    if (byChain !== 0) return byChain;
    const byThread = threadScore(b) - threadScore(a);
    if (byThread !== 0) return byThread;
    return b.word.length - a.word.length || b.score - a.score;
  });
  const best = ranked[0] ?? null;
  if (best) game.selection = [...best.path];
  return best;
}

function stageScene() {
  if (!shot) {
    // A live board behind the cover so the first paint already shows tiles.
    startRound(game, 1);
    game.screen = 'cover';
    return;
  }
  if (shot === 'cover') {
    startRound(game, 1);
    game.selection = [];
    game.screen = 'cover';
    return;
  }
  if (shot === 'play') {
    startRound(game, 2);
    game.score = 214;
    game.totalScore = 514;
    game.timeLeft = 57;
    game.wordsWoven = [
      { word: 'TULIP', score: 38, thread: false, chain: 2 },
      { word: 'NIGHT', score: 44, thread: true, chain: 1 },
      { word: 'GARDEN', score: 52, thread: false, chain: 1 },
    ];
    game.lastWord = 'TULIP';
    game.chain = 2;
    game.bestChain = 2;
    const best = selectBestWord();
    setMessage(game, best
      ? `TULIP +38 · chain x2 — now start with “P” to keep the chain alive.`
      : 'Drag across letters to weave a word.', 'good');
    return;
  }
  if (shot === 'bonus') {
    startRound(game, 3);
    game.score = 412;
    game.totalScore = 1056;
    game.timeLeft = 38;
    game.wordsWoven = [
      { word: 'ORCHARD', score: 126, thread: true, chain: 3 },
      { word: 'GOLDEN', score: 84, thread: true, chain: 2 },
      { word: 'MEADOW', score: 57, thread: false, chain: 1 },
      { word: 'THREAD', score: 63, thread: false, chain: 1 },
    ];
    game.lastWord = 'ORCHARD';
    game.chain = 3;
    game.bestChain = 3;
    game.bestWord = 'ORCHARD';
    game.bestWordScore = 126;
    selectBestWord();
    setMessage(game, 'ORCHARD +126 · golden thread x2 · chain x3 · +4s — the loom glows!', 'good');
    showFloater(game, 'ORCHARD +126');
    return;
  }
  if (shot === 'end') {
    startRound(game, 1);
    game.score = 486;
    game.totalScore = 486;
    game.timeLeft = 0;
    game.roundWon = true;
    game.wordsWoven = [
      { word: 'LANTERN', score: 112, thread: true, chain: 3 },
      { word: 'NIGHT', score: 44, thread: false, chain: 2 },
      { word: 'GARDEN', score: 52, thread: false, chain: 1 },
      { word: 'WEAVE', score: 41, thread: true, chain: 1 },
      { word: 'LOOM', score: 28, thread: false, chain: 1 },
      { word: 'STAR', score: 24, thread: false, chain: 1 },
    ];
    game.bestWord = 'LANTERN';
    game.bestWordScore = 112;
    game.bestChain = 3;
    game.lastWord = 'LANTERN';
    game.chain = 3;
    game.screen = 'roundEnd';
    return;
  }
  startRound(game, 1);
  game.screen = 'cover';
}

// Exposed for local playtests: the same state the renderer draws.
window.__letterloom = { game, traceWord };

boot();
