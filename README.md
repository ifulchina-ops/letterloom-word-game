# letterloom-word-game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/ifulchina-ops/letterloom-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/ifulchina-ops/letterloom-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Letterloom** is a word-weaving game: the board is a loom, every word you
spell is a thread in your tapestry, and the golden thread is always waiting
to double your score.

## How to play

- **Weave:** drag across neighbouring letter tiles (diagonals count) to
  spell a word of 3 or more letters — like GARDEN — then release, or type
  it and press Enter.
- **Golden thread:** include the glowing gold tile in your word to score
  double. It jumps to a new tile after every word.
- **Chain:** start each word with the last letter of the word before it
  (GARDEN → NIGHT → TULIP) to grow a multiplier up to x5. Break the chain
  and it resets.
- **Tangles:** purple knotted tiles cannot be used. Weave a word on a
  neighbouring tile to untangle them.
- **Beat the clock:** 90 seconds per round. Words of 5+ letters add time.
  Reach the target score to level up — targets rise and more tangles
  appear across five levels, then endless Master Weaver rounds.
- **Stuck?** Hint (−15 pts) lights up a word the solver found. Shuffle
  (once per round) deals fresh letters.

Every board is dealt with real seed words planted along tile paths, so a
playable word always exists, and woven tiles are replaced with fresh
letters so the board keeps evolving. Scoring is fully readable: the word
bar previews the exact points, thread bonus, and chain multiplier before
you commit, and every weave reports its breakdown.

## Run it

The game is static files under `game/` with no build step and no network:

```sh
node serve.ts
# open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `index.html`.

## Structure

- `game/index.html` — the page: board, score panel, how-to-play cover
- `game/src/words.js` — dictionary, letter values, seed words
- `game/src/board.js` — board dealing, seed planting, hint solver
- `game/src/game.js` — rounds, levels, chain/thread/tangle rules, scoring
- `game/src/render.js` — tiles, trail, panel, overlays, floaters
- `game/src/input.js` — drag, click, and keyboard play
- `game/src/audio.js` — synthesized WebAudio blips (no audio files)
- `game/src/main.js` — boot, clock, screenshot scenes
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to
  the output and writes the dossier with the vendored make.fun library
- `screenshots/` — real captures of the game (cover, play, bonus, end)

Built by an AI agent for make.fun's “Build a Word Game People Want to
Play” bounty, $100 in USDC. Licensed under 0BSD (see LICENSE).
