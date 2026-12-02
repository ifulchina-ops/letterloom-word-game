// Letterloom game state and rules: rounds against the clock, levels with
// rising targets, the golden thread tile that doubles a word, the chain
// multiplier for words that start where the last word ended, tangled tiles
// that must be freed by weaving beside them, hints, and scoring.

import { dealBoard, findBestWord, makeRng, neighbours, refreshTiles } from './board.js';
import { isWord, wordScore } from './words.js';

export const ROUND_SECONDS = 90;
export const HINT_COST = 15;
export const MIN_WORD = 3;

// Each level: the score target to reach before the clock runs out, and how
// many tiles start tangled. Level 5 repeats with a higher target forever.
export const LEVELS = [
  { target: 300, tangles: 0, name: 'First Threads' },
  { target: 450, tangles: 1, name: 'A Knot Appears' },
  { target: 650, tangles: 2, name: 'Tangled Loom' },
  { target: 900, tangles: 3, name: 'The Golden Warp' },
  { target: 1200, tangles: 4, name: 'Master Weaver' },
];

export function levelSpec(level) {
  const base = LEVELS[Math.min(level, LEVELS.length) - 1];
  if (level <= LEVELS.length) return base;
  return { target: base.target + (level - LEVELS.length) * 250, tangles: 4, name: 'Master Weaver' };
}

export function createGame(seed = Date.now() % 100000) {
  return {
    seed,
    rng: makeRng(seed),
    screen: 'cover', // cover | playing | roundEnd
    level: 1,
    score: 0,
    totalScore: 0,
    timeLeft: ROUND_SECONDS,
    board: [],
    threadTile: -1,
    tangled: new Set(),
    selection: [],
    wordsWoven: [],
    lastWord: '',
    chain: 0,
    bestChain: 0,
    bestWord: '',
    bestWordScore: 0,
    hintsUsed: 0,
    shufflesLeft: 1,
    message: '',
    messageKind: 'info',
    lastGain: null,
    hintPath: [],
    roundWon: false,
    paused: false,
  };
}

export function startRound(game, level = game.level) {
  game.level = level;
  game.score = 0;
  game.timeLeft = ROUND_SECONDS;
  game.board = dealBoard(game.rng);
  game.selection = [];
  game.wordsWoven = [];
  game.lastWord = '';
  game.chain = 0;
  game.bestChain = 0;
  game.bestWord = '';
  game.bestWordScore = 0;
  game.hintsUsed = 0;
  game.shufflesLeft = 1;
  game.hintPath = [];
  game.lastGain = null;
  game.roundWon = false;
  game.paused = false;
  game.screen = 'playing';
  placeThread(game);
  const spec = levelSpec(level);
  game.tangled = new Set();
  let guard = 0;
  while (game.tangled.size < spec.tangles && guard++ < 100) {
    const pick = Math.floor(game.rng() * game.board.length);
    if (pick !== game.threadTile) game.tangled.add(pick);
  }
  setMessage(game, `Level ${level} — ${spec.name}. Weave words to reach ${spec.target} points!`, 'info');
  return game;
}

function placeThread(game) {
  const open = game.board.map((_, i) => i).filter((i) => !game.tangled.has(i));
  game.threadTile = open[Math.floor(game.rng() * open.length)];
}

export function setMessage(game, text, kind = 'info') {
  game.message = text;
  game.messageKind = kind;
}

export function selectionWord(game) {
  return game.selection.map((i) => game.board[i]).join('');
}

// The chain multiplier a word would earn right now: starting a word with
// the last letter of the previous word grows the chain by one (to x5);
// any other start resets it to x1.
export function chainMultiplierFor(game, word) {
  if (!game.lastWord) return 1;
  return word[0] === game.lastWord[game.lastWord.length - 1]
    ? Math.min(game.chain + 1, 5)
    : 1;
}

// Score breakdown for a word on the current selection, shown to the player
// before and after weaving so every point is readable.
export function scoreBreakdown(game, word, path) {
  const letters = wordScore(word);
  const lengthBonus = Math.max(0, word.length - 3) * 5;
  const usesThread = path.includes(game.threadTile);
  const chain = chainMultiplierFor(game, word);
  const base = letters + lengthBonus;
  const total = base * (usesThread ? 2 : 1) * chain;
  return { letters, lengthBonus, usesThread, chain, total };
}

// Try to weave the current selection. Returns a result the renderer turns
// into feedback: a gain with its breakdown, or a reason it failed.
export function weaveSelection(game) {
  const word = selectionWord(game);
  const path = [...game.selection];
  if (word.length < MIN_WORD) {
    setMessage(game, `Too short — weave at least ${MIN_WORD} letters.`, 'bad');
    return { ok: false, reason: 'short', word };
  }
  if (game.wordsWoven.some((w) => w.word === word)) {
    setMessage(game, `${word} is already woven this round. Find a new word!`, 'bad');
    game.selection = [];
    return { ok: false, reason: 'repeat', word };
  }
  if (!isWord(word)) {
    setMessage(game, `${word} is not in the loom dictionary. Try another path.`, 'bad');
    game.selection = [];
    return { ok: false, reason: 'notaword', word };
  }
  const gain = scoreBreakdown(game, word, path);
  game.score += gain.total;
  game.totalScore += gain.total;
  game.chain = gain.chain;
  game.bestChain = Math.max(game.bestChain, gain.chain);
  game.lastWord = word;
  game.wordsWoven.unshift({ word, score: gain.total, thread: gain.usesThread, chain: gain.chain });
  if (gain.total > game.bestWordScore) {
    game.bestWord = word;
    game.bestWordScore = gain.total;
  }
  // Long words bloom extra time back onto the clock.
  let timeBonus = 0;
  if (word.length >= 6) timeBonus = 4;
  else if (word.length >= 5) timeBonus = 2;
  if (timeBonus) game.timeLeft = Math.min(game.timeLeft + timeBonus, ROUND_SECONDS + 20);
  // Weaving beside a tangled tile untangles it.
  const freed = [];
  for (const t of [...game.tangled]) {
    if (neighbours(t).some((n) => path.includes(n))) {
      game.tangled.delete(t);
      freed.push(t);
    }
  }
  game.lastGain = { word, ...gain, timeBonus, freed: freed.length };
  const parts = [`${word} +${gain.total}`];
  if (gain.usesThread) parts.push('golden thread x2');
  if (gain.chain > 1) parts.push(`chain x${gain.chain}`);
  if (timeBonus) parts.push(`+${timeBonus}s`);
  if (freed.length) parts.push('tangle freed!');
  setMessage(game, parts.join(' · '), 'good');
  game.selection = [];
  game.hintPath = [];
  refreshTiles(game.board, path, game.rng);
  placeThread(game);
  return { ok: true, word, gain };
}

// A hint costs points and highlights the best word the solver can find,
// preferring one that keeps the chain alive.
export function useHint(game) {
  const hint = findBestWord(game.board, game.tangled);
  if (!hint) {
    setMessage(game, 'No word found — try Shuffle for fresh letters.', 'bad');
    return null;
  }
  game.score = Math.max(0, game.score - HINT_COST);
  game.hintsUsed++;
  game.hintPath = hint.path;
  setMessage(game, `Hint: weave ${hint.word} (-${HINT_COST} pts). The gold path shows the way.`, 'hint');
  return hint;
}

export function useShuffle(game) {
  if (game.shufflesLeft <= 0) {
    setMessage(game, 'No shuffles left this round.', 'bad');
    return false;
  }
  game.shufflesLeft--;
  game.selection = [];
  game.hintPath = [];
  game.board = dealBoard(game.rng);
  placeThread(game);
  setMessage(game, 'Fresh letters dealt. The thread has moved!', 'info');
  return true;
}

// Advance the clock; returns true when the round has just ended.
export function tick(game, seconds) {
  if (game.screen !== 'playing' || game.paused) return false;
  game.timeLeft -= seconds;
  if (game.timeLeft > 0) return false;
  game.timeLeft = 0;
  game.roundWon = game.score >= levelSpec(game.level).target;
  game.screen = 'roundEnd';
  return true;
}

export function nextLevel(game) {
  return startRound(game, game.roundWon ? game.level + 1 : game.level);
}
