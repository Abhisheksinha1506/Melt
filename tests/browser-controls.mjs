import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({
  headless: true,
  ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}),
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const checks = [],
  errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const check = (name, value) => {
  assert.ok(value, name);
  checks.push(name);
  console.log('PASS ' + name);
};
try {
  await page.goto('http://127.0.0.1:4173/?test=1');
  await page.getByRole('button', { name: 'Begin new expedition' }).click();
  await page.getByRole('button', { name: 'Enter the fracture' }).click();
  await page.evaluate(() => {
    const g = window.__MELT__.game;
    if (g.state === 'paused') g.resume();
  });
  await page.waitForTimeout(150);
  check(
    'Starting gameplay focuses the canvas',
    await page.evaluate(() => document.activeElement.id === 'world'),
  );
  // Deliberately recreate the bug: native button focus must not turn Enter into
  // a pod activation as well as a weapon-cycle action.
  await page.locator('[data-ability="shield"]').focus();
  const before = await page.evaluate(() => ({
    shield: window.__MELT__.game.abilities.shield,
    weapon: window.__MELT__.game.player.weapon,
  }));
  await page.keyboard.press('Enter');
  check(
    'Enter switches weapon without clicking the focused pod button',
    await page.evaluate(
      (b) =>
        window.__MELT__.game.abilities.shield === b.shield &&
        window.__MELT__.game.player.weapon !== b.weapon,
      before,
    ),
  );
  await page.locator('[data-weapon="0"]').focus();
  const ammo = await page.evaluate(() => window.__MELT__.game.player.ammo[1]);
  await page.keyboard.press('Space');
  check(
    'Space fires without clicking a focused weapon button',
    await page.evaluate(
      (n) => window.__MELT__.game.player.weapon === 1 && window.__MELT__.game.player.ammo[1] < n,
      ammo,
    ),
  );
  const defaults = await page.evaluate(() => {
    const g = window.__MELT__.game,
      counts = { ...g.abilities },
      results = [];
    for (const [code, extra] of [
      ['KeyF', { ctrlKey: true }],
      ['KeyT', { metaKey: true }],
      ['KeyG', { altKey: true }],
      ['F1', {}],
      ['F5', {}],
      ['F12', {}],
    ]) {
      const e = new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true, ...extra });
      document.getElementById('world').dispatchEvent(e);
      results.push({ code, prevented: e.defaultPrevented });
    }
    return { counts, after: { ...g.abilities }, results, state: g.state };
  });
  check(
    'Modified shortcuts do not consume pods or change play state',
    JSON.stringify(defaults.counts) === JSON.stringify(defaults.after) &&
      defaults.state === 'playing',
  );
  check(
    'Function key default actions are suppressed',
    defaults.results.filter((r) => /^F\d/.test(r.code)).every((r) => r.prevented),
  );
  for (const key of ['F1', 'F3', 'F5', 'F12']) await page.keyboard.press(key);
  check(
    'Physical-style function-key presses keep the campaign active without reloading',
    (await page.evaluate(() => window.__MELT__?.game.state === 'playing')) &&
      page.context().pages().length === 1,
  );
  const wheel = await page.evaluate(() => {
    const g = window.__MELT__.game,
      c = document.getElementById('world'),
      before = g.player.weapon;
    for (const detail of [
      { deltaX: 90, deltaY: 0 },
      { deltaX: 0, deltaY: 5 },
      { deltaY: 100, ctrlKey: true },
    ])
      c.dispatchEvent(
        new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaMode: 0, ...detail }),
      );
    return { before, after: g.player.weapon };
  });
  check('Trackpad gestures do not cycle weapons', wheel.before === wheel.after);
  await page.keyboard.down('KeyP');
  await page.evaluate(() =>
    document
      .getElementById('world')
      .dispatchEvent(
        new KeyboardEvent('keydown', {
          code: 'KeyP',
          repeat: true,
          bubbles: true,
          cancelable: true,
        }),
      ),
  );
  check(
    'Holding pause cannot toggle repeatedly',
    await page.evaluate(() => window.__MELT__.game.state === 'paused'),
  );
  await page.keyboard.up('KeyP');
  await page.keyboard.press('KeyP');
  await page.evaluate(() => {
    if (window.__MELT__.game.state === 'paused') window.__MELT__.game.resume();
  });
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(100);
  await page.keyboard.press('KeyP');
  await page.keyboard.up('KeyW');
  check(
    'Pausing clears held movement',
    await page.evaluate(() => window.__MELT__.input().forward === 0),
  );
  await page.keyboard.press('KeyP');
  await page.evaluate(() => {
    if (window.__MELT__.game.state === 'paused') window.__MELT__.game.resume();
  });
  const stable = await page.evaluate(async () => {
    const { game: g, renderer: r } = window.__MELT__;
    g.world.enemies = [];
    const positions = [];
    for (let i = 0; i < 3; i++) {
      r.render(g, 0.02);
      positions.push(r.camera.position.y);
    }
    return Math.max(...positions) - Math.min(...positions) < 1e-8;
  });
  check('Stationary camera does not oscillate', stable);
  await page.evaluate(() => {
    Object.defineProperty(document, 'pointerLockElement', {
      configurable: true,
      get: () => document.getElementById('world'),
    });
    document.dispatchEvent(new Event('pointerlockchange'));
  });
  await page.waitForTimeout(100);
  const warp = await page.evaluate(() => {
    const t = window.__MELT__,
      before = t.game.player.a,
      frame = t.renderer.stats.frames;
    window.dispatchEvent(new MouseEvent('mousemove', { movementX: 2000, movementY: 1000 }));
    return { before, frame };
  });
  await page.waitForFunction((f) => window.__MELT__.renderer.stats.frames > f, warp.frame);
  check(
    'Pointer-lock warp sample does not rotate the camera',
    await page.evaluate((a) => window.__MELT__.game.player.a === a, warp.before),
  );
  await page.evaluate(() =>
    window.dispatchEvent(new MouseEvent('mousemove', { movementX: 10, movementY: 5 })),
  );
  await page.waitForFunction((a) => window.__MELT__.game.player.a > a, warp.before);
  check(
    'Normal locked mouse motion still aims smoothly',
    await page.evaluate((a) => window.__MELT__.game.player.a - a < 0.05, warp.before),
  );
  await page.evaluate(() => {
    delete document.pointerLockElement;
    document.dispatchEvent(new Event('pointerlockchange'));
  });
  check('No browser JavaScript errors', errors.length === 0);
  await writeFile(
    new URL('../docs/controls-results.json', import.meta.url),
    JSON.stringify({ date: new Date().toISOString(), checks, errors }, null, 2),
  );
} finally {
  await browser.close();
}
