// Duel rules and match state. Two wizards trade word-casts: every word must
// start with the last letter of the word before it, so the chain letter is
// always on screen. Damage comes from letter values, a length bonus, and a
// critical multiplier for rare letters or long words. A word with a double
// letter echoes, healing its caster a little.

import { isWord, letterSum, startCount } from "./dictionary.js";
import { dealRack, ensurePlayable, findWords, formable, makeRng, refillRack } from "./rack.js";

export const LEVELS = [
  { name: "Duel 1 · Apprentice Pip", foeHp: 60, foeSkill: 0, foeName: "Pip the Apprentice" },
  { name: "Duel 2 · Ember Witch", foeHp: 80, foeSkill: 1, foeName: "Ember Witch" },
  { name: "Duel 3 · Tide Caller", foeHp: 100, foeSkill: 2, foeName: "Tide Caller" },
  { name: "Duel 4 · Gloom Knight", foeHp: 120, foeSkill: 3, foeName: "Gloom Knight" },
  { name: "Duel 5 · Archmage Vex", foeHp: 140, foeSkill: 4, foeName: "Archmage Vex" },
];

export const PLAYER_HP = 100;
const RARE = new Set(["J", "Q", "X", "Z"]);

export function lengthBonus(word) {
  if (word.length >= 8) return 15;
  if (word.length === 7) return 10;
  if (word.length === 6) return 6;
  if (word.length === 5) return 3;
  return 0;
}

export function isCrit(word) {
  if (word.length >= 7) return true;
  for (const ch of word) if (RARE.has(ch)) return true;
  return false;
}

export function echoHeal(word) {
  for (let i = 1; i < word.length; i++) {
    if (word[i] === word[i - 1]) return 5;
  }
  return 0;
}

// Full damage breakdown for one word, shown to the player before casting.
export function damageOf(word) {
  const letters = letterSum(word);
  const bonus = lengthBonus(word);
  const crit = isCrit(word);
  const total = Math.round((letters + bonus) * (crit ? 1.5 : 1));
  return { letters, bonus, crit, total, heal: echoHeal(word) };
}

export function newMatch(levelIndex, seed) {
  const level = LEVELS[Math.min(levelIndex, LEVELS.length - 1)];
  const rng = makeRng(seed);
  const start = "S";
  return {
    levelIndex,
    level,
    rng,
    chain: start,
    turn: "player",
    player: { hp: PLAYER_HP, maxHp: PLAYER_HP, rack: dealRack(rng, start), lastWord: null },
    foe: { hp: level.foeHp, maxHp: level.foeHp, rack: dealRack(rng, start), lastWord: null },
    log: [`${level.foeName} steps into the arena. The chain opens on ${start}.`],
    stats: { casts: 0, fizzles: 0, crits: 0, bestWord: null, bestDamage: 0, totalDamage: 0 },
    swapsLeft: 1,
    hintsLeft: 2,
    over: null,
  };
}

// Why a word cannot be cast right now, or null when it can. Wrong-start and
// not-in-dictionary are reported separately because they feel different:
// a wrong start is blocked, a non-word fizzles and costs the turn.
export function castProblem(match, word) {
  if (!word) return { kind: "empty", message: "Pick tiles to spell a word of 4+ letters." };
  if (word.length < 4) return { kind: "short", message: "Words need at least 4 letters." };
  if (word[0] !== match.chain) {
    return { kind: "chain", message: `The chain demands a word starting with ${match.chain}.` };
  }
  if (!formable(word, match.player.rack)) {
    return { kind: "rack", message: "That word does not fit your tiles." };
  }
  if (!isWord(word)) {
    return { kind: "fizzle", message: `${word} is not in the spellbook — the cast fizzles!` };
  }
  return null;
}

function applyCast(match, side, word) {
  const me = match[side];
  const foe = side === "player" ? match.foe : match.player;
  const dmg = damageOf(word);
  foe.hp = Math.max(0, foe.hp - dmg.total);
  if (dmg.heal) me.hp = Math.min(me.maxHp, me.hp + dmg.heal);
  me.lastWord = word;
  const nextStart = word[word.length - 1];
  me.rack = refillRack(match.rng, me.rack, word);
  match.chain = nextStart;
  // The next caster's rack is guaranteed a castable word for the new chain
  // letter, so a cruel ending narrows their choices but never dead-ends them.
  foe.rack = ensurePlayable(match.rng, foe.rack, nextStart);
  const who = side === "player" ? "You cast" : `${match.level.foeName} casts`;
  match.log.unshift(
    `${who} ${word} for ${dmg.total} damage${dmg.crit ? " — CRIT!" : ""}` +
      (dmg.heal ? ` and echo-heal ${dmg.heal}.` : ".") +
      ` Chain moves to ${nextStart}.`
  );
  if (side === "player") {
    match.stats.casts += 1;
    match.stats.totalDamage += dmg.total;
    if (dmg.crit) match.stats.crits += 1;
    if (dmg.total > match.stats.bestDamage) {
      match.stats.bestDamage = dmg.total;
      match.stats.bestWord = word;
    }
  }
  if (foe.hp <= 0) {
    match.over = side === "player" ? "win" : "lose";
    match.log.unshift(side === "player" ? `${match.level.foeName} falls!` : "You fall. The chain breaks.");
  }
  return dmg;
}

export function playerCast(match, word) {
  const problem = castProblem(match, word);
  if (problem) {
    if (problem.kind === "fizzle") {
      match.stats.fizzles += 1;
      match.log.unshift(problem.message);
      match.turn = "foe";
      return { ok: false, fizzled: true, problem };
    }
    return { ok: false, fizzled: false, problem };
  }
  const dmg = applyCast(match, "player", word);
  if (!match.over) match.turn = "foe";
  return { ok: true, dmg };
}

export function foeCast(match, word) {
  const dmg = applyCast(match, "foe", word);
  if (!match.over) match.turn = "player";
  return dmg;
}

export function playerSwap(match) {
  if (match.swapsLeft <= 0 || match.turn !== "player" || match.over) return false;
  match.swapsLeft -= 1;
  match.player.rack = dealRack(match.rng, match.chain);
  match.log.unshift("You scatter your tiles and draw a fresh rack.");
  return true;
}

export function playerHint(match) {
  if (match.hintsLeft <= 0 || match.turn !== "player" || match.over) return null;
  const words = findWords(match.player.rack, match.chain);
  if (!words.length) return null;
  match.hintsLeft -= 1;
  words.sort((a, b) => damageOf(b).total - damageOf(a).total);
  return words[0];
}

// A chain letter is crueler when few dictionary words start with it. The
// stronger duelists weigh this when choosing how to end their words.
export function chainCruelty(letter) {
  return Math.max(0, 60 - startCount(letter));
}
