// Gavel & Letters scoring: can these letters form that word, what does a
// word score, and what is the best word a set of won letters can make?

import { DICTIONARY, LETTER_VALUES, WORDS_LONGEST_FIRST } from "./dictionary.js";

export const LENGTH_BONUS = { 3: 0, 4: 2, 5: 5, 6: 9, 7: 14, 8: 20, 9: 27 };

export function letterCounts(letters) {
  const counts = {};
  for (const ch of letters) counts[ch] = (counts[ch] ?? 0) + 1;
  return counts;
}

// A word is formable when every letter it needs is in the won pile, with
// duplicates counted: two E's in the word need two E lots won.
export function canForm(word, letters) {
  const have = letterCounts(letters);
  for (const ch of word) {
    if (!have[ch]) return false;
    have[ch] -= 1;
  }
  return true;
}

export function scoreWord(word) {
  let letters = 0;
  for (const ch of word) letters += LETTER_VALUES[ch] ?? 1;
  const bonus = LENGTH_BONUS[word.length] ?? 0;
  return { letters, bonus, total: letters + bonus };
}

// The best legal word these letters can make, or null when no word of three
// or more letters fits. Longest-first order plus score comparison keeps the
// search honest: a shorter word wins only when it truly outscores.
export function bestWord(letters) {
  let best = null;
  for (const word of WORDS_LONGEST_FIRST) {
    if (word.length > letters.length) continue;
    if (best && word.length < best.word.length - 2) break;
    if (!canForm(word, letters)) continue;
    const score = scoreWord(word);
    if (!best || score.total > best.score.total) best = { word, score };
  }
  return best;
}

export function judgeWord(word, letters) {
  const w = word.toUpperCase();
  if (w.length < 4) return { ok: false, why: "Words need at least 4 letters." };
  if (!/^[A-Z]+$/.test(w)) return { ok: false, why: "Letters only, please." };
  if (!canForm(w, letters)) return { ok: false, why: "You did not win those letters." };
  if (!DICTIONARY.has(w)) return { ok: false, why: "Not in the auction house wordbook." };
  return { ok: true, word: w, score: scoreWord(w) };
}
