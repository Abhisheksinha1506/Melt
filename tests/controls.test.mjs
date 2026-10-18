import test from 'node:test';
import assert from 'node:assert/strict';
import { keyPolicy, safeMotion, wheelDirection } from '../src/controls.js';
const event = (code, extra = {}) => ({ code, target: { tagName: 'CANVAS' }, ...extra });

test('gameplay keys are owned even when a HUD button has focus', () => {
  for (const code of ['Enter', 'Space', 'Tab', 'KeyF', 'KeyW']) {
    assert.equal(keyPolicy(event(code, { target: { tagName: 'BUTTON' } }), 'playing'), 'game');
  }
});
test('all function keys suppress browser actions while playing', () => {
  for (let i = 1; i <= 12; i++) assert.equal(keyPolicy(event('F' + i), 'playing'), 'suppress');
  assert.equal(keyPolicy(event('F5'), 'menu'), 'ignore');
});
test('browser modifier shortcuts never trigger gameplay actions', () => {
  for (const modifier of ['ctrlKey', 'metaKey', 'altKey']) {
    for (const code of ['KeyF', 'KeyT', 'KeyW', 'KeyP']) {
      assert.equal(keyPolicy(event(code, { [modifier]: true }), 'playing'), 'shortcut');
    }
  }
});
test('right alt jump stays available without capturing left alt shortcuts', () => {
  assert.equal(keyPolicy(event('AltRight', { altKey: true }), 'playing'), 'game');
  assert.equal(keyPolicy(event('AltLeft', { altKey: true }), 'playing'), 'shortcut');
});
test('settings fields and editable text retain native input behavior', () => {
  for (const tagName of ['INPUT', 'SELECT', 'TEXTAREA'])
    assert.equal(keyPolicy(event('KeyP', { target: { tagName } }), 'paused'), 'ignore');
  assert.equal(
    keyPolicy(event('Space', { target: { isContentEditable: true } }), 'playing'),
    'ignore',
  );
});
test('menus do not capture gameplay keys and paused state only owns resume keys', () => {
  assert.equal(keyPolicy(event('Space'), 'paused'), 'ignore');
  assert.equal(keyPolicy(event('KeyW'), 'menu'), 'ignore');
  assert.equal(keyPolicy(event('KeyP'), 'paused'), 'game');
});
test('normal mouse motion is preserved, large deltas bounded and warps discarded', () => {
  assert.deepEqual(safeMotion(12, -7), { x: 12, y: -7 });
  assert.deepEqual(safeMotion(150, -200), { x: 80, y: -80 });
  assert.equal(safeMotion(2000, 0), null);
  assert.equal(safeMotion(NaN, 3), null);
});
test('trackpad, horizontal, zero and modified wheel gestures do not change weapons', () => {
  for (const e of [
    { deltaX: 100, deltaY: 0, deltaMode: 0 },
    { deltaX: 50, deltaY: 10, deltaMode: 0 },
    { deltaY: 6, deltaMode: 0 },
    { deltaY: 100, ctrlKey: true },
    { deltaY: 100, metaKey: true },
  ])
    assert.equal(wheelDirection(e, 1000, 0), 0);
});
test('deliberate wheel detents switch once with an inertia cooldown', () => {
  assert.equal(wheelDirection({ deltaY: 100, deltaMode: 0 }, 1000, 0), 1);
  assert.equal(wheelDirection({ deltaY: -3, deltaMode: 1 }, 1000, 0), -1);
  assert.equal(wheelDirection({ deltaY: 100, deltaMode: 0 }, 1100, 1000), 0);
});
