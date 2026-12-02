// Letterloom board logic: dealing a 4x4 board that is always playable,
// planting seed words along tile paths so real words are guaranteed to be
// findable, refreshing woven tiles, and solving the board for hints.

import { LETTER_BAG, PREFIXES, SEED_WORDS, isWord, wordScore } from './words.js';

export const BOARD_SIZE = 4;
export const TILE_COUNT = BOARD_SIZE * BOARD_SIZE;

const VOWELS = 'AEIOU';

// A tiny seeded random generator so screenshot boards and tests are
// reproducible: the same seed always deals the same board.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function tileIndex(row, col) {
  return row * BOARD_SIZE + col;
}

export function tileRow(index) {
  return Math.floor(index / BOARD_SIZE);
}

export function tileCol(index) {
  return index % BOARD_SIZE;
}

// Tiles touch when they are neighbours horizontally, vertically, or
// diagonally: a woven word is a path of touching tiles.
export function tilesTouch(a, b) {
  if (a === b) return false;
  const dr = Math.abs(tileRow(a) - tileRow(b));
  const dc = Math.abs(tileCol(a) - tileCol(b));
  return dr <= 1 && dc <= 1;
}

export function neighbours(index) {
  const out = [];
  for (let i = 0; i < TILE_COUNT; i++) {
    if (tilesTouch(index, i)) out.push(i);
  }
  return out;
}

function randomLetter(rng) {
  return LETTER_BAG[Math.floor(rng() * LETTER_BAG.length)];
}

function randomVowel(rng) {
  return VOWELS[Math.floor(rng() * VOWELS.length)];
}

// A random self-avoiding path of the given length, used to plant a seed word.
function randomPath(rng, length) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const path = [Math.floor(rng() * TILE_COUNT)];
    const used = new Set(path);
    while (path.length < length) {
      const options = neighbours(path[path.length - 1]).filter((i) => !used.has(i));
      if (options.length === 0) break;
      const next = options[Math.floor(rng() * options.length)];
      path.push(next);
      used.add(next);
    }
    if (path.length === length) return path;
  }
  return null;
}

// Plant one seed word on the board, overwriting the tiles on its path.
export function plantWord(board, word, rng) {
  const path = randomPath(rng, word.length);
  if (!path) return false;
  for (let i = 0; i < word.length; i++) board[path[i]] = word[i];
  return true;
}

function countVowels(board) {
  return board.filter((ch) => VOWELS.includes(ch)).length;
}

// Deal a fresh board: plant several seed words so the board is rich in real
// words, fill the rest from the letter bag, and top up the vowels so words
// stay findable. Returns the 16 letters in row-major order.
export function dealBoard(rng) {
  const board = Array.from({ length: TILE_COUNT }, () => randomLetter(rng));
  const seeds = [...SEED_WORDS].sort(() => rng() - 0.5);
  let planted = 0;
  for (const word of seeds) {
    if (planted >= 4) break;
    if (word.length >= 4 && word.length <= 7 && plantWord(board, word, rng)) planted++;
  }
  while (countVowels(board) < 5) {
    board[Math.floor(rng() * TILE_COUNT)] = randomVowel(rng);
  }
  return board;
}

// Replace the woven tiles with fresh letters, then make sure at least one
// word is still findable: if the solver finds nothing, plant a seed word.
export function refreshTiles(board, usedIndexes, rng) {
  for (const i of usedIndexes) board[i] = randomLetter(rng);
  while (countVowels(board) < 4) {
    board[Math.floor(rng() * TILE_COUNT)] = randomVowel(rng);
  }
  if (!findBestWord(board, new Set())) {
    const word = SEED_WORDS[Math.floor(rng() * SEED_WORDS.length)];
    plantWord(board, word.length <= 8 ? word : 'GARDEN', rng);
  }
  return board;
}

// Every word findable on the board, as { word, path, score }, best first:
// longer words win, then higher letter score, and seed words break ties so
// hints always name a friendly, recognisable word. Tangled tiles are
// excluded through the blocked set.
export function findWords(board, blocked = new Set(), limit = 24) {
  const found = new Map();
  const seedSet = new Set(SEED_WORDS);
  const visit = (index, path, text) => {
    if (text.length >= 3 && isWord(text) && !found.has(text)) {
      found.set(text, { word: text, path: [...path], score: wordScore(text) });
    }
    if (text.length >= 8) return;
    if (text.length >= 1 && !PREFIXES.has(text) && !isWord(text)) return;
    for (const next of neighbours(index)) {
      if (path.includes(next) || blocked.has(next)) continue;
      visit(next, [...path, next], text + board[next]);
    }
  };
  for (let i = 0; i < TILE_COUNT; i++) {
    if (!blocked.has(i)) visit(i, [i], board[i]);
  }
  return [...found.values()]
    .sort((a, b) => {
      if (b.word.length !== a.word.length) return b.word.length - a.word.length;
      const seedDiff = (seedSet.has(b.word) ? 1 : 0) - (seedSet.has(a.word) ? 1 : 0);
      if (seedDiff !== 0) return seedDiff;
      return b.score - a.score;
    })
    .slice(0, limit);
}

export function findBestWord(board, blocked = new Set()) {
  return findWords(board, blocked, 1)[0] ?? null;
}

// Can this exact word be traced on the board? Used by tests and by the
// screenshot scenes to place a selection on a real word.
export function traceWord(board, word, blocked = new Set()) {
  const visit = (index, pos, path) => {
    if (board[index] !== word[pos]) return null;
    if (pos === word.length - 1) return path;
    for (const next of neighbours(index)) {
      if (path.includes(next) || blocked.has(next)) continue;
      const hit = visit(next, pos + 1, [...path, next]);
      if (hit) return hit;
    }
    return null;
  };
  for (let i = 0; i < TILE_COUNT; i++) {
    if (blocked.has(i)) continue;
    const hit = visit(i, 0, [i]);
    if (hit) return hit;
  }
  return null;
}
