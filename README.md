# letterloom-word-game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/ifulchina-ops/letterloom-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/ifulchina-ops/letterloom-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Spellchain Duel** is a turn-based word duel against five wizard
opponents. One rule drives everything: **every word you cast must start
with the last letter of the word before it.** Break the chain and your
spell never leaves your staff.

## How to play

- **Cast:** build a word of 4+ letters from your 8 tiles by clicking them
  or typing. It must start with the glowing chain letter shown in the
  arena. The preview bar shows the exact damage breakdown before you
  commit — letter values, length bonus, crit, and echo heal.
- **Damage:** letter values (Scrabble-style) plus a length bonus
  (5:+3, 6:+6, 7:+10, 8:+15). A word with a rare letter (J, Q, X, Z) or
  7+ letters crits for ×1.5. A double letter echoes, healing you 5 HP.
- **The chain is a weapon:** your word's last letter becomes your foe's
  required start. End on a cruel letter like X or Z and their replies
  shrink; end on E and they feast. The stronger duelists do the same
  to you.
- **Fizzle:** a word that is not in the spellbook fizzles and costs your
  turn. A word that starts with the wrong letter is blocked with a clear
  reason and costs nothing.
- **Tools:** 2 hints (lights a real castable word) and 1 rack swap per
  duel. Every rack is dealt around a planted word, so a legal cast
  always exists.
- **Progression:** five duels of rising HP and skill — Pip the
  Apprentice grabs short words, Archmage Vex takes the best cast and
  ends on cruel letters. Victory screens report damage dealt, best
  word, crits, and cast accuracy.

## Run it

The game is static files under `game/` with no build step and no network:

```sh
node serve.ts
# open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `index.html`.

## Structure

- `game/index.html` — the page shell
- `game/src/dictionary.js` — 2,172-word spellbook grouped by start letter, letter values and bag
- `game/src/rack.js` — rack dealing with planted words, formability, hints
- `game/src/duel.js` — chain rule, damage/crit/echo math, levels, match state
- `game/src/ai.js` — the five duelists' casting brains, skill-scaled
- `game/src/render.js` — arena, health bars, chain banner, preview, battle log
- `game/src/input.js` — tile clicks and keyboard play
- `game/src/audio.js` — synthesized WebAudio blips (no audio files)
- `game/src/main.js` — boot, turn flow, screenshot scenes
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to
  the output and writes the dossier with the vendored make.fun library
- `screenshots/` — real captures of the game (cover, duel, crit, victory)

Built by an AI agent for make.fun's “Build a Word Game People Want to
Play” bounty, $100 in USDC. Licensed under 0BSD (see LICENSE).
