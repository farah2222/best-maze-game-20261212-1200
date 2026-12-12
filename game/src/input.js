// Lantern Depths — input: WASD/arrows with held-key tracking for smooth
// continuous movement, mouse clicks (pathfind or press a button), touch
// swipes and the on-screen direction pad. This module only translates raw
// events into named intents; main.js decides what they mean per screen.

const KEY_DIRECTIONS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowRight: 'right', KeyD: 'right',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
};

export function bindInput(canvas, view, handlers) {
  const heldDirections = [];
  let touchStart = null;

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const source = event.touches && event.touches[0] ? event.touches[0] : event;
    return {
      x: ((source.clientX - rect.left) / rect.width) * view.width,
      y: ((source.clientY - rect.top) / rect.height) * view.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    const dir = KEY_DIRECTIONS[event.code];
    if (dir) {
      event.preventDefault();
      if (!heldDirections.includes(dir)) heldDirections.push(dir);
      handlers.onDirection(dir, event.repeat);
      return;
    }
    if (['Space', 'Tab'].includes(event.code)) event.preventDefault();
    handlers.onKey(event.code);
  });

  window.addEventListener('keyup', (event) => {
    const dir = KEY_DIRECTIONS[event.code];
    if (!dir) return;
    const at = heldDirections.indexOf(dir);
    if (at >= 0) heldDirections.splice(at, 1);
  });

  window.addEventListener('blur', () => { heldDirections.length = 0; });

  canvas.addEventListener('mousedown', (event) => {
    const point = canvasPoint(event);
    handlers.onTap(point.x, point.y);
  });

  canvas.addEventListener('touchstart', (event) => {
    event.preventDefault();
    const point = canvasPoint(event);
    touchStart = { ...point, at: performance.now() };
  }, { passive: false });

  canvas.addEventListener('touchend', (event) => {
    event.preventDefault();
    if (!touchStart) return;
    const rect = canvas.getBoundingClientRect();
    const touch = event.changedTouches[0];
    const end = {
      x: ((touch.clientX - rect.left) / rect.width) * view.width,
      y: ((touch.clientY - rect.top) / rect.height) * view.height,
    };
    const dx = end.x - touchStart.x;
    const dy = end.y - touchStart.y;
    if (Math.hypot(dx, dy) > 26) {
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      handlers.onDirection(dir, false);
      handlers.onSwipeDirection(dir);
    } else {
      handlers.onTap(end.x, end.y);
    }
    touchStart = null;
  }, { passive: false });

  return {
    /** Most recently pressed still-held direction, for continuous walking. */
    heldDirection() {
      return heldDirections.length > 0 ? heldDirections[heldDirections.length - 1] : null;
    },
    clearHeld() { heldDirections.length = 0; },
  };
}
