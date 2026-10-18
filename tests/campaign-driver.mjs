import { Game } from '../src/game.js';
import { Storage } from '../src/storage.js';
import { clearLine, distanceField, groundHeight } from '../src/world.js';
import { writeFile } from 'node:fs/promises';

// A deterministic simulated player, using normal damage, ammunition, AI, and pickups.
// It never grants health, equipment, keys, invulnerability, or boss damage directly.
const data = new Map(),
  storage = new Storage({ getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) });
const game = new Game(storage, { play() {}, update() {} });
game.settings.difficulty = 'normal';
game.newGame();
storage.save = () => true; // Persistence has its own round-trip tests; avoid disk-like work per tick.
let path = [],
  goalId = '',
  lastLevel = -1,
  ticks = 0,
  damage = 0,
  oldHp = 100;
const transitions = [];
function routeTo(goal) {
  const field = distanceField(game.world.cells, goal.x, goal.y),
    p = game.player;
  let x = Math.floor(p.x),
    y = Math.floor(p.y);
  path = [{ x: x + 0.5, y: y + 0.5 }];
  for (let i = 0; i < 1000 && field[y][x] > 0; i++) {
    let next = null;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      if ((field[y + dy]?.[x + dx] ?? Infinity) < field[y][x]) {
        next = { x: x + dx, y: y + dy };
        break;
      }
    if (!next) break;
    ({ x, y } = next);
    path.push({ x: x + 0.5, y: y + 0.5 });
  }
}
while (!['victory', 'gameover'].includes(game.state) && ticks++ < 200000) {
  if (game.state === 'complete') {
    transitions.push({
      level: game.levelIndex,
      health: Math.round(game.player.hp),
      remaining: Math.round(game.remaining),
      kills: game.kills,
    });
    game.nextLevel();
    path = [];
    goalId = '';
  }
  if (game.state === 'dead') {
    game.respawn();
    path = [];
    goalId = '';
  }
  if (game.state !== 'playing') continue;
  if (lastLevel !== game.levelIndex) {
    lastLevel = game.levelIndex;
    console.log(
      `Entering ${lastLevel + 1}: ${game.remaining.toFixed(0)} seconds, ${game.lives} lives`,
    );
  }
  const p = game.player;
  if (p.hp < oldHp) damage += oldHp - p.hp;
  oldHp = p.hp;
  if (p.hp < 45 && game.abilities.life) game.useAbility('life');
  const enemies = game.world.enemies
    .filter((e) => !e.dead && clearLine(game.world, p.x, p.y, e.x, e.y))
    .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
  const target = enemies.find((e) => Math.hypot(e.x - p.x, e.y - p.y) < 7);
  if (target) {
    path = [];
    goalId = '';
    const dist = Math.hypot(target.x - p.x, target.y - p.y);
    if ((p.hp < 65 || target.role === 'boss') && p.shield < 0.1 && game.abilities.shield)
      game.useAbility('shield');
    if (p.hp < 35 && game.abilities.freeze && p.freeze < 0.1) game.useAbility('freeze');
    if (enemies.length >= 3 && game.abilities.bomb) game.useAbility('bomb');
    const weapon =
      target.role === 'boss' && p.owned[4] && p.ammo[4] > 0
        ? 4
        : p.owned[3] && p.ammo[3] > 0
          ? 3
          : p.ammo[0] > 0
            ? 0
            : p.ammo[1] > 0
              ? 1
              : 5;
    game.setWeapon(weapon);
    p.a = Math.atan2(target.y - p.y, target.x - p.x);
    p.pitch = Math.atan2(
      groundHeight(game.world, target.x, target.y) +
        (target.role === 'boss' ? 1 : 0.6) -
        groundHeight(game.world, p.x, p.y) -
        0.72 -
        p.z,
      dist,
    );
    game.update(1 / 60, {
      fire: true,
      strafe: Math.sin(ticks / 100) > 0.0 ? 0.7 : -0.7,
      forward: dist > 4 ? 0.25 : dist < 1.5 ? -0.6 : 0,
    });
  } else {
    const need = game.world.pickups.filter(
      (i) =>
        !i.taken &&
        ((i.type === 'map' && !p.map) ||
          (i.type === 'weapon' && !p.owned[i.weapon]) ||
          (i.type === 'health' && p.hp < 75) ||
          (i.type === 'ammo' && p.ammo[0] < 30) ||
          (i.type === 'shield' && game.abilities.shield < 2) ||
          i.type === 'key'),
    );
    const field = distanceField(game.world.cells, p.x, p.y);
    need.sort(
      (a, b) => field[Math.floor(a.y)][Math.floor(a.x)] - field[Math.floor(b.y)][Math.floor(b.x)],
    );
    const goal =
      game.levelIndex === 13
        ? game.world.enemies.find((e) => e.role === 'boss' && !e.dead) || game.world.portal
        : need[0] || game.world.portal;
    const id = goal.id || 'portal';
    if (goalId !== id || !path.length) {
      goalId = id;
      routeTo(goal);
    }
    while (path.length && Math.hypot(p.x - path[0].x, p.y - path[0].y) < 0.09) path.shift();
    const next = path[0] || goal;
    p.a = Math.atan2(next.y - p.y, next.x - p.x);
    p.pitch = 0;
    game.update(1 / 60, { forward: 1 });
    if (
      game.levelIndex !== 13 &&
      p.keys.every(Boolean) &&
      Math.hypot(p.x - game.world.portal.x, p.y - game.world.portal.y) < 1.3
    )
      game.interact();
  }
}
const result = {
  state: game.state,
  ticks,
  simulatedSeconds: Math.round(3600 - game.remaining),
  remaining: Math.round(game.remaining),
  lives: game.lives,
  kills: game.kills,
  score: game.score,
  damageReceived: Math.round(damage),
  worldReached: game.levelIndex + 1,
  transitions,
  method:
    'Deterministic simulated player with normal AI, damage, resource consumption and pickup mechanics. Not a manual human playthrough.',
};
console.log(JSON.stringify(result, null, 2));
await writeFile(
  new URL('../docs/campaign-result.json', import.meta.url),
  JSON.stringify(result, null, 2),
);
if (game.state !== 'victory') process.exitCode = 1;
