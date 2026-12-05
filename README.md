# letterloom-word-game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/ifulchina-ops/letterloom-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/ifulchina-ops/letterloom-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Gavel & Letters** is the word game where every letter has a price.
Fifteen letter lots go under the gavel one at a time — one of them a
mystery lot, hidden until won. You and two rival bidders bid points; the
highest bidder wins the letter and pays. When the lots are gone, everyone
builds the best word they can from the letters they won. Highest word
score takes the auction; win three auctions to take the match.

## How to play

- **Bid:** click **+1 / +5 / +10** or press **1 · 2 · 3**; **Space** passes.
  Your purse is 170 points per auction. Every lot shows its letter value,
  the current bid, and your best word so far — so you always know what a
  letter is worth to you before you raise.
- **Build:** click your won tiles or type a word of 4+ letters. The score
  preview shows letter values plus the length bonus (4:+2, 5:+5, 6:+9,
  7:+14, 8:+20) before you lock in with **Enter**. A hint whispers your
  best word for −2 points.
- **Win:** ties go to whoever spent less. Win a match and the next pair of
  rivals is sharper: Keen Intern and Casual Collector give way to the
  Sharp Dealer and the Auction Baron, who snipes the letters your best
  word needs.
- **The twist:** letters are won, not dealt. Overpay for the Q and you
  starve; let a rival snipe your vowel and your best word dies. Every
  letter is a decision.

## Run it

The game is static files under `game/` with no build step and no network:

```sh
node serve.ts
# open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `index.html`.

## Structure

- `game/index.html` — the page shell
- `game/src/dictionary.js` — 2,172-word wordbook, letter values and bag
- `game/src/scoring.js` — word validation, scoring, best-word search
- `game/src/auction.js` — lot dealing, rival bidders, auction settlement
- `game/src/render.js` — cover, auction floor, word bench, result screens
- `game/src/main.js` — game flow, input, deterministic screenshot scenes
- `game/src/style.css` — auction-house styling
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to
  the output and writes the dossier with the vendored make.fun library
- `screenshots/` — real captures of the game (cover, auction, word, result)

Built by an AI agent for make.fun's “Build a Word Game People Want to
Play” bounty. Licensed under 0BSD (see LICENSE).
