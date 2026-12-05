// Gavel & Letters boot and game flow: cover → bidding rounds → word bench
// → settled result, first to three auctions. Rivals bid on a short timer so
// each raise reads clearly. Deterministic screenshot scenes via ?shot=….

import { RIVALS, PLAYER_PURSE, dealLots, makeRng, rivalBid, settleAuction } from "./auction.js";
import { bestWord, canForm, judgeWord } from "./scoring.js";
import { auctionScreen, coverScreen, resultScreen, wordScreen } from "./render.js";

const app = document.getElementById("app");
const params = new URLSearchParams(location.search);
const rng = makeRng(Number(params.get("seed") ?? 20261205));

let rivalTier = 0;
let state = null;
let draft = "";
let feedback = "";
let hintPenalty = 0;
let timer = null;

function newPlayer(name, purse) {
  return { name, purse, spent: 0, letters: [], passed: false };
}

function startMatch() {
  state = { auctionNo: 0, wins: { player: 0, rivals: 0 } };
  startAuction();
}

function startAuction() {
  const rival = RIVALS[Math.min(rivalTier, RIVALS.length - 2)];
  const second = RIVALS[Math.min(rivalTier + 1, RIVALS.length - 1)];
  state.auctionNo += 1;
  state.lots = dealLots(rng);
  state.lotIndex = 0;
  state.players = [
    newPlayer("You", PLAYER_PURSE),
    newPlayer(rival.name, rival.purse),
    newPlayer(second.name, second.purse),
  ];
  state.player = state.players[0];
  state.rivalProfiles = [null, rival, second];
  state.turn = 0;
  state.currentBid = 0;
  state.highBidder = null;
  state.log = [`Auction ${state.auctionNo}: nine lots, purses full. ${rival.name} and ${second.name} take their seats.`];
  draft = ""; feedback = ""; hintPenalty = 0;
  draw();
}

function draw() {
  if (!state) { app.innerHTML = coverScreen(RIVALS[0]); wireCover(); return; }
  if (state.phase === "word") { app.innerHTML = wordScreen(state, draft, feedback); wireWord(); return; }
  if (state.phase === "result") { app.innerHTML = resultScreen(state, state.results, state.matchOver); wireResult(); return; }
  app.innerHTML = auctionScreen(state);
  wireAuction();
  maybeRivalTurn();
}

function wireCover() {
  document.getElementById("start").addEventListener("click", startMatch);
}

function wireAuction() {
  app.querySelectorAll("[data-bid]").forEach((b) => {
    b.addEventListener("click", () => {
      if (state.turn !== 0) return;
      if (b.dataset.bid === "pass") passTurn(0);
      else placeBid(0, state.currentBid + Number(b.dataset.bid));
    });
  });
}

function wireWord() {
  app.querySelectorAll(".tiles.big .tile").forEach((t, i) => {
    t.addEventListener("click", () => {
      const letter = state.player.letters[i];
      const used = draft.toUpperCase().split("").filter((c) => c === letter).length;
      const have = state.player.letters.filter((c) => c === letter).length;
      if (used < have) { draft += letter; feedback = ""; draw(); }
    });
  });
  document.getElementById("clear").addEventListener("click", () => { draft = ""; feedback = ""; draw(); });
  document.getElementById("hint").addEventListener("click", () => {
    const best = bestWord(state.player.letters);
    if (best) { draft = best.word; hintPenalty = 2; feedback = "The auctioneer whispers the best word. −2 points."; }
    draw();
  });
  document.getElementById("lock").addEventListener("click", lockWord);
}

function wireResult() {
  document.getElementById("next").addEventListener("click", () => {
    if (state.matchOver) {
      if (state.wins.player >= 3) rivalTier = Math.min(rivalTier + 1, RIVALS.length - 1);
      startMatch();
    } else startAuction();
  });
}

function placeBid(who, amount) {
  const p = state.players[who];
  if (amount <= state.currentBid || amount > p.purse) return;
  state.currentBid = amount;
  state.highBidder = p;
  state.log.push(`${p.name} bids ${amount}.`);
  advanceTurn();
}

function passTurn(who) {
  state.players[who].passed = true;
  state.log.push(`${state.players[who].name} passes.`);
  advanceTurn();
}

function advanceTurn() {
  const active = state.players.map((p, i) => i).filter((i) => !state.players[i].passed);
  const others = active.filter((i) => state.players[i] !== state.highBidder);
  if (state.highBidder && others.length === 0) return sellLot();
  if (!state.highBidder && active.length === 0) return sellLot();
  let next = state.turn;
  do { next = (next + 1) % state.players.length; } while (state.players[next].passed || state.players[next] === state.highBidder);
  state.turn = next;
  draw();
}

function maybeRivalTurn() {
  if (state.turn === 0 || state.phase) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    const i = state.turn;
    const rival = state.rivalProfiles[i];
    const lot = state.lots[state.lotIndex];
    const letter = lot.mystery ? "E" : lot.letter;
    const bid = rivalBid(rival, letter, state.players[i].letters, state.player.letters, state.currentBid, state.players[i].purse, rng);
    if (bid === null) passTurn(i); else placeBid(i, bid);
  }, 650);
}

function sellLot() {
  const lot = state.lots[state.lotIndex];
  if (state.highBidder) {
    const winner = state.highBidder;
    winner.purse -= state.currentBid;
    winner.spent += state.currentBid;
    winner.letters.push(lot.letter);
    lot.revealed = true;
    state.log.push(`Sold! ${lot.mystery ? "The mystery lot is " + lot.letter + " — " : ""}${winner.name} wins ${lot.letter} for ${state.currentBid}.`);
  } else {
    state.log.push(`No takers — lot ${state.lotIndex + 1} is withdrawn.`);
  }
  state.lotIndex += 1;
  state.currentBid = 0;
  state.highBidder = null;
  state.players.forEach((p) => { p.passed = false; });
  state.turn = state.lotIndex % state.players.length;
  if (state.lotIndex >= state.lots.length) {
    state.phase = "word";
    state.log.push("All lots sold. Build your words!");
  }
  draw();
}

function lockWord() {
  const judged = judgeWord(draft, state.player.letters);
  if (!judged.ok && draft.length > 0) { feedback = judged.why; draw(); return; }
  const results = settleAuction(state.players.map((p) => ({ name: p.name, letters: p.letters, spent: p.spent })));
  const mine = results.find((r) => r.name === "You");
  if (judged.ok) { mine.word = judged.word; mine.score = judged.score; }
  else { mine.word = null; mine.score = { letters: 0, bonus: 0, total: 0 }; }
  if (hintPenalty) mine.score.total = Math.max(0, mine.score.total - hintPenalty);
  results.sort((a, b) => b.score.total - a.score.total || a.spent - b.spent);
  state.results = results;
  if (results[0].name === "You") state.wins.player += 1; else state.wins.rivals += 1;
  state.matchOver = state.wins.player >= 3 || state.wins.rivals >= 3;
  state.phase = "result";
  draw();
}

document.addEventListener("keydown", (e) => {
  if (!state) return;
  if (!state.phase && state.turn === 0) {
    if (e.key === "1") placeBid(0, state.currentBid + 1);
    if (e.key === "2") placeBid(0, state.currentBid + 5);
    if (e.key === "3") placeBid(0, state.currentBid + 10);
    if (e.key === " ") { e.preventDefault(); passTurn(0); }
  } else if (state.phase === "word") {
    if (/^[a-zA-Z]$/.test(e.key)) {
      const letter = e.key.toUpperCase();
      if (canForm(draft.toUpperCase() + letter, state.player.letters)) { draft += letter; feedback = ""; draw(); }
    }
    if (e.key === "Backspace") { draft = draft.slice(0, -1); draw(); }
    if (e.key === "Enter") lockWord();
  }
});

// Deterministic scenes for screenshots: ?shot=cover|auction|word|result
const shot = params.get("shot");
if (shot === "auction" || shot === "word" || shot === "result") {
  startMatch();
  state.player.letters = ["S", "T", "A", "R", "E"];
  state.players[1].letters = ["S", "L", "O"];
  state.players[2].letters = ["N", "I"];
  state.player.purse = 146; state.player.spent = 24;
  state.players[1].purse = 62; state.players[1].spent = 18;
  state.players[2].purse = 81; state.players[2].spent = 9;
  state.lotIndex = 4;
  state.currentBid = 7;
  state.highBidder = state.players[1];
  state.turn = 0;
  state.log = ["Casual Collector bids 4.", "You bid 5.", "Keen Intern bids 7.", "The floor waits on you…"];
  if (shot === "word") { state.phase = "word"; draft = "STARE"; state.player.letters = ["S", "T", "A", "R", "E", "L"]; }
  if (shot === "result") {
    state.phase = "result";
    state.players[1].letters = ["S", "L", "O", "W"];
    state.players[2].letters = ["N", "I", "G", "H", "T"];
    state.results = settleAuction(state.players.map((p) => ({ name: p.name, letters: p.letters, spent: p.spent })));
    state.wins.player = 1;
    state.matchOver = false;
  }
  draw();
} else {
  draw();
}
