import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { Storage } from '../src/storage.js';
import { LEVELS, WEAPONS, THEMES } from '../src/config.js';
import {
  generateLevel,
  distanceField,
  moveCircle,
  clearLine,
  clearLine3D,
  groundHeight,
  wallHeight,
} from '../src/world.js';
function fixture() {
  const mem = new Map(),
    backend = { getItem: (k) => mem.get(k), setItem: (k, v) => mem.set(k, v) },
    storage = new Storage(backend),
    audio = { settings: {}, play() {}, update() {} };
  const game = new Game(storage, audio);
  game.newGame();
  return { game, storage, backend };
}
function arena(game) {
  game.world.cells = Array.from({ length: 23 }, (_, y) =>
    Array.from({ length: 23 }, (_, x) => (x === 0 || x === 22 || y === 0 || y === 22 ? 1 : 0)),
  );
  game.world.enemies = [];
  game.world.pickups = [];
  Object.assign(game.player, { x: 3.5, y: 3.5, a: 0 });
}
for (let level = 0; level < LEVELS.length; level++)
  test(`${LEVELS[level].name}: all objectives and spawns reachable`, () => {
    const w = generateLevel(level),
      d = distanceField(w.cells, w.spawn.x, w.spawn.y);
    for (const item of [...w.pickups, ...w.enemies, w.portal])
      assert.ok(Number.isFinite(d[Math.floor(item.y)][Math.floor(item.x)]), JSON.stringify(item));
    assert.equal(w.pickups.filter((i) => i.type === 'key').length, 3);
    assert.deepEqual(w, generateLevel(level));
    assert.equal(w.enemies.filter((e) => e.role === 'boss').length, level === 13 ? 1 : 0);
  });
test('new campaign initializes timer, lives, equipment and saved progress', () => {
  const { game: g, storage } = fixture();
  assert.equal(g.remaining, 3600);
  assert.equal(g.lives, 3);
  assert.equal(g.state, 'playing');
  assert.equal(g.player.owned.filter(Boolean).length, 4);
  assert.ok(storage.load());
});
test('circle collision prevents wall penetration even for a large step', () => {
  const { game: g } = fixture();
  arena(g);
  g.world.cells[3][5] = 1;
  moveCircle(g.world, g.player, 10, 0);
  assert.ok(g.player.x < 4.81);
  assert.equal(g.player.y, 3.5);
  assert.equal(clearLine(g.world, 3.5, 3.5, 7.5, 3.5), false);
});
test('normalized diagonal movement matches forward speed', () => {
  const { game: a } = fixture(),
    { game: b } = fixture();
  arena(a);
  arena(b);
  a.update(0.05, { forward: 1 });
  b.update(0.05, { forward: 1, strafe: 1 });
  assert.ok(
    Math.abs(
      Math.hypot(a.player.x - 3.5, a.player.y - 3.5) -
        Math.hypot(b.player.x - 3.5, b.player.y - 3.5),
    ) < 1e-8,
  );
});
test('pause freezes clock and resume advances it', () => {
  const { game: g } = fixture();
  g.pause();
  g.update(0.05, { forward: 1 });
  assert.equal(g.remaining, 3600);
  g.resume();
  g.update(0.05);
  assert.equal(g.remaining, 3599.95);
});
test('map requires the map pod', () => {
  const { game: g } = fixture();
  g.toggleMap();
  assert.equal(g.mapOpen, false);
  g.pickup({ type: 'map' });
  g.toggleMap();
  assert.equal(g.mapOpen, true);
});
test('keys gate level completion and rift interaction', () => {
  const { game: g } = fixture();
  Object.assign(g.player, g.world.portal);
  g.interact();
  assert.equal(g.state, 'playing');
  for (let key = 0; key < 3; key++) g.pickup({ type: 'key', key });
  g.interact();
  assert.equal(g.state, 'complete');
  assert.equal(g.unlocked, 1);
  g.nextLevel();
  assert.equal(g.levelIndex, 1);
  assert.deepEqual(g.player.keys, [false, false, false]);
  assert.ok(g.visited.includes(0));
});
test('campaign progresses through all fourteen worlds and ends on boss defeat', () => {
  const { game: g, storage } = fixture();
  for (let i = 0; i < 13; i++) {
    g.player.keys = [true, true, true];
    Object.assign(g.player, g.world.portal);
    g.interact();
    assert.equal(g.state, 'complete');
    g.nextLevel();
    assert.equal(g.levelIndex, i + 1);
  }
  const boss = g.world.enemies.find((e) => e.role === 'boss');
  g.damageEnemy(boss, 100000);
  assert.equal(g.state, 'victory');
  assert.equal(storage.load(), null);
  assert.equal(storage.read().records[0].won, true);
});
test('all six weapons consume ammunition and produce their expected attack', () => {
  for (let weapon = 0; weapon < 6; weapon++) {
    const { game: g } = fixture();
    arena(g);
    g.player.owned.fill(true);
    g.player.weapon = weapon;
    g.player.ammo[weapon] = 20;
    const e = { id: 'test', x: 6, y: 3.5, hp: 500, maxHp: 500, dead: false };
    g.world.enemies = [e];
    assert.equal(g.shoot(), true);
    assert.equal(g.player.ammo[weapon], 19);
    assert.equal(g.shoot(), false);
    if (['hitscan', 'pierce', 'tractor'].includes(WEAPONS[weapon].kind)) assert.ok(e.hp < 500);
    else assert.equal(g.projectiles.length, 1);
  }
});
test('super rail pierces two aligned enemies', () => {
  const { game: g } = fixture();
  arena(g);
  g.player.weapon = 3;
  g.player.owned[3] = true;
  g.player.ammo[3] = 2;
  g.world.enemies = [
    { id: 'a', x: 5, y: 3.5, hp: 200 },
    { id: 'b', x: 7, y: 3.5, hp: 200 },
  ];
  g.shoot();
  assert.deepEqual(
    g.world.enemies.map((e) => e.hp),
    [122, 122],
  );
});
test('empty weapons cannot fire or create projectiles', () => {
  const { game: g } = fixture();
  g.player.ammo[0] = 0;
  assert.equal(g.shoot(), false);
  assert.equal(g.projectiles.length, 0);
});
test('wall occludes hitscan damage', () => {
  const { game: g } = fixture();
  arena(g);
  g.world.cells[3][5] = 1;
  const e = { id: 'a', x: 7, y: 3.5, hp: 100 };
  g.world.enemies = [e];
  g.shoot();
  assert.equal(e.hp, 100);
});
test('plasma projectile hits target and is removed', () => {
  const { game: g } = fixture();
  arena(g);
  g.player.weapon = 1;
  g.world.enemies = [{ id: 'a', x: 5, y: 3.5, hp: 100 }];
  g.shoot();
  for (let i = 0; i < 30; i++) g.updateProjectiles(1 / 60);
  assert.equal(g.world.enemies[0].hp, 76);
  assert.equal(g.projectiles.length, 0);
});
test('guided missile rotates toward its target', () => {
  const { game: g } = fixture();
  arena(g);
  const e = { id: 'a', x: 6, y: 6, hp: 100 };
  g.world.enemies = [e];
  g.projectiles = [
    {
      x: 4,
      y: 3.5,
      a: 0,
      speed: 5,
      damage: 110,
      kind: 'guided',
      targetId: 'a',
      owner: 'player',
      life: 5,
    },
  ];
  g.updateProjectiles(0.05);
  assert.ok(g.projectiles[0].a > 0);
});
test('shield reduces damage and resource cannot be used twice', () => {
  const { game: g } = fixture();
  assert.ok(g.useAbility('shield'));
  g.damagePlayer(20);
  assert.equal(g.player.hp, 96);
  assert.equal(g.useAbility('shield'), false);
});
test('time freeze stops enemy actions while clock continues', () => {
  const { game: g } = fixture();
  g.useAbility('freeze');
  const before = g.world.enemies.map((e) => [e.x, e.y, e.cooldown]);
  g.update(0.05);
  assert.deepEqual(
    g.world.enemies.map((e) => [e.x, e.y, e.cooldown]),
    before,
  );
  assert.ok(g.remaining < 3600);
});
test('smart bomb damages nearby enemies and grants score on death', () => {
  const { game: g } = fixture();
  arena(g);
  g.world.enemies = [{ id: 'a', x: 5, y: 3.5, hp: 50 }];
  g.useAbility('bomb');
  assert.ok(g.world.enemies[0].dead);
  assert.equal(g.kills, 1);
  assert.ok(g.score > 0);
});
test('life force, health, ammunition and weapon pickups have actual effects', () => {
  const { game: g } = fixture();
  g.player.hp = 20;
  g.pickup({ type: 'health' });
  assert.equal(g.player.hp, 55);
  g.pickup({ type: 'life' });
  g.useAbility('life');
  assert.equal(g.player.hp, 100);
  g.player.ammo[0] = 0;
  g.pickup({ type: 'ammo' });
  assert.equal(g.player.ammo[0], 35);
  g.pickup({ type: 'weapon', weapon: 3 });
  assert.equal(g.player.owned[3], true);
  assert.equal(g.player.weapon, 3);
});
test('death consumes a life and respawn consumes thirty seconds', () => {
  const { game: g } = fixture();
  g.player.keys[0] = true;
  g.damagePlayer(1000);
  assert.equal(g.state, 'dead');
  assert.equal(g.lives, 2);
  g.respawn();
  assert.equal(g.state, 'playing');
  assert.equal(g.remaining, 3570);
  assert.equal(g.player.hp, 100);
  assert.equal(g.player.keys[0], false);
});
test('last life and timer expiry end campaign', () => {
  const { game: g } = fixture();
  g.lives = 1;
  g.damagePlayer(1000);
  assert.equal(g.state, 'gameover');
  const { game: b } = fixture();
  b.remaining = 0.01;
  b.update(0.02);
  assert.equal(b.state, 'gameover');
});
test('save and load restore world state and difficulty', () => {
  const { game: g, storage } = fixture();
  g.player.hp = 53;
  g.player.ammo[1] = 17;
  g.player.keys[2] = true;
  g.world.enemies[0].hp = 12;
  g.score = 777;
  g.remaining = 2333;
  g.pause();
  const b = new Game(storage, { play() {}, update() {} });
  assert.ok(b.continueGame());
  assert.equal(b.player.hp, 53);
  assert.equal(b.score, 777);
  assert.equal(b.player.ammo[1], 17);
  assert.equal(b.world.enemies[0].hp, 12);
  assert.equal(b.remaining, 2333);
  assert.equal(b.player.keys[2], true);
});
test('corrupt and incompatible saves fail safely', () => {
  const { storage, backend } = fixture();
  backend.setItem('melt-reborn-v1', '{bad');
  assert.equal(storage.load(), null);
  backend.setItem('melt-reborn-v1', JSON.stringify({ save: { version: 100 } }));
  assert.equal(storage.load(), null);
});
test('blocked storage does not stop gameplay', () => {
  const storage = new Storage({
    getItem() {
      throw Error('blocked');
    },
    setItem() {
      throw Error('blocked');
    },
  });
  const g = new Game(storage, { play() {}, update() {} });
  g.newGame();
  assert.equal(g.state, 'playing');
  assert.ok(storage.error);
});
test('injured enemy retreats and visible target triggers combat', () => {
  const { game: g } = fixture();
  arena(g);
  const e = {
    id: 'a',
    x: 6,
    y: 3.5,
    home: { x: 6, y: 3.5 },
    hp: 2,
    maxHp: 100,
    role: 'hunter',
    shape: 'raptor',
    state: 'patrol',
    a: Math.PI,
    cooldown: 10,
    think: 0,
    speed: 1,
    attackRange: 1,
    alert: 1,
    hit: 0,
    dead: false,
  };
  g.world.enemies = [e];
  g.updateEnemy(e, 0.05);
  assert.equal(e.state, 'retreat');
  assert.ok(e.x > 6);
  e.hp = 100;
  e.think = 0;
  g.updateEnemy(e, 0.05);
  assert.notEqual(e.state, 'patrol');
});
test('Eddie teleports to an open destination and preserves health', () => {
  const { game: g } = fixture();
  g.enterLevel(13);
  arena(g);
  const e = {
    id: 'eddie',
    x: 15,
    y: 15,
    home: { x: 15, y: 15 },
    hp: 1000,
    maxHp: 1450,
    role: 'boss',
    a: 0,
    cooldown: 10,
    think: 0,
    speed: 1,
    alert: 1,
    hit: 0,
    dead: false,
    teleport: 0,
  };
  g.world.enemies = [e];
  g.updateEnemy(e, 0.05);
  assert.ok(Math.hypot(e.x - 15, e.y - 15) > 1);
  assert.equal(e.hp, 1000);
  assert.ok(e.teleport > 0);
});
test('jump returns to the ground', () => {
  const { game: g } = fixture();
  arena(g);
  g.jump();
  g.update(0.05);
  assert.ok(g.player.z > 0);
  for (let i = 0; i < 120; i++) g.update(1 / 60);
  assert.equal(g.player.z, 0);
});
test('missile wall impact still damages a nearby visible enemy', () => {
  const { game: g } = fixture();
  arena(g);
  g.world.cells[3][5] = 1;
  const e = { id: 'a', x: 4.5, y: 4.3, hp: 200 };
  g.world.enemies = [e];
  g.projectiles = [
    { x: 4.8, y: 3.5, a: 0, speed: 6, damage: 95, kind: 'missile', owner: 'player', life: 5 },
  ];
  g.updateProjectiles(0.05);
  assert.ok(e.hp < 200);
  assert.equal(g.projectiles.length, 0);
});
test('normal campaign can traverse every key and rift with collision and real pickup updates', () => {
  const { game: g } = fixture();
  g.storage.save = () => true;
  function walkTo(target) {
    const d = distanceField(g.world.cells, target.x, target.y),
      path = [];
    let x = Math.floor(g.player.x),
      y = Math.floor(g.player.y);
    for (let i = 0; i < 1000 && d[y][x] > 0; i++) {
      let next = null;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        if ((d[y + dy]?.[x + dx] ?? Infinity) < d[y][x]) {
          next = { x: x + dx, y: y + dy };
          break;
        }
      assert.ok(next, 'Path exists');
      ({ x, y } = next);
      path.push({ x: x + 0.5, y: y + 0.5 });
    }
    for (const goal of path) {
      let n = 0;
      while (Math.hypot(g.player.x - goal.x, g.player.y - goal.y) > 0.07 && n++ < 200) {
        g.player.a = Math.atan2(goal.y - g.player.y, goal.x - g.player.x);
        g.update(1 / 60, { forward: 1 });
      }
      assert.ok(n < 200, 'Controller follows collision-safe path');
    }
  }
  for (let level = 0; level < 14; level++) {
    g.world.enemies = [];
    for (const item of g.world.pickups.filter((p) => p.type === 'key')) walkTo(item);
    assert.ok(g.player.keys.every(Boolean));
    walkTo(g.world.portal);
    assert.ok(g.remaining > 0);
    if (level < 13) {
      g.interact();
      assert.equal(g.state, 'complete');
      g.nextLevel();
    }
  }
});
test('camera pitch makes a hitscan shot miss above an enemy', () => {
  const { game: g } = fixture();
  arena(g);
  const e = { id: 'a', x: 6, y: 3.5, hp: 100 };
  g.world.enemies = [e];
  g.player.pitch = 0.9;
  g.shoot();
  assert.equal(e.hp, 100);
  g.player.pitch = 0;
  g.player.cooldown = 0;
  g.shoot();
  assert.equal(e.hp, 66);
});
test('projectiles have actual elevation and strike the floor when aimed down', () => {
  const { game: g } = fixture();
  arena(g);
  g.player.weapon = 1;
  g.player.pitch = -0.8;
  g.shoot();
  assert.ok(g.projectiles[0].z > 0);
  for (let i = 0; i < 30; i++) g.updateProjectiles(1 / 60);
  assert.equal(g.projectiles.length, 0);
  assert.ok(g.events.some((e) => e.type === 'impact'));
});
test('three dimensional clearance distinguishes wall height from open sky', () => {
  const { game: g } = fixture();
  arena(g);
  g.world.cells[3][5] = 1;
  assert.equal(clearLine3D(g.world, 3.5, 3.5, 0.7, 7.5, 3.5, 0.7), false);
  assert.equal(clearLine3D(g.world, 3.5, 3.5, 2.5, 7.5, 3.5, 2.5), true);
});
test('courtyard ramps have a nonzero continuous elevation', () => {
  const { game: g } = fixture();
  assert.equal(groundHeight(g.world, 3, 3), 0);
  assert.ok(groundHeight(g.world, 11, 5) > 0.2);
  assert.ok(Math.abs(groundHeight(g.world, 8.01, 5) - groundHeight(g.world, 8, 5)) < 0.01);
});
test('completed world reloads into departure screen without losing progress', () => {
  const { game: g, storage } = fixture();
  g.player.keys.fill(true);
  g.completeLevel();
  const b = new Game(storage, { play() {}, update() {} });
  assert.ok(b.continueGame());
  assert.equal(b.state, 'complete');
  b.nextLevel();
  assert.equal(b.levelIndex, 1);
});
test('death reload preserves consumed life and requires reconstitution', () => {
  const { game: g, storage } = fixture();
  g.damagePlayer(1000);
  const b = new Game(storage, { play() {}, update() {} });
  assert.ok(b.continueGame());
  assert.equal(b.state, 'dead');
  assert.equal(b.lives, 2);
  b.respawn();
  assert.equal(b.lives, 2);
  assert.equal(b.player.hp, 100);
});
test('damaged save exploration grids fail validation instead of crashing rendering', () => {
  const { storage, backend } = fixture();
  const data = storage.read();
  data.save.world.seen = [null];
  backend.setItem('melt-reborn-v1', JSON.stringify(data));
  assert.equal(storage.load(), null);
});
test('unknown enemy roles in a save are rejected safely', () => {
  const { storage, backend } = fixture();
  const data = storage.read();
  data.save.world.enemies[0].role = 'unknown';
  backend.setItem('melt-reborn-v1', JSON.stringify(data));
  assert.equal(storage.load(), null);
});
test('Eddie fires a three shot volley in his second phase', () => {
  const { game: g } = fixture();
  g.enterLevel(13);
  arena(g);
  const boss = { id: 'eddie', x: 6, y: 3.5, home: { x: 6, y: 3.5 }, hp: 500, maxHp: 1450, role: 'boss', shape: 'eddie', a: Math.PI, cooldown: 0, think: 0, speed: 1, alert: 10, hit: 0, dead: false, teleport: 10 };
  g.world.enemies = [boss];
  g.updateEnemy(boss, .05);
  assert.equal(g.projectiles.length, 3);
  assert.ok(g.projectiles.every(b => Number.isFinite(b.z) && Number.isFinite(b.pitch)));
});
function walledArena(game) {
  // A wall at x = 10 separates the arena, leaving one gap near the far edge.
  arena(game);
  for (let y = 1; y < 20; y++) game.world.cells[y][10] = 1;
}
function aiEnemy(fields) {
  return {
    id: 'n',
    hp: 100,
    maxHp: 100,
    role: 'hunter',
    shape: 'raptor',
    state: 'patrol',
    a: 0,
    cooldown: 99,
    think: 0,
    speed: 3,
    attackRange: 1.05,
    goal: null,
    alert: 0,
    hit: 0,
    dead: false,
    death: 0,
    ...fields,
  };
}
for (let level = 0; level < LEVELS.length; level++)
  test(`${LEVELS[level].name}: patrolling enemies keep reaching their patrol goals`, () => {
    const { game: g } = fixture();
    g.enterLevel(level);
    const held = new Map();
    for (let t = 0; t < 60 * 30; t++) {
      g.player.hp = 100;
      g.update(1 / 60, {});
      for (const e of g.world.enemies) {
        if (e.dead || e.role === 'sentry' || e.state !== 'patrol') {
          held.delete(e.id);
          continue;
        }
        const h = held.get(e.id);
        if (!h || h.goal !== e.goal || Math.hypot(e.x - h.x, e.y - h.y) > 0.05) {
          held.set(e.id, { goal: e.goal, x: e.x, y: e.y, time: 0 });
          continue;
        }
        h.time += 1 / 60;
        assert.ok(h.time < 3, `${e.id} pinned against goal ${JSON.stringify(e.goal)} at ${e.x},${e.y}`);
      }
    }
  });
test('protector returns home around a wall instead of pinning against it', () => {
  const { game: g } = fixture();
  walledArena(g);
  const e = aiEnemy({ role: 'protector', x: 13.5, y: 3.5, home: { x: 5.5, y: 3.5 }, alert: 10 });
  g.world.enemies = [e];
  Object.assign(g.player, { x: 16.5, y: 3.5 });
  for (let t = 0; t < 60 * 30; t++) {
    g.player.hp = 100;
    g.update(1 / 60, {});
  }
  assert.ok(Math.hypot(e.x - e.home.x, e.y - e.home.y) < 4.5, `${e.x},${e.y}`);
});
test('retreating enemy without health pods escapes along open routes', () => {
  const { game: g } = fixture();
  walledArena(g);
  // The enemy's straight-line escape is blocked by the wall directly behind it.
  const e = aiEnemy({ x: 11.3, y: 10.5, home: { x: 11.3, y: 10.5 }, hp: 2, alert: 10 });
  g.world.enemies = [e];
  Object.assign(g.player, { x: 14.5, y: 10.5 });
  g.update(1 / 60, {});
  const start = g.field[Math.floor(e.y)][Math.floor(e.x)];
  for (let t = 0; t < 60 * 3; t++) {
    g.player.hp = 100;
    g.update(1 / 60, {});
  }
  assert.equal(e.state, 'retreat');
  assert.ok(g.field[Math.floor(e.y)][Math.floor(e.x)] > start + 2, `${e.x},${e.y}`);
});
test('collision wall height matches the rendered wall height of every theme', () => {
  for (let level = 0; level < LEVELS.length; level++) {
    const w = generateLevel(level);
    assert.equal(wallHeight(w, 0.5, 0.5), THEMES[level].wall);
  }
});
