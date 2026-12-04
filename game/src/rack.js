// Rack dealing and word finding. A rack is eight letter tiles. Every rack is
// dealt around a planted word that starts with the chain letter, so a legal
// cast always exists; the rest of the tiles come from the letter bag.

import { BY_START, LETTER_BAG, letterSum } from "./dictionary.js";

export const RACK_SIZE = 8;

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

function drawTile(rng) {
  return LETTER_BAG[Math.floor(rng() * LETTER_BAG.length)];
}

// Can `word` be spelled from these tiles, using each tile at most once?
export function formable(word, rack) {
  const counts = {};
  for (const tile of rack) counts[tile] = (counts[tile] || 0) + 1;
  for (const ch of word) {
    if (!counts[ch]) return false;
    counts[ch] -= 1;
  }
  return true;
}

// Every dictionary word that starts with `start` and fits this rack.
export function findWords(rack, start) {
  const out = [];
  for (const word of BY_START.get(start) ?? []) {
    if (word.length <= RACK_SIZE && formable(word, rack)) out.push(word);
  }
  return out;
}

// Deal a rack that is guaranteed to contain a castable word for `start`:
// plant one dictionary word's letters, then fill the rack from the bag.
export function dealRack(rng, start) {
  const candidates = (BY_START.get(start) ?? []).filter((w) => w.length <= RACK_SIZE);
  const planted = candidates.length ? pick(rng, candidates) : start + "EA";
  const rack = planted.split("");
  while (rack.length < RACK_SIZE) rack.push(drawTile(rng));
  // Shuffle so the planted word is not sitting in order.
  for (let i = rack.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [rack[i], rack[j]] = [rack[j], rack[i]];
  }
  return rack;
}

// Replace the tiles a cast used with fresh draws.
export function refillRack(rng, rack, usedWord) {
  const next = rack.slice();
  for (const ch of usedWord) {
    const at = next.indexOf(ch);
    if (at >= 0) next[at] = drawTile(rng);
  }
  return next;
}

// Guarantee this rack can cast for `start`: if no dictionary word fits,
// plant one — its letters take some slots, the rack's other tiles stay.
// This is what keeps every turn playable no matter how cruel the chain
// letter is; the duel is lost on damage, never on a dead rack.
export function ensurePlayable(rng, rack, start) {
  if (findWords(rack, start).length) return rack;
  const candidates = (BY_START.get(start) ?? []).filter((w) => w.length <= RACK_SIZE);
  if (!candidates.length) return rack;
  const planted = pick(rng, candidates);
  const next = rack.slice();
  const used = new Set();
  const spare = [];
  for (let i = 0; i < next.length; i++) spare.push(i);
  for (const ch of planted) {
    const at = next.findIndex((tile, i) => tile === ch && !used.has(i));
    if (at >= 0) {
      used.add(at);
      spare.splice(spare.indexOf(at), 1);
    } else {
      const slot = spare.shift();
      next[slot] = ch;
      used.add(slot);
    }
  }
  return next;
}

// The best cast this rack can make for `start`, by damage. Used for hints
// and by the stronger duelists.
export function bestWord(rack, start, damageOf) {
  let best = null;
  let bestDamage = -1;
  for (const word of findWords(rack, start)) {
    const damage = damageOf(word);
    if (damage > bestDamage) {
      bestDamage = damage;
      best = word;
    }
  }
  return best;
}

export function rackValue(rack) {
  return rack.reduce((sum, tile) => sum + letterSum(tile), 0);
}
