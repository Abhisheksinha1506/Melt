// Input policy is independent of DOM dispatch so shortcut isolation and device
// filtering can be tested without depending on a browser's reserved shortcuts.
export const GAME_KEYS = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyZ',
  'KeyX',
  'KeyQ',
  'KeyE',
  'KeyM',
  'KeyP',
  'KeyF',
  'KeyT',
  'KeyG',
  'KeyV',
  'KeyJ',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  'Enter',
  'Tab',
  'Escape',
  'AltRight',
  'ShiftLeft',
  'ShiftRight',
  'Digit1',
  'Digit2',
  'Digit3',
  'Digit4',
  'Digit5',
  'Digit6',
]);

export function keyPolicy(event, state) {
  const tag = event.target?.tagName;
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(tag) || event.target?.isContentEditable)
    return 'ignore';
  // A browser shortcut must never also consume a pod or move the player.
  if (event.metaKey || event.ctrlKey || (event.altKey && event.code !== 'AltRight'))
    return 'shortcut';
  if (state === 'playing' && /^F(?:[1-9]|1[0-2])$/.test(event.code)) return 'suppress';
  if (!GAME_KEYS.has(event.code)) return 'ignore';
  if (state === 'playing') return 'game';
  if (state === 'paused' && ['Escape', 'KeyP'].includes(event.code)) return 'game';
  return 'ignore';
}

export function safeMotion(x, y) {
  // Pointer lock can report a warp on acquisition or focus changes. Drop that
  // sample rather than rotating hundreds of degrees in one frame.
  if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 400 || Math.abs(y) > 400)
    return null;
  return { x: Math.max(-80, Math.min(80, x)), y: Math.max(-80, Math.min(80, y)) };
}

export function wheelDirection(event, now, lastWheel) {
  if (
    event.ctrlKey ||
    event.metaKey ||
    !Number.isFinite(event.deltaY) ||
    !event.deltaY ||
    Math.abs(event.deltaX || 0) > Math.abs(event.deltaY)
  )
    return 0;
  // Small pixel deltas and horizontal gestures are trackpad navigation, not a
  // weapon detent. Rate limiting also prevents an inertia burst changing six guns.
  if ((event.deltaMode === 0 && Math.abs(event.deltaY) < 40) || now - lastWheel < 180) return 0;
  return event.deltaY > 0 ? 1 : -1;
}
