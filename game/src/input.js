// Keyboard and mouse, read once a frame. Movement keys are held state;
// the rest are edge-triggered actions the loop consumes with takeActions().

export const ACTION_CONFIRM = 1;
export const ACTION_SHOOT = 2;
export const ACTION_PASS = 4;
export const ACTION_PAUSE = 8;
export const ACTION_MUTE = 16;
export const ACTION_SWITCH = 32;

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  // Space both confirms on the title/full-time screens and shoots in play;
  // main.js only acts on the one that fits the current screen.
  ' ': ACTION_CONFIRM | ACTION_SHOOT,
  Spacebar: ACTION_CONFIRM | ACTION_SHOOT,
  k: ACTION_SHOOT,
  K: ACTION_SHOOT,
  x: ACTION_PASS,
  X: ACTION_PASS,
  p: ACTION_PAUSE,
  P: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  m: ACTION_MUTE,
  M: ACTION_MUTE,
  Tab: ACTION_SWITCH,
};

const KEY_MOVES = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
  W: [0, -1],
  S: [0, 1],
  A: [-1, 0],
  D: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let click = null;
  let mouse = { x: 0, y: 0 };

  function onKeyDown(event) {
    if (event.key === 'Tab') event.preventDefault();
    if (event.key === ' ' || event.key.startsWith('Arrow')) event.preventDefault();
    const action = KEY_ACTIONS[event.key];
    if (action) queued |= action;
    if (KEY_MOVES[event.key]) held.add(event.key);
    if (event.key === 'Shift') held.add('Shift');
  }

  function onKeyUp(event) {
    held.delete(event.key);
    if (event.key === 'Shift') held.delete('Shift');
  }

  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
    queued |= ACTION_CONFIRM;
  }

  function onPointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);

  return {
    /** Normalised movement vector from the held keys. */
    direction() {
      let x = 0;
      let y = 0;
      for (const key of held) {
        const move = KEY_MOVES[key];
        if (move) {
          x += move[0];
          y += move[1];
        }
      }
      const len = Math.hypot(x, y);
      return len > 0 ? { mx: x / len, my: y / len } : { mx: 0, my: 0 };
    },
    get sprint() {
      return held.has('Shift');
    },
    /** Actions queued since the last call; each is delivered once. */
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    /** A mouse click since the last call, in logical 1280x720 coordinates. */
    takeClick() {
      const point = click;
      click = null;
      return point;
    },
    get mouse() {
      return mouse;
    },
  };
}
