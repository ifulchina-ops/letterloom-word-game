// Letterloom input: dragging across tiles with mouse or touch, clicking
// tile by tile, and typing on the keyboard. A selection is a path of
// touching tiles; dragging back onto the previous tile undoes one step,
// and releasing the pointer weaves the word.

import { tilesTouch } from './board.js';
import { setMessage, weaveSelection } from './game.js';
import { PREFIXES, isWord } from './words.js';
import { playError, playSelect, playThread, playWeave } from './audio.js';
import { popTiles, shakeTiles, showFloater } from './render.js';

export function createInput(game, tiles, rerender) {
  let dragging = false;
  let dragMoved = false;

  function canSelect(index) {
    if (game.screen !== 'playing' || game.paused) return false;
    if (game.tangled.has(index)) {
      setMessage(game, 'That tile is tangled. Weave a word beside it to free it.', 'bad');
      playError();
      rerender();
      return false;
    }
    return true;
  }

  function extendTo(index) {
    const selection = game.selection;
    if (selection.length === 0) {
      selection.push(index);
      playSelect(1);
      return true;
    }
    const last = selection[selection.length - 1];
    if (index === last) return false;
    if (selection.length >= 2 && index === selection[selection.length - 2]) {
      selection.pop();
      playSelect(selection.length);
      return true;
    }
    if (selection.includes(index)) return false;
    if (!tilesTouch(last, index)) return false;
    selection.push(index);
    playSelect(selection.length);
    if (index === game.threadTile) playThread();
    return true;
  }

  function finishSelection() {
    if (game.selection.length === 0) return;
    const path = [...game.selection];
    const result = weaveSelection(game);
    if (result.ok) {
      playWeave(result.gain.chain);
      if (result.gain.usesThread) playThread();
      popTiles(tiles, path);
      showFloater(game, `${result.word} +${result.gain.total}`);
    } else {
      playError();
      shakeTiles(tiles, path);
    }
    rerender();
  }

  function tileDown(index, event) {
    event.preventDefault();
    if (!canSelect(index)) return;
    dragging = true;
    dragMoved = false;
    game.hintPath = [];
    if (game.selection.length > 0 && !tilesTouch(game.selection[game.selection.length - 1], index) && game.selection[game.selection.length - 1] !== index) {
      game.selection = [];
    }
    if (extendTo(index)) rerender();
  }

  function tileEnter(index) {
    if (!dragging) return;
    dragMoved = true;
    if (!canSelect(index)) return;
    if (extendTo(index)) rerender();
  }

  function pointerUp() {
    if (!dragging) return;
    dragging = false;
    // A plain click (no drag) keeps the selection so players can build a
    // word tile by tile; a drag release weaves it.
    if (dragMoved && game.selection.length >= 3) finishSelection();
    else if (dragMoved && game.selection.length > 0) {
      setMessage(game, 'Keep going — a word needs at least 3 letters.', 'bad');
      game.selection = [];
      rerender();
    }
  }

  tiles.forEach((tile, i) => {
    tile.addEventListener('pointerenter', () => tileEnter(i));
  });
  window.addEventListener('pointerup', pointerUp);

  // Keyboard play: type letters to extend the path (choosing a tile that
  // keeps a dictionary word possible when several match), Enter weaves,
  // Backspace steps back, Esc clears.
  function typeLetter(letter) {
    if (game.screen !== 'playing' || game.paused) return;
    const selection = game.selection;
    const candidates = [];
    for (let i = 0; i < game.board.length; i++) {
      if (game.board[i] !== letter) continue;
      if (game.tangled.has(i) || selection.includes(i)) continue;
      if (selection.length === 0 || tilesTouch(selection[selection.length - 1], i)) {
        candidates.push(i);
      }
    }
    if (candidates.length === 0) {
      setMessage(game, `No “${letter}” tile touches your path. Backspace steps back.`, 'bad');
      playError();
      rerender();
      return;
    }
    // When several tiles match, prefer the one whose neighbours can keep
    // a dictionary word alive (some next letter continues a real word),
    // then the golden thread tile, so typing a real word never dead-ends
    // on the wrong twin letter.
    const soFar = selection.map((i) => game.board[i]).join('') + letter;
    const continuations = (index) => {
      let count = 0;
      for (let n = 0; n < game.board.length; n++) {
        if (n === index || selection.includes(n) || game.tangled.has(n)) continue;
        if (!tilesTouch(index, n)) continue;
        const next = soFar + game.board[n];
        if (isWord(next) || PREFIXES.has(next)) count++;
      }
      return count;
    };
    const ranked = [...candidates].sort((a, b) => {
      const byNext = continuations(b) - continuations(a);
      if (byNext !== 0) return byNext;
      const thread = (i) => (i === game.threadTile ? 1 : 0);
      return thread(b) - thread(a);
    });
    extendTo(ranked[0]);
    rerender();
  }

  window.addEventListener('keydown', (event) => {
    if (game.screen !== 'playing') return;
    if (event.key === 'Enter') {
      event.preventDefault();
      finishSelection();
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      game.selection.pop();
      rerender();
    } else if (event.key === 'Escape') {
      game.selection = [];
      rerender();
    } else if (/^[a-zA-Z]$/.test(event.key)) {
      typeLetter(event.key.toUpperCase());
    }
  });

  return { finishSelection, tileDown };
}
