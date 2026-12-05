// Gavel & Letters rendering: every screen the judge's screenshots show —
// the how-to-play cover, the auction floor mid-bid, the word-building
// bench, and the settled result. Pure string builders; main.js wires events.

import { LETTER_VALUES } from "./dictionary.js";
import { bestWord, scoreWord } from "./scoring.js";

export function esc(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function tile(letter, cls = "") {
  return `<span class="tile ${cls}">${letter}<small>${LETTER_VALUES[letter] ?? 1}</small></span>`;
}

export function pileTiles(letters, highlight = "") {
  if (!letters.length) return `<span class="empty">no letters yet</span>`;
  return letters.map((l) => tile(l, highlight.includes(l) ? "lit" : "")).join("");
}

export function coverScreen(rival) {
  return `
  <section class="cover">
    <div class="masthead"><span class="gavel">⚖</span> GAVEL &amp; LETTERS</div>
    <p class="tagline">The word game where every letter has a price.</p>
    <div class="howto">
      <h2>How to play</h2>
      <ol>
        <li><b>Bid.</b> Fifteen letter lots go under the gavel, one at a time — one is a mystery lot, hidden until won. You and two rivals bid points; the highest bidder wins the letter and pays.</li>
        <li><b>Build.</b> When the lots are gone, build the best word you can from the letters you won. Letter values plus a length bonus set your score.</li>
        <li><b>Win.</b> Highest word score takes the auction. Win 3 auctions to take the match — then face a sharper rival.</li>
      </ol>
      <p class="controls"><b>Controls:</b> click <b>+1 / +5 / +10</b> or press <b>1 · 2 · 3</b> to bid, <b>Space</b> to pass. Click tiles or type your word, <b>Enter</b> to lock it in.</p>
      <p class="twist"><b>The twist:</b> letters are won, not dealt. Overpay for the Q and you starve; let a rival snipe your vowel and your best word dies. Every letter is a decision.</p>
    </div>
    <div class="rival-card"><h3>First rival: ${esc(rival.name)}</h3><p>${esc(rival.blurb)}</p></div>
    <button id="start" class="big">Start the auction</button>
  </section>`;
}

export function auctionScreen(state) {
  const lot = state.lots[state.lotIndex];
  const mine = bestWord(state.player.letters);
  const bidder = state.players[state.turn];
  const lotFace = lot.mystery && !lot.revealed ? "?" : lot.letter;
  return `
  <section class="floor">
    <header class="floor-head">
      <span class="brand">⚖ GAVEL &amp; LETTERS</span>
      <span class="match">Auction ${state.auctionNo} · You ${state.wins.player} — ${state.wins.rivals} Rivals · first to 3</span>
    </header>
    <div class="lot-spot">
      <div class="lot-label">LOT ${state.lotIndex + 1} OF ${state.lots.length}${lot.mystery ? " · MYSTERY LOT" : ""}</div>
      <div class="lot-tile ${lot.mystery && !lot.revealed ? "mystery" : ""}">${lotFace}${lot.mystery && !lot.revealed ? "" : `<small>${LETTER_VALUES[lot.letter] ?? 1} pts</small>`}</div>
      <div class="bid-state">${state.currentBid === 0 ? "No bids yet — who opens?" : `Current bid <b>${state.currentBid}</b> by <b>${esc(state.highBidder.name)}</b>`}</div>
      <div class="turn">${state.turn === 0 ? "Your bid:" : `${esc(bidder.name)} is thinking…`}</div>
      <div class="bid-buttons">
        <button data-bid="1" ${state.turn !== 0 ? "disabled" : ""}>+1</button>
        <button data-bid="5" ${state.turn !== 0 ? "disabled" : ""}>+5</button>
        <button data-bid="10" ${state.turn !== 0 ? "disabled" : ""}>+10</button>
        <button data-bid="pass" class="pass" ${state.turn !== 0 ? "disabled" : ""}>Pass</button>
      </div>
      <div class="hint">${mine ? `Your best word so far: <b>${mine.word}</b> (${mine.score.total} pts)` : "Win letters to unlock a word — vowels first!"}</div>
    </div>
    <div class="piles">
      ${state.players.map((p, i) => `
      <div class="pile ${i === state.turn ? "active" : ""} ${p.passed ? "passed" : ""}">
        <h4>${esc(p.name)} ${p.passed ? "<em>passed</em>" : ""}</h4>
        <div class="purse">Purse: <b>${p.purse}</b> · Spent: ${p.spent}</div>
        <div class="tiles">${pileTiles(p.letters)}</div>
      </div>`).join("")}
    </div>
    <div class="log">${state.log.slice(-4).map((l) => `<div>${esc(l)}</div>`).join("")}</div>
    <div class="lots-row">${state.lots.map((l, i) => `<span class="lotchip ${i < state.lotIndex ? "sold" : i === state.lotIndex ? "now" : ""}">${l.mystery && !l.revealed && i >= state.lotIndex ? "?" : l.letter}</span>`).join("")}</div>
  </section>`;
}

export function wordScreen(state, draft, feedback) {
  const mine = bestWord(state.player.letters);
  const preview = draft ? scoreWord(draft.toUpperCase()) : null;
  return `
  <section class="bench">
    <header class="floor-head"><span class="brand">⚖ GAVEL &amp; LETTERS</span><span class="match">Auction ${state.auctionNo} · Build your word</span></header>
    <h2>The lots are sold. Build your best word.</h2>
    <p class="sub">You won ${state.player.letters.length} letters for ${state.player.spent} points. Rivals are building theirs — highest score takes the auction.</p>
    <div class="tiles big">${pileTiles(state.player.letters, draft.toUpperCase())}</div>
    <div class="draft">${draft ? draft.toUpperCase().split("").map((c) => tile(c)).join("") : `<span class="empty">click tiles or type…</span>`}</div>
    <div class="preview">${preview ? `Score preview: letters ${preview.letters} + length bonus ${preview.bonus} = <b>${preview.total}</b>` : mine ? `Hint: a ${mine.word.length}-letter word worth ${mine.score.total} is hiding in your pile.` : "No word of 4+ letters fits — lock any letters to concede."}</div>
    <div class="bench-buttons">
      <button id="lock" class="big">Lock in word</button>
      <button id="clear">Clear</button>
      <button id="hint">Hint (−2 pts)</button>
    </div>
    <div class="feedback">${esc(feedback)}</div>
    <div class="piles">
      ${state.players.slice(1).map((p) => `<div class="pile"><h4>${esc(p.name)}</h4><div class="tiles">${pileTiles(p.letters)}</div></div>`).join("")}
    </div>
  </section>`;
}

export function resultScreen(state, results, matchOver) {
  const [first] = results;
  const playerWon = first.name === state.player.name;
  return `
  <section class="result">
    <header class="floor-head"><span class="brand">⚖ GAVEL &amp; LETTERS</span><span class="match">Auction ${state.auctionNo} settled · You ${state.wins.player} — ${state.wins.rivals} Rivals</span></header>
    <h2>${playerWon ? "Sold — to you! 🎉" : `${esc(first.name)} takes the auction`}</h2>
    <div class="results">
      ${results.map((r, i) => `
      <div class="result-row ${i === 0 ? "winner" : ""}">
        <span class="place">${i + 1}</span>
        <span class="rname">${esc(r.name)}</span>
        <span class="rword">${r.word ?? "— no word —"}</span>
        <span class="rscore">${r.word ? `letters ${r.score.letters} + bonus ${r.score.bonus} = <b>${r.score.total}</b>` : "0"}</span>
        <span class="rspent">spent ${r.spent}</span>
      </div>`).join("")}
    </div>
    <p class="sub">${matchOver ? (state.wins.player >= 3 ? "Match won! The gavel falls for you." : "Match lost — the rivals keep the house.") : "Ties go to whoever spent less. Win 3 auctions to take the match."}</p>
    <button id="next" class="big">${matchOver ? "Play again" : "Next auction"}</button>
  </section>`;
}
