// Rendering: builds the arena DOM from match state. The chain letter, both
// health bars, the live damage preview, and the battle log are always on
// screen, so a screenshot alone explains the game.

import { LETTER_VALUES } from "./dictionary.js";
import { castProblem, damageOf, LEVELS } from "./duel.js";

function wizardSvg(robe, hat, staff) {
  return `<svg viewBox="0 0 120 140" class="wizard" aria-hidden="true">
    <path d="M60 6 L84 58 L36 58 Z" fill="${hat}"/>
    <rect x="30" y="56" width="60" height="8" rx="4" fill="${hat}"/>
    <circle cx="60" cy="78" r="17" fill="#f2c99a"/>
    <path d="M44 88 Q60 104 76 88 L80 112 L40 112 Z" fill="#e8e2d4"/>
    <path d="M34 132 L48 96 L72 96 L86 132 Z" fill="${robe}"/>
    <rect x="88" y="34" width="5" height="92" rx="2" fill="#8a5a2b"/>
    <circle cx="90" cy="28" r="9" fill="${staff}"/>
    <circle cx="53" cy="76" r="2.4" fill="#26324a"/>
    <circle cx="67" cy="76" r="2.4" fill="#26324a"/>
  </svg>`;
}

function hpBar(side) {
  const pct = Math.max(0, Math.round((side.hp / side.maxHp) * 100));
  const tone = pct > 50 ? "hp-good" : pct > 25 ? "hp-mid" : "hp-low";
  return `<div class="hpbar"><div class="hpfill ${tone}" style="width:${pct}%"></div>
    <span class="hptext">${side.hp} / ${side.maxHp} HP</span></div>`;
}

function fighterCard(match, side, title, colors, active) {
  const f = match[side];
  const last = f.lastWord
    ? `<div class="lastword">Last cast: <strong>${f.lastWord}</strong> → chain ${f.lastWord[f.lastWord.length - 1]}</div>`
    : `<div class="lastword">No cast yet</div>`;
  return `<section class="fighter ${active ? "active" : ""}">
    ${wizardSvg(colors[0], colors[1], colors[2])}
    <h2>${title}</h2>
    ${hpBar(f)}
    ${last}
  </section>`;
}

function rackTiles(match, ui) {
  return match.player.rack
    .map((tile, i) => {
      const usedAt = ui.picked.indexOf(i);
      const used = usedAt >= 0;
      const chainGlow = tile === match.chain && ui.picked.length === 0 ? " chain-tile" : "";
      const hintGlow = ui.hintWord && ui.hintWord.includes(tile) ? " hint-tile" : "";
      return `<button class="tile${used ? " used" : ""}${chainGlow}${hintGlow}" data-tile="${i}" ${used || match.turn !== "player" || match.over ? "disabled" : ""}>
        <span class="tile-letter">${tile}</span>
        <span class="tile-value">${LETTER_VALUES[tile]}</span>
        ${used ? `<span class="tile-order">${usedAt + 1}</span>` : ""}
      </button>`;
    })
    .join("");
}

function preview(match, ui) {
  const word = ui.picked.map((i) => match.player.rack[i]).join("");
  if (!word) {
    return `<div class="preview empty">Start with <strong>${match.chain}</strong> — click tiles or type to build your word.</div>`;
  }
  const problem = castProblem(match, word);
  const dmg = damageOf(word);
  const parts = [`letters ${dmg.letters}`];
  if (dmg.bonus) parts.push(`length +${dmg.bonus}`);
  if (dmg.crit) parts.push("CRIT ×1.5");
  if (dmg.heal) parts.push(`echo heal +${dmg.heal}`);
  const verdict = problem
    ? `<span class="preview-problem">${problem.message}</span>`
    : `<span class="preview-ok">Ready — ${dmg.total} damage</span>`;
  return `<div class="preview">
    <span class="preview-word">${word}</span>
    <span class="preview-parts">${parts.join(" · ")} = <strong>${dmg.total}</strong></span>
    ${verdict}
  </div>`;
}

function logList(match) {
  return match.log.slice(0, 6).map((line) => `<li>${line}</li>`).join("");
}

function startOverlay(ui) {
  const buttons = LEVELS.map(
    (level, i) => `<button class="level-btn" data-level="${i}">${level.name}</button>`
  ).join("");
  return `<div class="overlay">
    <div class="panel">
      <h1>Spellchain Duel</h1>
      <p class="twist">A word duel where <strong>every cast must start with the last letter of the word before it</strong>. Break the chain and your spell never leaves your staff.</p>
      <div class="howto">
        <p><strong>Cast:</strong> build a word of 4+ letters from your 8 tiles. It must start with the glowing chain letter.</p>
        <p><strong>Damage:</strong> letter values plus a length bonus. Rare letters (J Q X Z) or 7+ letters crit for ×1.5. A double letter echoes, healing you 5.</p>
        <p><strong>The chain:</strong> your word's last letter becomes your foe's required start — and theirs becomes yours. End on a cruel letter to starve their replies.</p>
        <p><strong>Tools:</strong> 2 hints and 1 rack swap per duel. A word that is not in the spellbook fizzles and costs your turn.</p>
      </div>
      <div class="level-row">${buttons}</div>
      <p class="fineprint">Five duels, rising skill. Runs fully offline. Keyboard: type letters, Enter casts, Backspace undoes.</p>
    </div>
  </div>`;
}

function endOverlay(match) {
  const win = match.over === "win";
  const s = match.stats;
  const accuracy = s.casts + s.fizzles ? Math.round((s.casts / (s.casts + s.fizzles)) * 100) : 100;
  const next = win && match.levelIndex < LEVELS.length - 1
    ? `<button class="primary" data-action="next">Next duel</button>`
    : "";
  return `<div class="overlay">
    <div class="panel end-panel">
      <h1>${win ? "Victory!" : "Defeated"}</h1>
      <p class="twist">${win ? `${match.level.foeName} bows to your spellcraft.` : `${match.level.foeName} wins this chain. Rematch?`}</p>
      <div class="stats">
        <div><span>${s.totalDamage}</span><label>damage dealt</label></div>
        <div><span>${s.bestWord ?? "—"}</span><label>best word (${s.bestDamage})</label></div>
        <div><span>${s.crits}</span><label>crits</label></div>
        <div><span>${accuracy}%</span><label>cast accuracy</label></div>
      </div>
      <div class="level-row">${next}<button data-action="rematch">Rematch</button><button data-action="menu">All duels</button></div>
    </div>
  </div>`;
}

export function renderApp(root, match, ui) {
  const word = ui.picked.map((i) => match.player.rack[i]).join("");
  const problem = word ? castProblem(match, word) : null;
  const canCast = match.turn === "player" && !match.over && word.length >= 4 && (!problem || problem.kind === "fizzle");
  const floater = ui.floater
    ? `<div class="floater ${ui.floater.side} ${ui.floater.crit ? "crit" : ""}">${ui.floater.text}</div>`
    : "";
  root.innerHTML = `
    <header>
      <div class="brand"><h1>Spellchain Duel</h1><p>Every word starts where the last one ended.</p></div>
      <div class="level-badge">${match.level.name}</div>
    </header>
    <main>
      <div class="arena">
        ${fighterCard(match, "player", "You", ["#2f6fb2", "#1d4e79", "#ffd34d"], match.turn === "player" && !match.over)}
        <div class="versus">
          <div class="chain-banner"><span>CHAIN</span><strong>${match.chain}</strong><span>start here</span></div>
          <div class="turn-note">${match.over ? "Duel over" : match.turn === "player" ? "Your cast" : `${match.level.foeName} is casting…`}</div>
          ${floater}
        </div>
        ${fighterCard(match, "foe", match.level.foeName, ["#8e44ad", "#5e2b73", "#ff7ab6"], match.turn === "foe" && !match.over)}
      </div>
      ${preview(match, ui)}
      <div class="rack">${rackTiles(match, ui)}</div>
      <div class="controls">
        <button class="primary" data-action="cast" ${canCast ? "" : "disabled"}>Cast word</button>
        <button data-action="clear" ${ui.picked.length ? "" : "disabled"}>Clear</button>
        <button data-action="hint" ${match.hintsLeft > 0 && match.turn === "player" && !match.over ? "" : "disabled"}>Hint (${match.hintsLeft})</button>
        <button data-action="swap" ${match.swapsLeft > 0 && match.turn === "player" && !match.over ? "" : "disabled"}>Swap rack (${match.swapsLeft})</button>
        <button data-action="sound">${ui.muted ? "Sound off" : "Sound on"}</button>
        <button data-action="menu">Duels</button>
      </div>
      <section class="logbox"><h3>Battle log</h3><ul>${logList(match)}</ul></section>
    </main>
    ${ui.screen === "start" ? startOverlay(ui) : ""}
    ${match.over && ui.screen === "duel" ? endOverlay(match) : ""}
  `;
}
