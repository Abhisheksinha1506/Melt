import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({
  headless: true,
  ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}),
});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
page.setDefaultTimeout(60000);
const errors = [],
  failures = [],
  checks = [],
  scenes = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});
page.on('response', (response) => {
  if (response.status() >= 400) failures.push(response.url());
});
const folder = new URL('../docs/screenshots-3d/', import.meta.url);
await mkdir(folder, { recursive: true });
const screenshot = (name) =>
  page.screenshot({ path: fileURLToPath(new URL(name + '.png', folder)), fullPage: true });
const check = (name, result) => {
  assert.ok(result, name);
  checks.push(name);
  console.log('PASS ' + name);
};
try {
  await page.goto('http://127.0.0.1:4173/?test=1');
  await page.waitForFunction(() => window.__MELT__?.renderer.stats.frames > 2);
  check(
    'The engine uses WebGL2 and a perspective camera',
    await page.evaluate(() => {
      const r = window.__MELT__.renderer;
      return (
        r.engine.getContext() instanceof WebGL2RenderingContext && r.camera.isPerspectiveCamera
      );
    }),
  );
  await screenshot('main-menu');
  await page.getByRole('button', { name: 'Explore destinations', exact: true }).click();
  check(
    'World atlas has fourteen working selection buttons',
    (await page.locator('.atlas-world').count()) === 14,
  );
  for (let index = 0; index < 14; index++) {
    await page.locator(`[data-action="preview-${index}"]`).click();
    await page.waitForFunction((i) => window.__MELT__.renderer.world.index === i, index);
    const result = await page.evaluate(() => {
      const r = window.__MELT__.renderer;
      let meshes = 0,
        sprites = 0;
      r.scene.traverse((o) => {
        if (o.isMesh) meshes++;
        if (o.isSprite) sprites++;
      });
      return {
        index: r.world.index,
        meshes,
        sprites,
        contextLost: r.engine.getContext().isContextLost(),
        glError: r.engine.getContext().getError(),
        geometries: r.engine.info.memory.geometries,
      };
    });
    scenes.push(result);
    check(
      `World ${index + 1} renders mesh geometry without a lost context`,
      result.meshes > 50 && result.sprites === 0 && !result.contextLost && result.glError === 0,
    );
    if ([1, 3, 4, 5, 9, 13].includes(index)) await screenshot('atlas-' + index);
  }
  await page.getByRole('button', { name: 'BACK', exact: false }).click();
  await page.getByRole('button', { name: 'Begin new expedition' }).click();
  await page.getByRole('button', { name: 'Enter the fracture' }).click();
  await page.evaluate(() => {
    const g = window.__MELT__.game;
    if (g.state === 'paused') g.resume();
  });
  await page.waitForTimeout(300);
  await screenshot('jurassic-gameplay');
  check(
    'Every weapon has a real mesh model',
    await page.evaluate(
      () =>
        window.__MELT__.renderer.weapons.length === 6 &&
        window.__MELT__.renderer.weapons.every((w) => w.children.some((c) => c.isMesh)),
    ),
  );
  const before = await page.evaluate(
    () =>
      window.__MELT__.renderer.camera.getWorldDirection(
        new window.__MELT__.renderer.camera.position.constructor(),
      ).y,
  );
  await page.evaluate(() => {
    window.__MELT__.game.player.pitch = 0.6;
  });
  await page.waitForTimeout(100);
  check(
    'Camera pitch changes three dimensional viewing direction',
    await page.evaluate(
      (b) =>
        window.__MELT__.renderer.camera.getWorldDirection(
          new window.__MELT__.renderer.camera.position.constructor(),
        ).y >
        b + 0.3,
      before,
    ),
  );
  await page.evaluate(() => {
    const { game: g } = window.__MELT__;
    g.player.pitch = 0;
    g.player.a = 0;
    const e = g.world.enemies[0];
    Object.assign(e, {
      x: 4.6,
      y: 3.5,
      hp: e.maxHp,
      dead: false,
      a: Math.PI,
      alert: 1,
      cooldown: 10,
    });
    Object.assign(g.player, { x: 2.5, y: 3.5, a: 0 });
    g.player.freeze = 10;
  });
  await page.waitForTimeout(150);
  await screenshot('enemy-encounter');
  const hp = await page.evaluate(() => window.__MELT__.game.world.enemies[0].hp);
  await page.keyboard.press('Space');
  check(
    'Aimed fire damages a visible mesh enemy',
    await page.evaluate((hp) => window.__MELT__.game.world.enemies[0].hp < hp, hp),
  );
  check(
    'HUD shows the aimed enemy name and health',
    await page.locator('#target-info').isVisible(),
  );
  await page.keyboard.press('KeyP');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.locator('[data-setting="quality"]').selectOption('high');
  await page.waitForTimeout(200);
  check(
    'High quality enables real shadow mapping',
    await page.evaluate(() => window.__MELT__.renderer.engine.shadowMap.enabled),
  );
  await screenshot('settings');
  await page.locator('[data-setting="quality"]').selectOption('performance');
  await page.waitForTimeout(100);
  check(
    'Performance quality changes rendering resolution',
    await page.evaluate(() => window.__MELT__.renderer.engine.getPixelRatio() === 0.75),
  );
  await page.getByRole('button', { name: 'BACK', exact: false }).click();
  await page.getByRole('button', { name: 'Resume expedition', exact: true }).click();
  await page.evaluate(() => {
    const g = window.__MELT__.game;
    if (g.state === 'paused') g.resume();
    g.enterLevel(13);
    g.player.freeze = 10;
  });
  await page.waitForTimeout(200);
  await screenshot('hyperspace-arena');
  check(
    'Final encounter uses an open arena with a mesh boss',
    await page.evaluate(() => {
      const { game: g, renderer: r } = window.__MELT__;
      return (
        g.world.cells[10][10] === 0 && r.enemyObjects.get('eddie').children.some((c) => c.isMesh)
      );
    }),
  );
  await page.evaluate(() => {
    const { game: g } = window.__MELT__;
    const boss = g.world.enemies.find((e) => e.role === 'boss');
    g.damageEnemy(boss, 100000);
  });
  check(
    'Boss defeat reaches the completed ending',
    await page.getByText('You outran oblivion').isVisible(),
  );
  await screenshot('ending');
  for (const [width, height] of [
    [390, 844],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => {
      const { game: g, ui } = window.__MELT__;
      g.toMenu();
      ui.show('menu');
    });
    await page.waitForTimeout(100);
    check(
      `Polished menu has no horizontal overflow at ${width}px`,
      await page.evaluate(() => document.querySelector('.shell').scrollWidth <= innerWidth),
    );
    await screenshot('menu-' + width);
  }
  check('No JavaScript or WebGL shader errors', errors.length === 0);
  check('All assets are local and present', failures.length === 0);
  await writeFile(
    new URL('../docs/browser-3d-results.json', import.meta.url),
    JSON.stringify(
      {
        date: new Date().toISOString(),
        browser: 'Headless Chromium with WebGL2',
        checks,
        scenes,
        errors,
        failures,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
