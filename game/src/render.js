// Letterloom rendering: drawing the tile board with its selection trail,
// the score / timer / chain panel, feedback messages, woven-word chips,
// score floaters, and the cover and round-end overlays. The renderer only
// reads game state; input.js changes it.

import { tileCol, tileRow } from './board.js';
import { ROUND_SECONDS, levelSpec, scoreBreakdown, selectionWord } from './game.js';
import { LETTER_VALUES, isWord } from './words.js';

const $ = (id) => document.getElementById(id);

export function buildBoard(onTileDown) {
  const boardEl = $('board');
  const trail = $('trail');
  boardEl.querySelectorAll('.tile').forEach((el) => el.remove());
  const tiles = [];
  for (let i = 0; i < 16; i++) {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'tile';
    tile.dataset.index = String(i);
    tile.innerHTML =
      '<span class="thread-mark" aria-hidden="true">✦</span>' +
      '<span class="knot" aria-hidden="true">✕</span>' +
      '<span class="letter"></span><span class="value"></span>';
    tile.addEventListener('pointerdown', (event) => onTileDown(i, event));
    boardEl.appendChild(tile);
    tiles.push(tile);
  }
  boardEl.appendChild(trail);
  return tiles;
}

function tileCenter(index, tiles, boardEl) {
  // Real tile centres from layout, in board-percent coordinates, so the
  // trail line passes through the middle of every selected letter.
  const tile = tiles[index];
  const boardRect = boardEl.getBoundingClientRect();
  const rect = tile.getBoundingClientRect();
  return {
    x: ((rect.left + rect.width / 2 - boardRect.left) / boardRect.width) * 100,
    y: ((rect.top + rect.height / 2 - boardRect.top) / boardRect.height) * 100,
  };
}

function drawTrail(game, tiles) {
  const trail = $('trail');
  const boardEl = $('board');
  trail.setAttribute('viewBox', '0 0 100 100');
  trail.setAttribute('preserveAspectRatio', 'none');
  if (game.selection.length < 2) {
    trail.innerHTML = '';
    return;
  }
  const points = game.selection.map((i) => {
    const c = tileCenter(i, tiles, boardEl);
    return `${c.x},${c.y}`;
  });
  trail.innerHTML =
    `<polyline points="${points.join(' ')}" fill="none" stroke="#e8fbff" stroke-width="1.6" ` +
    'stroke-linecap="round" stroke-linejoin="round" opacity="0.85"/>' +
    game.selection
      .map((i) => {
        const c = tileCenter(i, tiles, boardEl);
        return `<circle cx="${c.x}" cy="${c.y}" r="1.1" fill="#ffffff" opacity="0.9"/>`;
      })
      .join('');
}

export function render(game, tiles) {
  const spec = levelSpec(game.level);
  $('level-pill').textContent = `Level ${game.level} · ${spec.name}`;
  $('score').textContent = String(game.score);
  $('target').textContent = `Target ${spec.target}`;
  $('score-fill').style.width = `${Math.min(100, (game.score / spec.target) * 100)}%`;

  const timeEl = $('time');
  timeEl.textContent = `${Math.ceil(game.timeLeft)}s`;
  timeEl.classList.toggle('low', game.timeLeft <= 15 && game.screen === 'playing');
  const timeFill = $('time-fill');
  timeFill.style.width = `${Math.max(0, Math.min(100, (game.timeLeft / ROUND_SECONDS) * 100))}%`;
  timeFill.classList.toggle('low', game.timeLeft <= 15);

  const chainEl = $('chain');
  const nextChain = game.lastWord
    ? Math.min(game.chain + 1, 5)
    : 1;
  chainEl.textContent = `x${game.chain || 1}`;
  chainEl.classList.toggle('hot', game.chain >= 2);
  $('chain-note').textContent = game.lastWord
    ? `Start with “${game.lastWord[game.lastWord.length - 1]}” to weave at x${nextChain}.`
    : 'Start a word with the last letter of the one before.';

  const word = selectionWord(game);
  const currentEl = $('current-word');
  if (word) {
    currentEl.textContent = word;
    currentEl.classList.remove('empty');
    const gain = scoreBreakdown(game, word, game.selection);
    const valid = word.length >= 3 && isWord(word);
    $('word-preview').textContent = valid
      ? `= ${gain.total} pts${gain.usesThread ? ' · thread x2' : ''}${gain.chain > 1 ? ` · chain x${gain.chain}` : ''}`
      : word.length >= 3
        ? 'not a word yet'
        : `${3 - word.length} more letter${word.length === 2 ? '' : 's'}`;
    $('chain-next').textContent =
      game.lastWord && word[0] === game.lastWord[game.lastWord.length - 1]
        ? `chain alive: x${gain.chain}`
        : game.lastWord
          ? `chain needs “${game.lastWord[game.lastWord.length - 1]}”`
          : '';
  } else {
    currentEl.textContent = 'Drag across letters to weave a word…';
    currentEl.classList.add('empty');
    $('word-preview').textContent = '';
    $('chain-next').textContent = game.lastWord
      ? `next word starts with “${game.lastWord[game.lastWord.length - 1]}” for the chain`
      : '';
  }

  const messageEl = $('message');
  messageEl.textContent = game.paused ? 'Paused — press Resume to keep weaving.' : game.message;
  messageEl.className = `message ${game.messageKind}`;

  $('shuffle-btn').textContent = `Shuffle (${game.shufflesLeft})`;
  $('shuffle-btn').disabled = game.shufflesLeft <= 0 || game.screen !== 'playing';
  $('hint-btn').disabled = game.screen !== 'playing';
  $('weave-btn').disabled = game.screen !== 'playing' || game.selection.length === 0;
  $('pause-btn').textContent = game.paused ? 'Resume' : 'Pause';

  const wordsEl = $('words');
  if (game.wordsWoven.length === 0) {
    wordsEl.innerHTML = '<span class="none">No words yet — your tapestry is blank.</span>';
  } else {
    wordsEl.innerHTML = game.wordsWoven
      .slice(0, 14)
      .map(
        (w) =>
          `<span class="chip${w.thread ? ' thread-chip' : ''}">${w.word} <small>+${w.score}</small></span>`,
      )
      .join('');
  }

  tiles.forEach((tile, i) => {
    const letter = game.board[i] ?? '';
    tile.querySelector('.letter').textContent = letter;
    tile.querySelector('.value').textContent = letter ? String(LETTER_VALUES[letter] ?? 1) : '';
    tile.querySelector('.thread-mark').style.display = i === game.threadTile ? '' : 'none';
    tile.querySelector('.knot').style.display = game.tangled.has(i) ? '' : 'none';
    tile.classList.toggle('selected', game.selection.includes(i));
    tile.classList.toggle('thread', i === game.threadTile);
    tile.classList.toggle('tangled', game.tangled.has(i));
    tile.classList.toggle('hinted', game.hintPath.includes(i));
    tile.setAttribute(
      'aria-label',
      `Tile ${letter}${i === game.threadTile ? ', golden thread, doubles the word' : ''}${game.tangled.has(i) ? ', tangled, cannot be used yet' : ''}`,
    );
  });
  drawTrail(game, tiles);

  $('cover').classList.toggle('hidden', game.screen !== 'cover');
  $('round-end').classList.toggle('hidden', game.screen !== 'roundEnd');
  if (game.screen === 'roundEnd') {
    $('end-title').textContent = game.roundWon
      ? `Level ${game.level} woven!`
      : `Level ${game.level} — so close`;
    $('end-text').textContent = game.roundWon
      ? `You reached the ${spec.target}-point target. The loom is ready for a harder pattern.`
      : `The clock ran out at ${game.score} of ${spec.target} points. Weave longer words and keep the chain alive to get there.`;
    $('end-score').textContent = `${game.score} pts`;
    $('end-words').textContent = String(game.wordsWoven.length);
    $('end-best').textContent = game.bestWord
      ? `${game.bestWord} (+${game.bestWordScore})`
      : '—';
    $('end-chain').textContent = `x${Math.max(1, game.bestChain)}`;
    $('end-total').textContent = String(game.totalScore);
    $('end-word-list').textContent = game.wordsWoven.length
      ? `Your tapestry: ${game.wordsWoven.map((w) => w.word).reverse().join(' → ')}`
      : 'No words woven this round.';
    $('next-btn').textContent = game.roundWon ? `Play Level ${game.level + 1}` : 'Try again';
  }
}

// A floating "+84" over the board where the word was woven.
export function showFloater(game, text) {
  const boardEl = $('board');
  const floater = document.createElement('div');
  floater.className = 'floater';
  floater.textContent = text;
  floater.style.left = '30%';
  floater.style.top = '6%';
  boardEl.appendChild(floater);
  setTimeout(() => floater.remove(), 1500);
}

export function popTiles(tiles, indexes) {
  for (const i of indexes) {
    tiles[i].classList.remove('pop');
    void tiles[i].offsetWidth;
    tiles[i].classList.add('pop');
  }
}

export function shakeTiles(tiles, indexes) {
  for (const i of indexes) {
    tiles[i].classList.remove('shake');
    void tiles[i].offsetWidth;
    tiles[i].classList.add('shake');
  }
}
