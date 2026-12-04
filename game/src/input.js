// Player input: tile clicks and keyboard both build the current word from
// rack tiles. Picking is by tile index, so duplicate letters stay distinct.

export function attachInput(root, handlers) {
  root.addEventListener("click", (event) => {
    const tile = event.target.closest("[data-tile]");
    if (tile) {
      handlers.onTile(Number(tile.dataset.tile));
      return;
    }
    const level = event.target.closest("[data-level]");
    if (level) {
      handlers.onLevel(Number(level.dataset.level));
      return;
    }
    const action = event.target.closest("[data-action]");
    if (action) handlers.onAction(action.dataset.action);
  });

  window.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "Enter") {
      handlers.onAction("cast");
    } else if (event.key === "Backspace") {
      event.preventDefault();
      handlers.onAction("backspace");
    } else if (event.key === "Escape") {
      handlers.onAction("clear");
    } else if (/^[a-zA-Z]$/.test(event.key)) {
      handlers.onLetter(event.key.toUpperCase());
    }
  });
}

// Add the first unused tile holding `letter` to the picked list.
export function pickLetter(rack, picked, letter) {
  for (let i = 0; i < rack.length; i++) {
    if (rack[i] === letter && !picked.includes(i)) return [...picked, i];
  }
  return picked;
}

// Select exactly the tiles that spell `word` (used by hints and shot scenes).
export function pickWord(rack, word) {
  const picked = [];
  for (const ch of word) {
    const at = rack.findIndex((tile, i) => tile === ch && !picked.includes(i));
    if (at < 0) return picked;
    picked.push(at);
  }
  return picked;
}
