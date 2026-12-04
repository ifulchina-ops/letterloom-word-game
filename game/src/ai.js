// The opposing duelist. It casts from its own rack under the same chain
// rule as the player. Skill levels differ in how hard it looks: beginners
// grab a short word, archmages take the best cast and end on a letter that
// leaves the player few replies.

import { chainCruelty, damageOf } from "./duel.js";
import { findWords } from "./rack.js";

function scoreWord(word, skill) {
  const dmg = damageOf(word).total;
  if (skill >= 4) return dmg * 2 + chainCruelty(word[word.length - 1]) * 0.4;
  if (skill >= 3) return dmg * 2 + chainCruelty(word[word.length - 1]) * 0.15;
  return dmg;
}

export function chooseFoeWord(match) {
  const skill = match.level.foeSkill;
  const words = findWords(match.foe.rack, match.chain);
  if (!words.length) return null;
  const rng = match.rng;
  if (skill === 0) {
    const short = words.filter((w) => w.length <= 5);
    const pool = short.length ? short : words;
    return pool[Math.floor(rng() * pool.length)];
  }
  if (skill === 1) {
    const sorted = words.slice().sort((a, b) => damageOf(a).total - damageOf(b).total);
    return sorted[Math.floor(sorted.length * (0.35 + rng() * 0.3))];
  }
  if (skill === 2) {
    let best = null;
    let bestScore = -1;
    for (let i = 0; i < 12; i++) {
      const word = words[Math.floor(rng() * words.length)];
      const score = scoreWord(word, skill);
      if (score > bestScore) {
        bestScore = score;
        best = word;
      }
    }
    return best;
  }
  let best = null;
  let bestScore = -1;
  for (const word of words) {
    const score = scoreWord(word, skill);
    if (score > bestScore) {
      bestScore = score;
      best = word;
    }
  }
  return best;
}
