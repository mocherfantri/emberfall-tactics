// Pointer and keyboard input, translated into tile coordinates and named
// actions. main.js decides what a click means in the current mode.

import { COLS, ROWS, TILE } from './config.js';

export function tileFromEvent(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const x = Math.floor(((event.clientX - rect.left) * scaleX) / TILE);
  const y = Math.floor(((event.clientY - rect.top) * scaleY) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

const KEY_ACTIONS = {
  Tab: 'next-unit',
  Enter: 'confirm',
  ' ': 'confirm',
  Escape: 'cancel',
  e: 'end-turn',
  E: 'end-turn',
  a: 'attack',
  A: 'attack',
  q: 'ability',
  Q: 'ability',
  h: 'heal',
  H: 'heal',
  w: 'wait-key', // W is also cursor-up; main.js disambiguates by mode
  ArrowUp: 'cursor-up',
  ArrowDown: 'cursor-down',
  ArrowLeft: 'cursor-left',
  ArrowRight: 'cursor-right',
};

export function initInput(canvas, callbacks) {
  canvas.addEventListener('pointermove', (event) => {
    callbacks.onHover(tileFromEvent(canvas, event));
  });
  canvas.addEventListener('pointerleave', () => callbacks.onHover(null));
  canvas.addEventListener('pointerdown', (event) => {
    const tile = tileFromEvent(canvas, event);
    if (tile) callbacks.onTile(tile.x, tile.y, event.button);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('keydown', (event) => {
    const wasd = { w: 'cursor-up', s: 'cursor-down', a: null, d: 'cursor-right' };
    if (event.key === 'Tab' || event.key === ' ') event.preventDefault();
    if (event.key in wasd && wasd[event.key]) {
      callbacks.onKey(wasd[event.key]);
      return;
    }
    if (event.key === 'a' || event.key === 'A') {
      // A arms attack when a unit is mid-turn, else moves the cursor.
      callbacks.onKey(callbacks.attackArmed() ? 'attack' : 'cursor-left');
      return;
    }
    const action = KEY_ACTIONS[event.key];
    if (action) callbacks.onKey(action);
  });
}
