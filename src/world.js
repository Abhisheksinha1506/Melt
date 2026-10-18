import { LEVELS, THEMES } from './config.js';
export function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function generateLevel(index) {
  const random = rng(1997 + index * 811),
    size = 23,
    cells = Array.from({ length: size }, () => Array(size).fill(1));
  const stack = [[1, 1]];
  cells[1][1] = 0;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const dirs = [
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
    ].filter(
      ([dx, dy]) =>
        x + dx > 0 && y + dy > 0 && x + dx < size - 1 && y + dy < size - 1 && cells[y + dy][x + dx],
    );
    if (!dirs.length) {
      stack.pop();
      continue;
    }
    const [dx, dy] = dirs[Math.floor(random() * dirs.length)];
    cells[y + dy / 2][x + dx / 2] = 0;
    cells[y + dy][x + dx] = 0;
    stack.push([x + dx, y + dy]);
  }
  // Open chambers and connecting loops, preserving an enclosing boundary.
  for (const [cx, cy] of [
    [3, 3],
    [11, 5],
    [5, 15],
    [17, 15],
    [19, 19],
  ])
    for (let y = cy - 2; y <= cy + 2; y++)
      for (let x = cx - 2; x <= cx + 2; x++)
        if (x > 0 && y > 0 && x < size - 1 && y < size - 1) cells[y][x] = 0;
  for (let i = 0; i < 52; i++) {
    const x = 1 + Math.floor(random() * (size - 2)),
      y = 1 + Math.floor(random() * (size - 2));
    if ((!cells[y][x - 1] && !cells[y][x + 1]) || (!cells[y - 1][x] && !cells[y + 1][x]))
      cells[y][x] = 0;
  }
  // Each journey starts in a readable courtyard rather than a blind corridor.
  for (let y = 1; y <= 6; y++) for (let x = 1; x <= 6; x++) cells[y][x] = 0;
  if (index === 13) {
    // The final encounter needs room for lateral movement and teleporting attacks.
    for (let y = 3; y <= 20; y++) for (let x = 3; x <= 20; x++) cells[y][x] = 0;
    for (const [x, y] of [
      [7, 7],
      [7, 15],
      [15, 7],
      [15, 15],
    ])
      cells[y][x] = 1;
  }
  const spawn = { x: 2.5, y: 2.5, a: 0 },
    portal = { x: 20.5, y: 20.5 };
  cells[20][20] = 0;
  const distances = distanceField(cells, spawn.x, spawn.y),
    spots = [];
  for (let y = 1; y < size - 1; y++)
    for (let x = 1; x < size - 1; x++)
      if (
        !cells[y][x] &&
        distances[y][x] > 5 &&
        Math.hypot(x + 0.5 - portal.x, y + 0.5 - portal.y) > 2
      )
        spots.push({ x: x + 0.5, y: y + 0.5, d: distances[y][x] });
  spots.sort((a, b) => a.d - b.d);
  const used = new Set();
  function spot(fraction) {
    let i = Math.min(spots.length - 1, Math.floor(fraction * (spots.length - 1)));
    for (let n = 0; n < spots.length; n++, i = (i + 1) % spots.length) {
      const s = spots[i],
        key = `${s.x},${s.y}`;
      if (!used.has(key)) {
        used.add(key);
        return { x: s.x, y: s.y };
      }
    }
    throw Error('No free spawn');
  }
  const pickups = [{ id: 'map', type: 'map', ...{ x: 4.5, y: 2.5 } }];
  for (let k = 0; k < 3; k++)
    pickups.push({ id: `key${k}`, type: 'key', key: k, ...spot(0.28 + k * 0.27) });
  for (let i = 0; i < 9; i++) pickups.push({ id: `ammo${i}`, type: 'ammo', ...spot(random()) });
  for (let i = 0; i < 5; i++) pickups.push({ id: `health${i}`, type: 'health', ...spot(random()) });
  pickups.push(
    { id: 'shield', type: 'shield', ...spot(0.15) },
    { id: 'freeze', type: 'freeze', ...spot(0.48) },
    { id: 'bomb', type: 'bomb', ...spot(0.7) },
    { id: 'life', type: 'life', ...spot(0.91) },
  );
  if (index === 2 || index === 6 || index === 10)
    pickups.push({ id: 'superrail', type: 'weapon', weapon: 3, ...spot(0.53) });
  if (index === 5 || index === 9 || index === 12)
    pickups.push({ id: 'guided', type: 'weapon', weapon: 4, ...spot(0.61) });
  const enemies = [];
  for (let i = 0; i < Math.min(8 + index, 19); i++) {
    const pos = spot(0.08 + random() * 0.87),
      role = i % 6 === 0 ? 'sentry' : i % 5 === 0 ? 'protector' : i % 4 === 0 ? 'ranged' : 'hunter';
    enemies.push({
      id: `e${i}`,
      ...pos,
      home: { ...pos },
      hp: 65 + index * 7,
      maxHp: 65 + index * 7,
      role,
      shape: index === 13 ? 'drone' : LEVELS[index].shape,
      state: 'patrol',
      a: random() * Math.PI * 2,
      cooldown: random() * 2,
      think: random(),
      speed: 0.75 + index * 0.025,
      attackRange: role === 'hunter' ? 1.05 : 5,
      goal: null,
      alert: 0,
      hit: 0,
      dead: false,
      death: 0,
    });
  }
  if (index === 13)
    enemies.push({
      id: 'eddie',
      x: 18.5,
      y: 18.5,
      home: { x: 18.5, y: 18.5 },
      hp: 1450,
      maxHp: 1450,
      role: 'boss',
      shape: 'eddie',
      state: 'patrol',
      a: 0,
      cooldown: 2,
      think: 0,
      speed: 1.05,
      attackRange: 6,
      alert: 100,
      hit: 0,
      dead: false,
      death: 0,
      teleport: 10,
    });
  return {
    index,
    size,
    cells,
    spawn,
    portal,
    pickups,
    enemies,
    seen: Array.from({ length: size }, () => Array(size).fill(false)),
    elapsed: 0,
  };
}
export function isWall(world, x, y) {
  return world.cells[Math.floor(y)]?.[Math.floor(x)] !== 0;
}
export function clearLine(world, x, y, tx, ty) {
  const d = Math.hypot(tx - x, ty - y),
    n = Math.ceil(d * 12);
  for (let i = 1; i <= n; i++)
    if (isWall(world, x + ((tx - x) * i) / n, y + ((ty - y) * i) / n)) return false;
  return true;
}
export function distanceField(cells, x, y) {
  const n = cells.length,
    d = Array.from({ length: n }, () => Array(n).fill(Infinity));
  x = Math.floor(x);
  y = Math.floor(y);
  if (cells[y]?.[x] !== 0) return d;
  const q = [[x, y]];
  d[y][x] = 0;
  for (let i = 0; i < q.length; i++) {
    const [cx, cy] = q[i];
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = cx + dx,
        ny = cy + dy;
      if (cells[ny]?.[nx] === 0 && d[ny][nx] === Infinity) {
        d[ny][nx] = d[cy][cx] + 1;
        q.push([nx, ny]);
      }
    }
  }
  return d;
}
export function moveCircle(world, actor, dx, dy, r = 0.2) {
  const free = (x, y) =>
    !isWall(world, x - r, y - r) &&
    !isWall(world, x + r, y - r) &&
    !isWall(world, x - r, y + r) &&
    !isWall(world, x + r, y + r);
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.12));
  for (let i = 0; i < steps; i++) {
    if (free(actor.x + dx / steps, actor.y)) actor.x += dx / steps;
    if (free(actor.x, actor.y + dy / steps)) actor.y += dy / steps;
  }
}
export function angleDifference(a, b) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

// A shallow raised courtyard adds walkable ramps without changing the route graph.
// Old snapshots receive the same terrain as newly generated worlds.
export function groundHeight(world, x, y) {
  if ([4, 5, 6, 13].includes(world.index)) return 0;
  return Math.max(
    0,
    Math.min(0.32, (x - 8) * 0.16, (14 - x) * 0.16, (y - 2) * 0.16, (8 - y) * 0.16),
  );
}

export function wallHeight(world, x, y) {
  if (!isWall(world, x, y)) return 0;
  // Collision uses the same height the environment renders for each theme.
  return THEMES[world.index]?.wall || 1.6;
}

export function clearLine3D(world, x, y, z, tx, ty, tz) {
  const count = Math.max(1, Math.ceil(Math.hypot(tx - x, ty - y, tz - z) * 16));
  for (let i = 1; i <= count; i++) {
    const f = i / count,
      sx = x + (tx - x) * f,
      sy = y + (ty - y) * f,
      sz = z + (tz - z) * f;
    const floor = groundHeight(world, sx, sy);
    if (sz < floor || (isWall(world, sx, sy) && sz < floor + wallHeight(world, sx, sy)))
      return false;
  }
  return true;
}
