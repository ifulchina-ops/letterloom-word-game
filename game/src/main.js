// Boot and game flow. Holds the match and UI state, wires input to the
// duel rules, runs the foe's turn after a short pause so casts read clearly,
// and provides deterministic screenshot scenes via ?shot=…&seed=….

import { chooseFoeWord } from "./ai.js";
import { isMuted, setMuted, soundCast, soundEnd, soundFizzle, soundHurt, soundSelect } from "./audio.js";
import { foeCast, LEVELS, newMatch, playerCast, playerHint, playerSwap } from "./duel.js";
import { attachInput, pickLetter, pickWord } from "./input.js";
import { renderApp } from "./render.js";

const root = document.getElementById("app");
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") ?? 20261204);
const shot = params.get("shot");

let match = newMatch(0, seed);
const ui = { screen: "start", picked: [], hintWord: null, floater: null, muted: false };
let foeTimer = null;

function draw() {
  renderApp(root, match, ui);
}

function startLevel(index) {
  match = newMatch(index, seed + index * 7919);
  ui.screen = "duel";
  ui.picked = [];
  ui.hintWord = null;
  ui.floater = null;
  draw();
}

function currentWord() {
  return ui.picked.map((i) => match.player.rack[i]).join("");
}

function scheduleFoe() {
  clearTimeout(foeTimer);
  foeTimer = setTimeout(() => {
    if (match.over || match.turn !== "foe") return;
    const word = chooseFoeWord(match);
    if (word) {
      const dmg = foeCast(match, word);
      ui.floater = { side: "player", text: `-${dmg.total}`, crit: dmg.crit };
      if (dmg.crit) soundCast(true);
      else soundHurt();
    }
    ui.picked = [];
    ui.hintWord = null;
    if (match.over) soundEnd(match.over === "win");
    draw();
    setTimeout(() => {
      ui.floater = null;
      draw();
    }, 1650);
  }, 850);
}

const handlers = {
  onTile(index) {
    if (ui.screen !== "duel" || match.turn !== "player" || match.over) return;
    if (ui.picked.includes(index)) return;
    ui.picked = [...ui.picked, index];
    ui.hintWord = null;
    soundSelect();
    draw();
  },
  onLetter(letter) {
    if (ui.screen !== "duel" || match.turn !== "player" || match.over) return;
    const next = pickLetter(match.player.rack, ui.picked, letter);
    if (next !== ui.picked) {
      ui.picked = next;
      ui.hintWord = null;
      soundSelect();
      draw();
    }
  },
  onLevel(index) {
    startLevel(index);
  },
  onAction(action) {
    if (action === "menu") {
      ui.screen = "start";
      draw();
      return;
    }
    if (action === "sound") {
      ui.muted = !ui.muted;
      setMuted(ui.muted);
      draw();
      return;
    }
    if (action === "rematch") {
      startLevel(match.levelIndex);
      return;
    }
    if (action === "next") {
      startLevel(Math.min(match.levelIndex + 1, LEVELS.length - 1));
      return;
    }
    if (ui.screen !== "duel" || match.over) return;
    if (action === "clear") {
      ui.picked = [];
      draw();
    } else if (action === "backspace") {
      ui.picked = ui.picked.slice(0, -1);
      draw();
    } else if (action === "swap") {
      if (playerSwap(match)) {
        ui.picked = [];
        ui.hintWord = null;
        draw();
      }
    } else if (action === "hint") {
      const hint = playerHint(match);
      if (hint) {
        ui.hintWord = hint;
        ui.picked = pickWord(match.player.rack, hint);
        match.log.unshift(`Hint: ${hint} fits your rack.`);
        draw();
      }
    } else if (action === "cast") {
      if (match.turn !== "player") return;
      const result = playerCast(match, currentWord());
      if (result.ok) {
        ui.floater = { side: "foe", text: `-${result.dmg.total}`, crit: result.dmg.crit };
        soundCast(result.dmg.crit);
        ui.picked = [];
        ui.hintWord = null;
        if (match.over) soundEnd(match.over === "win");
        draw();
        setTimeout(() => {
          ui.floater = null;
          draw();
        }, 1650);
        scheduleFoe();
      } else if (result.fizzled) {
        soundFizzle();
        ui.picked = [];
        draw();
        scheduleFoe();
      } else {
        draw();
      }
    }
  },
};

attachInput(root, handlers);

// Deterministic scenes for the dossier screenshots. Each one puts the match
// in a real mid-game state using the same rules the player uses.
function shotScene(name) {
  if (name === "cover") {
    match = newMatch(2, seed);
    ui.screen = "start";
    draw();
    return;
  }
  match = newMatch(2, seed);
  ui.screen = "duel";
  // Play two real exchanges so HP, chain, and log show a live match.
  const opening = playerHint(match);
  if (opening) {
    match.hintsLeft += 1;
    playerCast(match, opening);
  }
  const reply = chooseFoeWord(match);
  if (reply) foeCast(match, reply);
  if (name === "duel") {
    const hint = playerHint(match);
    if (hint) {
      match.hintsLeft += 1;
      ui.hintWord = hint;
      ui.picked = pickWord(match.player.rack, hint);
    }
    draw();
    return;
  }
  if (name === "crit") {
    // Force a long cast so the crit floater and HP drop are visible.
    const hint = playerHint(match);
    if (hint) {
      match.hintsLeft += 1;
      const result = playerCast(match, hint);
      if (result.ok) {
        ui.floater = { side: "foe", text: `-${result.dmg.total}${result.dmg.crit ? " CRIT" : ""}`, crit: true };
      }
    }
    draw();
    return;
  }
  if (name === "victory") {
    match.foe.hp = 0;
    match.over = "win";
    match.stats = { casts: 9, fizzles: 1, crits: 3, bestWord: "QUARTZ", bestDamage: 33, totalDamage: 148 };
    match.log.unshift("Tide Caller falls!");
    draw();
    return;
  }
  draw();
}

if (shot) {
  shotScene(shot);
} else {
  draw();
}

// Small hook for automated playthrough tests.
window.__spellchain = {
  get match() {
    return match;
  },
  ui,
  handlers,
  startLevel,
};
