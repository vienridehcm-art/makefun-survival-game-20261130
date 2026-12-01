// Keyboard and pointer input. Held keys move the survivor; one-shot presses (swing the
// axe, gather, eat, pick a build, start, pause, mute) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost and never counted twice.
// The mouse aims the axe: the survivor faces the pointer.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SWING = 4;
export const ACTION_INTERACT = 8;
export const ACTION_EAT_BERRY = 16;
export const ACTION_EAT_MEAT = 32;
export const ACTION_BUILD_MENU = 64;
export const ACTION_BUILD_1 = 128;
export const ACTION_BUILD_2 = 256;
export const ACTION_BUILD_3 = 512;
export const ACTION_MUTE = 1024;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SWING = new Set(['Space']);
const INTERACT = new Set(['KeyE']);
const EAT_BERRY = new Set(['KeyQ']);
const EAT_MEAT = new Set(['KeyR']);
const BUILD_MENU = new Set(['KeyB']);
const BUILD_1 = new Set(['Digit1']);
const BUILD_2 = new Set(['Digit2']);
const BUILD_3 = new Set(['Digit3']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let actions = 0;
  let pointerX = 0;
  let pointerY = 0;
  let pointerSeen = false;

  function press(code, event) {
    if (event.repeat) return false;
    // Space is both Confirm (start / restart) and Swing: set both flags, the loop
    // uses whichever the current screen needs.
    let handled = false;
    if (CONFIRM.has(code)) { actions |= ACTION_CONFIRM; handled = true; }
    if (SWING.has(code)) { actions |= ACTION_SWING; handled = true; }
    if (PAUSE.has(code)) { actions |= ACTION_PAUSE; handled = true; }
    else if (INTERACT.has(code)) { actions |= ACTION_INTERACT; handled = true; }
    else if (EAT_BERRY.has(code)) { actions |= ACTION_EAT_BERRY; handled = true; }
    else if (EAT_MEAT.has(code)) { actions |= ACTION_EAT_MEAT; handled = true; }
    else if (BUILD_MENU.has(code)) { actions |= ACTION_BUILD_MENU; handled = true; }
    else if (BUILD_1.has(code)) { actions |= ACTION_BUILD_1; handled = true; }
    else if (BUILD_2.has(code)) { actions |= ACTION_BUILD_2; handled = true; }
    else if (BUILD_3.has(code)) { actions |= ACTION_BUILD_3; handled = true; }
    else if (MUTE.has(code)) { actions |= ACTION_MUTE; handled = true; }
    return handled;
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (press(event.code, event)) { /* queued */ }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    pointerX = event.clientX;
    pointerY = event.clientY;
    pointerSeen = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    pointerX = event.clientX;
    pointerY = event.clientY;
    pointerSeen = true;
    // A click starts the game on the title / game-over screens, and swings the axe
    // (or places an armed build) during play.
    actions |= ACTION_CONFIRM;
    actions |= ACTION_SWING;
  });

  return {
    /** -1..1 on each axis, from the held movement keys. */
    move() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The pointer's client position, or null before the pointer has ever moved. */
    pointer() {
      return pointerSeen ? { x: pointerX, y: pointerY } : null;
    },
  };
}
