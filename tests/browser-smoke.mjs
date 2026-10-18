import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
} catch {
  console.error(
    'Browser QA requires Playwright. Set PLAYWRIGHT_MODULE to an installed package path.',
  );
  process.exit(1);
}
const { chromium } = playwright;
const browser = await chromium.launch({
  headless: true,
  ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}),
});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } }),
  page = await context.newPage(),
  errors = [],
  failed = [],
  results = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('response', (r) => {
  if (r.status() >= 400) failed.push(r.url() + ' ' + r.status());
});
await mkdir(new URL('../docs/screenshots/', import.meta.url), { recursive: true });
const shot = async (name) =>
  page.screenshot({
    path: new URL('../docs/screenshots/' + name + '.png', import.meta.url).pathname.replaceAll(
      '%20',
      ' ',
    ),
    fullPage: true,
  });
const check = (name, condition) => {
  assert.ok(condition, name);
  results.push(name);
  console.log('PASS ' + name);
};
try {
  await page.goto('http://127.0.0.1:4173/?test=1');
  await page.waitForFunction(() => !!window.__MELT__);
  await shot('menu');
  check(
    'Main menu launches',
    await page.getByRole('button', { name: 'Begin new expedition' }).isVisible(),
  );
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('slider', { name: 'Master volume', exact: true }).evaluate((el) => {
    el.value = '.2';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.getByRole('slider', { name: 'Field of view', exact: true }).evaluate((el) => {
    el.value = '80';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  check(
    'Settings update live',
    await page.evaluate(
      () =>
        window.__MELT__.game.settings.volume === 0.2 && window.__MELT__.game.settings.fov === 80,
    ),
  );
  await shot('settings');
  await page.getByRole('button', { name: 'BACK', exact: false }).click();
  await page.getByRole('button', { name: 'Field manual' }).click();
  check('Control manual opens', await page.getByText('Know your equipment').isVisible());
  await page.getByRole('button', { name: 'BACK', exact: false }).click();
  await page.getByRole('button', { name: 'Begin new expedition' }).click();
  await page.getByRole('button', { name: 'Enter the fracture' }).click();
  await page.waitForTimeout(700);
  // Pointer-lock release in a headless browser can pause immediately; use keyboard resume if needed.
  await page.evaluate(() => {
    const { game: g } = window.__MELT__;
    if (g.state === 'paused') g.resume();
  });
  check(
    'New campaign enters gameplay',
    await page.evaluate(() => window.__MELT__.game.state === 'playing'),
  );
  await shot('gameplay');
  const before = await page.evaluate(() => ({
    x: window.__MELT__.game.player.x,
    y: window.__MELT__.game.player.y,
    a: window.__MELT__.game.player.a,
    ammo: window.__MELT__.game.player.ammo[0],
  }));
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(180);
  await page.keyboard.up('KeyW');
  check(
    'Keyboard movement works',
    await page.evaluate(
      (b) =>
        Math.hypot(window.__MELT__.game.player.x - b.x, window.__MELT__.game.player.y - b.y) > 0.1,
      before,
    ),
  );
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(180);
  await page.keyboard.up('ArrowRight');
  check(
    'Keyboard turning works',
    await page.evaluate((b) => Math.abs(window.__MELT__.game.player.a - b.a) > 0.1, before),
  );
  await page.keyboard.press('Space');
  await page.waitForTimeout(80);
  check(
    'Firing consumes ammunition',
    await page.evaluate((b) => window.__MELT__.game.player.ammo[0] < b.ammo, before),
  );
  await page.keyboard.press('Digit2');
  check(
    'Number keys select weapon',
    await page.evaluate(() => window.__MELT__.game.player.weapon === 1),
  );
  await page.keyboard.press('Enter');
  check(
    'Enter cycles weapons',
    await page.evaluate(() => window.__MELT__.game.player.weapon === 2),
  );
  await page.evaluate(() => {
    const { game: g } = window.__MELT__;
    g.pickup(g.world.pickups.find((p) => p.type === 'map'));
  });
  await page.keyboard.press('KeyM');
  await page.waitForTimeout(150);
  check('Map opens after pod', await page.locator('#map-panel').isVisible());
  await shot('map');
  await page.keyboard.press('KeyM');
  await page.keyboard.press('KeyF');
  check('Force field activates', await page.evaluate(() => window.__MELT__.game.player.shield > 0));
  await page.keyboard.press('KeyP');
  check(
    'Pause screen works',
    await page.getByRole('button', { name: 'Resume expedition' }).isVisible(),
  );
  const remaining = await page.evaluate(() => window.__MELT__.game.remaining);
  await page.waitForTimeout(150);
  check(
    'Pause freezes campaign timer',
    await page.evaluate((t) => window.__MELT__.game.remaining === t, remaining),
  );
  await page.getByRole('button', { name: 'World navigator' }).click();
  check(
    'Navigator shows fourteen destinations',
    (await page.locator('.world-card').count()) === 14,
  );
  await shot('navigator');
  await page.getByRole('button', { name: 'BACK', exact: false }).click();
  await page.getByRole('button', { name: 'Save expedition' }).click();
  await page.getByRole('button', { name: 'Return to main menu' }).click();
  check(
    'Continue option appears after saving',
    await page.getByRole('button', { name: 'Continue expedition' }).isVisible(),
  );
  await page.reload();
  await page.waitForFunction(() => !!window.__MELT__);
  check(
    'Settings persist through reload',
    await page.evaluate(() => window.__MELT__.game.settings.volume === 0.2),
  );
  await page.getByRole('button', { name: 'Continue expedition' }).click();
  await page.evaluate(() => {
    const { game: g } = window.__MELT__;
    if (g.state === 'paused') g.resume();
  });
  check(
    'Continue restores map inventory',
    await page.evaluate(() => window.__MELT__.game.player.map),
  );
  await page.evaluate(() => {
    const { game: g } = window.__MELT__;
    g.world.enemies = [];
    for (const p of g.world.pickups.filter((i) => i.type === 'key')) g.pickup(p);
    Object.assign(g.player, g.world.portal);
    g.interact();
  });
  check(
    'Keys and rift produce level completion',
    await page.getByRole('button', { name: 'Travel to Ice Age' }).isVisible(),
  );
  await shot('completion');
  await page.getByRole('button', { name: 'Travel to Ice Age' }).click();
  await page.evaluate(() => {
    const { game: g } = window.__MELT__;
    if (g.state === 'paused') g.resume();
  });
  check('Next world loads', await page.evaluate(() => window.__MELT__.game.levelIndex === 1));
  await page.evaluate(() => window.__MELT__.game.damagePlayer(1000));
  check(
    'Death screen supports respawn',
    await page.getByRole('button', { name: 'Reconstitute', exact: true }).isVisible(),
  );
  await page.getByRole('button', { name: 'Reconstitute', exact: true }).click();
  await page.evaluate(() => {
    const { game: g } = window.__MELT__;
    if (g.state === 'paused') g.resume();
  });
  check(
    'Respawn restores health and costs life',
    await page.evaluate(
      () => window.__MELT__.game.player.hp === 100 && window.__MELT__.game.lives === 2,
    ),
  );
  await page.evaluate(() => {
    const { game: g } = window.__MELT__;
    g.enterLevel(13);
  });
  await page.waitForTimeout(200);
  await shot('hyperspace');
  check('Boss bar appears in Hyperspace', await page.locator('#boss-bar').isVisible());
  await page.evaluate(() => {
    const { game: g } = window.__MELT__;
    g.damageEnemy(
      g.world.enemies.find((e) => e.role === 'boss'),
      100000,
    );
  });
  check('Eddie defeat produces victory', await page.getByText('You outran oblivion').isVisible());
  await shot('victory');
  await page.getByRole('button', { name: 'Play again' }).click();
  await page.getByRole('button', { name: 'Enter the fracture' }).click();
  await page.evaluate(() => {
    const { game: g } = window.__MELT__;
    if (g.state === 'paused') g.resume();
    g.remaining = 0.001;
    g.update(0.02);
  });
  check(
    'Clock expiry produces game over',
    await page.getByText('Eddie claims the timeline').isVisible(),
  );
  await page.getByRole('button', { name: 'Main menu', exact: true }).click();
  await page.getByRole('button', { name: 'Expedition records' }).click();
  check('Completed outcomes appear in records', (await page.locator('.record').count()) === 2);
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.evaluate(() => window.__MELT__.ui.show('menu'));
    await page.waitForTimeout(100);
    check(
      `Menu fits ${width}px width`,
      await page.evaluate(() => document.querySelector('.shell').scrollWidth <= innerWidth),
    );
    await shot(`menu-${width}`);
  }
  const touchContext = await browser.newContext({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
    }),
    mobile = await touchContext.newPage();
  await mobile.goto('http://127.0.0.1:4173/?test=1');
  await mobile.getByRole('button', { name: 'Begin new expedition' }).tap();
  await mobile.getByRole('button', { name: 'Enter the fracture' }).tap();
  await mobile.waitForTimeout(150);
  check('Touch controls appear', await mobile.locator('#touch-controls').isVisible());
  await mobile.locator('#touch-weapon').tap();
  check(
    'Touch weapon button changes weapon',
    await mobile.evaluate(() => window.__MELT__.game.player.weapon === 1),
  );
  await mobile.getByRole('button', { name: 'Force field, 1 available' }).tap();
  check(
    'Touch HUD pod button activates force field',
    await mobile.evaluate(() => window.__MELT__.game.player.shield > 0),
  );
  check(
    'Touch controls do not overlap vital HUD',
    await mobile.evaluate(
      () =>
        document.querySelector('#touch-controls').getBoundingClientRect().bottom <
        document.querySelector('.hud-bottom').getBoundingClientRect().top,
    ),
  );
  const touchAimBefore = await mobile.evaluate(() => window.__MELT__.game.player.a);
  const touchSession = await touchContext.newCDPSession(mobile);
  await touchSession.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 400, y: 180 }] });
  await touchSession.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 450, y: 160 }] });
  await touchSession.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  check('Dragging the touch view changes aim in three dimensions', await mobile.evaluate(a => window.__MELT__.game.player.a > a + .1 && window.__MELT__.game.player.pitch > .02, touchAimBefore));
  await mobile.locator('#touch-jump').tap();
  await mobile.waitForTimeout(80);
  check('Touch jump raises the player body', await mobile.evaluate(() => window.__MELT__.game.player.z > 0));
  await mobile.screenshot({
    path: new URL('../docs/screenshots/touch.png', import.meta.url).pathname.replaceAll('%20', ' '),
  });
  await touchContext.close();
  check('No browser JavaScript errors', errors.length === 0);
  check('No missing HTTP assets', failed.length === 0);
  await writeFile(
    new URL('../docs/browser-results.json', import.meta.url),
    JSON.stringify(
      {
        date: new Date().toISOString(),
        browser: 'Chromium headless',
        checks: results,
        errors,
        failed,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
