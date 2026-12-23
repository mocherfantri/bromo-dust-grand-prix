// Keyboard + mouse input. Keys are tracked as a held set plus a pressed
// queue (consumed once per frame by the game), and mouse clicks are mapped
// into the game's 1280x720 logical space for menu buttons and item use.

import { VIEW_W, VIEW_H } from './config.js';

export function makeInput(canvas) {
  const input = {
    held: new Set(),
    pressed: new Set(),
    clicks: [],
    mouse: { x: 0, y: 0, down: false },
    anyGesture: false,
  };

  const GAME_KEYS = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyR', 'KeyP', 'KeyM', 'KeyT', 'KeyH',
    'ShiftLeft', 'ShiftRight', 'Enter', 'Escape',
  ]);

  window.addEventListener('keydown', (e) => {
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.held.add(e.code);
    input.anyGesture = true;
  });
  window.addEventListener('keyup', (e) => input.held.delete(e.code));
  window.addEventListener('blur', () => input.held.clear());

  function toLogical(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width * VIEW_W,
      y: (e.clientY - rect.top) / rect.height * VIEW_H,
    };
  }
  canvas.addEventListener('pointermove', (e) => { input.mouse = { ...input.mouse, ...toLogical(e) }; });
  canvas.addEventListener('pointerdown', (e) => {
    const pos = toLogical(e);
    input.mouse = { ...pos, down: true };
    input.clicks.push(pos);
    input.anyGesture = true;
  });
  window.addEventListener('pointerup', () => { input.mouse.down = false; });

  input.isHeld = (...codes) => codes.some((c) => input.held.has(c));
  input.wasPressed = (...codes) => codes.some((c) => input.pressed.has(c));
  input.endFrame = () => { input.pressed.clear(); input.clicks.length = 0; };
  return input;
}
