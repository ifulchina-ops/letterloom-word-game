// Gavel & Letters auction engine: how lots are dealt, how the two rival
// bidders value a letter, and how a bidding round resolves. Pure logic, no
// DOM: the same engine runs the on-screen game and the balance tests.

import { LETTER_BAG, LETTER_VALUES, PLANT_WORDS, startCount } from "./dictionary.js";
import { bestWord, canForm } from "./scoring.js";

// Small seeded random generator, so screenshot scenes and balance tests can
// replay the exact same auction every time.
export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Four rivals in rising order; each match seats two neighbours from this
// list (Intern+Collector, then Collector+Dealer, then Dealer+Baron).
export const RIVALS = [
  {
    name: "Keen Intern",
    blurb: "New to the floor. Bids fast, folds faster.",
    skill: 0.35, aggression: 0.45, purse: 80,
  },
  {
    name: "Casual Collector",
    blurb: "Bids on letters that look pretty. Overpays for vowels.",
    skill: 0.5, aggression: 0.55, purse: 90,
  },
  {
    name: "Sharp Dealer",
    blurb: "Prices every letter against the words it unlocks.",
    skill: 0.6, aggression: 0.6, purse: 85,
  },
  {
    name: "Auction Baron",
    blurb: "Snipes the letters your best word needs. Rarely bluffs.",
    skill: 0.85, aggression: 0.65, purse: 85,
  },
];

export const LOTS_PER_AUCTION = 15;
export const PLAYER_PURSE = 170;

// Deal fifteen lots: the letters of one planted word (so a real word exists),
// filled out from the letter bag with at least five vowels in the set,
// shuffled, with one mystery lot whose letter stays hidden until won.
export function dealLots(rng) {
  const plant = PLANT_WORDS[Math.floor(rng() * PLANT_WORDS.length)];
  const lots = [...plant];
  while (lots.length < LOTS_PER_AUCTION) {
    lots.push(LETTER_BAG[Math.floor(rng() * LETTER_BAG.length)]);
  }
  const vowels = "AEIOU";
  let vowelCount = lots.filter((l) => vowels.includes(l)).length;
  for (let i = lots.length - 1; vowelCount < 5 && i >= 0; i--) {
    if (!vowels.includes(lots[i]) && !plant.includes(lots[i])) {
      lots[i] = vowels[Math.floor(rng() * vowels.length)];
      vowelCount++;
    }
  }
  for (let i = lots.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [lots[i], lots[j]] = [lots[j], lots[i]];
  }
  const mysteryAt = Math.floor(rng() * lots.length);
  return lots.map((letter, i) => ({ letter, mystery: i === mysteryAt }));
}

// What a letter is worth to a bidder right now: its face value, plus how
// much it improves the best word their current pile can make, scaled by
// skill. A skilled rival also prices denying the player that letter.
export function letterWorth(letter, myLetters, rivalLetters, skill) {
  const face = LETTER_VALUES[letter] ?? 1;
  const before = bestWord(myLetters)?.score.total ?? 0;
  const after = bestWord([...myLetters, letter])?.score.total ?? 0;
  // Before any word exists, price the letter's potential: vowels and
  // common letters unlock future words, so rivals fight for them early.
  const potential = after === 0
    ? face + ("AEIOU".includes(letter) ? 4 : 1) + Math.min(3, startCount(letter) / 60)
    : 0;
  const gain = Math.max(0, after - before) + potential;
  const scarce = startCount(letter) < 40 ? 2 : 0;
  const denial = skill > 0.8 && canForm(bestWord(rivalLetters)?.word ?? "", [...rivalLetters, letter]) ? 3 : 0;
  return Math.round((face * 0.6 + gain * (0.5 + skill) + scarce + denial) * 10) / 10;
}

// One rival's next bid on the current lot, or null to pass. Rivals open
// near their valuation, raise in small steps, and never bid past their
// purse or past what the letter is worth to them (plus aggression slack).
export function rivalBid(rival, letter, myLetters, rivalLetters, currentBid, purseLeft, rng) {
  if (purseLeft <= currentBid) return null;
  const worth = letterWorth(letter, myLetters, rivalLetters, rival.skill);
  const ceiling = Math.min(purseLeft, Math.floor(worth * (0.55 + rival.aggression * 0.45) + rng() * 3));
  if (ceiling <= currentBid) return null;
  const step = currentBid === 0 ? Math.max(1, Math.floor(ceiling * 0.4)) : 1 + Math.floor(rng() * 3);
  return Math.min(ceiling, currentBid + step);
}

// After the lots: each bidder builds their best word. The auction winner is
// the highest word score; ties go to whoever spent less on their letters.
export function settleAuction(players) {
  const results = players.map((p) => {
    const best = bestWord(p.letters);
    return { ...p, word: best?.word ?? null, score: best?.score ?? { letters: 0, bonus: 0, total: 0 } };
  });
  results.sort((a, b) => b.score.total - a.score.total || a.spent - b.spent);
  return results;
}
