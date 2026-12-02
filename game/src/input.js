// Emberline GP — keyboard and mouse input.
// One job: turn key presses and button clicks into a controls object and
// edge-triggered actions (pause, restart, mute). No game logic here.

export function createInput(onAction) {
  const keys = new Set();
  const KEYMAP = {
    ArrowUp: 'up',
    KeyW: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    Space: 'handbrake',
  };

  function onKeyDown(e) {
    if (KEYMAP[e.code]) {
      e.preventDefault();
      keys.add(KEYMAP[e.code]);
    }
    if (e.code === 'KeyP' && !e.repeat) onAction('pause');
    if (e.code === 'KeyR' && !e.repeat) onAction('restart');
    if (e.code === 'KeyM' && !e.repeat) onAction('mute');
    if (e.code === 'Enter' && !e.repeat) onAction('confirm');
  }
  function onKeyUp(e) {
    if (KEYMAP[e.code]) keys.delete(KEYMAP[e.code]);
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  // Losing focus must not leave a key stuck down.
  window.addEventListener('blur', () => keys.clear());

  return {
    controls() {
      return {
        throttle: keys.has('up') ? 1 : 0,
        brake: keys.has('down') ? 1 : 0,
        steer: (keys.has('left') ? -1 : 0) + (keys.has('right') ? 1 : 0),
        handbrake: keys.has('handbrake'),
      };
    },
    // For scripted playtests / screenshots: hold a key without a keyboard.
    press(code) {
      keys.add(code);
    },
    release(code) {
      keys.delete(code);
    },
    clear() {
      keys.clear();
    },
  };
}
