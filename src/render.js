import { LEVELS, WEAPONS, KEY_COLORS } from './config.js';
import { generateLevel, rng } from './world.js';
const TAU = Math.PI * 2;
function poly(c, points, fill, stroke) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.stroke();
  }
}
export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.width = 720;
    this.height = 450;
    this.depth = new Float32Array(this.width);
    this.textures = new Map();
    this.sprites = new Map();
    this.preview = generateLevel(0);
    this.clock = 0;
    this.resize();
  }
  resize() {
    const ratio = window.innerHeight / window.innerWidth;
    this.width = Math.min(960, Math.max(640, Math.round(window.innerWidth * 0.65)));
    this.width -= this.width % 2;
    this.height = Math.round(this.width * ratio);
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.depth = new Float32Array(this.width);
  }
  texture(index) {
    if (this.textures.has(index)) return this.textures.get(index);
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'),
      l = LEVELS[index],
      random = rng(index + 91);
    x.fillStyle = l.colors[0];
    x.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y++) {
      for (let a = 0; a < 64; a++) {
        const v = random();
        x.fillStyle = v > 0.55 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.09)';
        x.fillRect(a, y, 1, 1);
      }
    }
    x.fillStyle = l.colors[1];
    if (index === 6 || index === 8 || index >= 10) {
      x.fillRect(0, 0, 64, 3);
      x.fillRect(0, 0, 3, 64);
      x.fillRect(0, 61, 64, 3);
      x.fillRect(61, 0, 3, 64);
      x.fillStyle = l.colors[2];
      x.fillRect(8, 12, 2, 16);
      x.fillRect(54, 36, 2, 16);
      x.fillStyle = 'rgba(0,0,0,.4)';
      x.fillRect(12, 34, 38, 3);
      for (let i = 0; i < 4; i++) x.fillRect(17 + i * 8, 41, 4, 12);
    } else {
      for (let y = 0; y < 64; y += 16) {
        x.fillRect(0, y, 64, 2);
        for (let a = y % 32 ? 16 : 0; a < 64; a += 32) x.fillRect(a, y, 2, 16);
      }
      if (index === 0) {
        x.fillStyle = 'rgba(26,57,29,.4)';
        for (let i = 0; i < 30; i++) x.fillRect(random() * 64, random() * 64, 3, 7);
      }
      if (index === 1) {
        x.strokeStyle = 'rgba(230,255,255,.3)';
        x.beginPath();
        x.moveTo(0, 58);
        x.lineTo(32, 8);
        x.lineTo(64, 33);
        x.stroke();
      }
    }
    this.textures.set(index, c);
    return c;
  }
  sprite(kind, index, frame = 0) {
    const key = `${kind}-${index}-${frame}`;
    if (this.sprites.has(key)) return this.sprites.get(key);
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d'),
      accent = LEVELS[index].colors[2],
      step = Math.sin((frame * Math.PI) / 2) * 5;
    if (kind === 'portal') {
      const g = x.createRadialGradient(64, 64, 4, 64, 64, 61);
      g.addColorStop(0, 'rgba(12,6,28,.8)');
      g.addColorStop(0.65, 'rgba(143,91,199,.25)');
      g.addColorStop(0.8, 'rgba(207,165,255,.9)');
      g.addColorStop(1, 'rgba(132,93,210,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 128, 128);
      x.strokeStyle = '#d4adff';
      x.lineWidth = 2;
      x.beginPath();
      x.ellipse(64, 64, 43, 55, 0, 0, TAU);
      x.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8 + frame * 0.18;
        x.fillStyle = '#e9d8ff';
        x.fillRect(64 + Math.cos(a) * 42, 64 + Math.sin(a) * 54, 3, 3);
      }
    } else if (kind.startsWith('pickup:')) {
      const type = kind.split(':')[1],
        color = type.startsWith('key')
          ? KEY_COLORS[+type.slice(-1)]
          : {
              health: '#a3edbc',
              ammo: '#e0c69c',
              map: '#82e2ec',
              weapon: '#d9b6ff',
              shield: '#82b5ef',
              freeze: '#b7efff',
              bomb: '#ffb788',
              life: '#b9f09b',
            }[type] || '#ddd';
      x.shadowColor = color;
      x.shadowBlur = 14;
      poly(
        x,
        [
          [64, 18],
          [88, 44],
          [85, 83],
          [64, 105],
          [43, 83],
          [40, 44],
        ],
        '#253333',
        color,
      );
      x.shadowBlur = 0;
      poly(
        x,
        [
          [64, 28],
          [78, 47],
          [77, 78],
          [64, 93],
          [51, 78],
          [50, 47],
        ],
        color,
      );
      x.fillStyle = '#173033';
      x.font = 'bold 31px monospace';
      x.textAlign = 'center';
      x.fillText(
        type.startsWith('key')
          ? '◆'
          : {
              health: '+',
              ammo: '≡',
              map: 'M',
              weapon: 'W',
              shield: 'F',
              freeze: 'T',
              bomb: 'G',
              life: 'V',
            }[type] || '•',
        64,
        73,
      );
      x.fillStyle = '#d7f2da';
      x.fillRect(54, 104, 20, 3);
    } else if (kind === 'orb') {
      const g = x.createRadialGradient(64, 64, 0, 64, 64, 45);
      g.addColorStop(0, '#fff0d2');
      g.addColorStop(0.2, '#ffb39e');
      g.addColorStop(0.45, '#e16d79');
      g.addColorStop(1, 'rgba(255,90,110,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 128, 128);
    } else {
      x.fillStyle = 'rgba(0,0,0,.35)';
      x.beginPath();
      x.ellipse(64, 118, 35, 7, 0, 0, TAU);
      x.fill();
      const boss = kind === 'eddie',
        crawler = kind === 'crawler',
        drone = kind === 'drone',
        raptor = kind === 'raptor';
      const body = boss
        ? '#887482'
        : kind === 'brute'
          ? '#829fa6'
          : raptor
            ? '#83905c'
            : kind === 'guardian'
              ? '#958b71'
              : drone
                ? '#687c8a'
                : '#7b8f88';
      if (drone) {
        poly(
          x,
          [
            [15, 55],
            [42, 43],
            [64, 24],
            [86, 43],
            [113, 55],
            [91, 81],
            [64, 94],
            [37, 81],
          ],
          body,
          '#293a44',
        );
        poly(
          x,
          [
            [37, 52],
            [64, 35],
            [91, 52],
            [80, 72],
            [48, 72],
          ],
          '#23313f',
          accent,
        );
        x.fillStyle = '#ffb59d';
        x.fillRect(49, 56, 30, 5);
        x.fillStyle = accent;
        x.fillRect(23, 78 + step, 10, 7);
        x.fillRect(95, 78 - step, 10, 7);
      } else {
        const top = crawler ? 56 : 38;
        poly(
          x,
          [
            [44, 78],
            [60, 80],
            [57, 109 + step],
            [35, 118],
            [28, 114],
            [43, 102 + step],
          ],
          '#3e5156',
          accent,
        );
        poly(
          x,
          [
            [68, 80],
            [83, 78],
            [86, 103 - step],
            [101, 115],
            [92, 119],
            [72, 110 - step],
          ],
          '#405157',
          accent,
        );
        poly(
          x,
          [
            [40, top],
            [88, top],
            [92, 77],
            [77, 94],
            [51, 94],
            [35, 77],
          ],
          body,
          '#25343c',
        );
        poly(
          x,
          [
            [40, top + 3],
            [28, top + 10],
            [18, 86 + step],
            [30, 91 + step],
            [46, 58],
          ],
          body,
          '#26363b',
        );
        poly(
          x,
          [
            [87, top + 3],
            [102, top + 11],
            [112, 88 - step],
            [98, 93 - step],
            [81, 59],
          ],
          body,
          '#26363b',
        );
        x.fillStyle = accent;
        x.fillRect(45, top + 11, 38, 4);
        x.fillStyle = '#293540';
        x.fillRect(50, top + 21, 29, 13);
        poly(
          x,
          [
            [43, 20],
            [55, 10],
            [79, 12],
            [89, 27],
            [83, 45],
            [65, 53],
            [47, 43],
          ],
          body,
          '#29333c',
        );
        if (boss) {
          poly(
            x,
            [
              [46, 25],
              [28, 5],
              [50, 12],
            ],
            '#e5d2b5',
          );
          poly(
            x,
            [
              [82, 25],
              [102, 4],
              [81, 13],
            ],
            '#e5d2b5',
          );
          x.fillStyle = '#171e29';
          x.fillRect(48, 27, 35, 15);
          x.fillStyle = '#f5d6be';
          for (let i = 0; i < 5; i++) x.fillRect(51 + i * 6, 40, 3, 7);
        }
        if (raptor) {
          poly(
            x,
            [
              [47, 25],
              [27, 31],
              [39, 42],
              [66, 45],
              [72, 28],
            ],
            body,
            '#28392c',
          );
          poly(
            x,
            [
              [91, 71],
              [126, 93],
              [93, 86],
            ],
            body,
          );
        }
        x.fillStyle = '#ffb091';
        x.shadowBlur = 8;
        x.shadowColor = '#ff684a';
        x.fillRect(48, 28, 11, 4);
        x.fillRect(70, 28, 11, 4);
        x.shadowBlur = 0;
        x.fillStyle = '#d6c8ac';
        poly(
          x,
          [
            [18, 82 + step],
            [12, 100 + step],
            [22, 91 + step],
            [26, 104 + step],
            [30, 87 + step],
          ],
          '#d6c8ac',
        );
        poly(
          x,
          [
            [102, 85 - step],
            [100, 104 - step],
            [107, 93 - step],
            [116, 100 - step],
            [112, 84 - step],
          ],
          '#d6c8ac',
        );
      }
    }
    this.sprites.set(key, c);
    return c;
  }
  render(game, dt) {
    this.clock += dt;
    const live = game.world && game.state !== 'menu',
      w = live ? game.world : this.preview,
      p = live
        ? game.player
        : { x: 3.5, y: 3.5, a: 0.5 + Math.sin(this.clock * 0.08) * 0.4, pitch: 0, z: 0, weapon: 0 };
    const index = w.index,
      l = LEVELS[index],
      c = this.ctx,
      W = this.width,
      H = this.height,
      fov = ((game.settings.fov || 70) * Math.PI) / 180,
      plane = Math.tan(fov / 2),
      horizon = H * 0.48 + (p.pitch || 0) * H + (p.z || 0) * H * 0.16;
    const sky = c.createLinearGradient(0, 0, 0, H * 0.65);
    sky.addColorStop(0, l.sky[0]);
    sky.addColorStop(1, l.sky[1]);
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);
    const random = rng(77);
    c.fillStyle = 'rgba(239,231,205,.5)';
    for (let i = 0; i < 65; i++) {
      const sx = (((random() * W - p.a * 80) % W) + W) % W,
        sy = random() * Math.max(0, horizon - 40);
      c.fillRect(sx, sy, 1, 1);
    }
    c.fillStyle = index >= 5 ? '#dfdaca' : '#d8ba86';
    c.globalAlpha = 0.6;
    c.beginPath();
    c.arc(W * 0.76 + Math.sin(p.a) * 80, horizon * 0.32, Math.min(W * 0.035, 24), 0, TAU);
    c.fill();
    c.globalAlpha = 1;
    c.fillStyle = l.floor;
    c.fillRect(0, horizon, W, H - horizon);
    for (let y = Math.max(0, Math.floor(horizon)); y < H; y += 3) {
      c.fillStyle = `rgba(0,0,0,${Math.max(0, 0.52 - ((y - horizon) / H) * 0.6)})`;
      c.fillRect(0, y, W, 3);
    }
    const texture = this.texture(index),
      dirX = Math.cos(p.a),
      dirY = Math.sin(p.a),
      planeX = -dirY * plane,
      planeY = dirX * plane;
    for (let x = 0; x < W; x += 2) {
      const camera = (2 * x) / W - 1,
        rx = dirX + planeX * camera,
        ry = dirY + planeY * camera;
      let mx = Math.floor(p.x),
        my = Math.floor(p.y);
      const ddx = Math.abs(1 / rx),
        ddy = Math.abs(1 / ry),
        sx = rx < 0 ? -1 : 1,
        sy = ry < 0 ? -1 : 1;
      let sdx = (rx < 0 ? p.x - mx : mx + 1 - p.x) * ddx,
        sdy = (ry < 0 ? p.y - my : my + 1 - p.y) * ddy,
        side = 0,
        count = 0;
      while (count++ < 90) {
        if (sdx < sdy) {
          sdx += ddx;
          mx += sx;
          side = 0;
        } else {
          sdy += ddy;
          my += sy;
          side = 1;
        }
        if (w.cells[my]?.[mx] !== 0) break;
      }
      const dist = Math.max(0.05, side ? sdy - ddy : sdx - ddx),
        height = H / dist,
        top = horizon - height * 0.5;
      this.depth[x] = this.depth[x + 1] = dist;
      let wall = side ? p.x + dist * rx : p.y + dist * ry;
      wall -= Math.floor(wall);
      c.drawImage(texture, Math.floor(wall * 63), 0, 1, 64, x, top, 2, height);
      c.fillStyle = `rgba(6,10,17,${Math.min(0.89, dist * 0.043 + (side ? 0.13 : 0))})`;
      c.fillRect(x, top, 2, height);
    }
    const objects = [];
    objects.push({ ...w.portal, kind: 'portal', scale: 1.1 });
    for (const i of w.pickups)
      if (!i.taken)
        objects.push({
          ...i,
          kind: `pickup:${i.type === 'key' ? 'key' + i.key : i.type}`,
          scale: 0.42,
          bob: true,
        });
    for (const e of w.enemies)
      if (!e.dead || e.death > 0)
        objects.push({ ...e, kind: e.shape, scale: e.role === 'boss' ? 1.5 : 1, enemy: true });
    for (const b of game.projectiles || []) objects.push({ ...b, kind: 'orb', scale: 0.22 });
    for (const b of game.particles || [])
      if (b.life > 0) {
        b.life -= dt;
        objects.push({ ...b, kind: 'orb', scale: 0.8 });
      }
    const inv = 1 / (planeX * dirY - dirX * planeY);
    objects.sort((a, b) => Math.hypot(b.x - p.x, b.y - p.y) - Math.hypot(a.x - p.x, a.y - p.y));
    for (const o of objects) {
      const dx = o.x - p.x,
        dy = o.y - p.y,
        tx = inv * (dirY * dx - dirX * dy),
        ty = inv * (-planeY * dx + planeX * dy);
      if (ty <= 0.15) continue;
      const center = (W / 2) * (1 + tx / ty),
        size = Math.min(H * 3, (H / ty) * o.scale),
        frame = game.settings.reducedMotion ? 0 : Math.floor(this.clock * (o.enemy ? 5 : 3)) % 4,
        sprite = this.sprite(o.kind, index, frame),
        dead = o.dead ? Math.max(0.1, o.death) : 1,
        height = o.dead ? size * 0.25 : size,
        top =
          horizon +
          H / (2 * ty) -
          height +
          (o.bob && !game.settings.reducedMotion ? Math.sin(this.clock * 3 + o.x) * 3 : 0);
      c.globalAlpha = dead;
      for (
        let xx = Math.max(0, Math.floor(center - size / 2));
        xx < Math.min(W, center + size / 2);
        xx += 2
      ) {
        if (ty < this.depth[xx]) {
          c.drawImage(
            sprite,
            Math.max(0, Math.min(127, Math.floor(((xx - center + size / 2) / size) * 128))),
            0,
            1,
            128,
            xx,
            top,
            2,
            height,
          );
          if (o.hit > 0) {
            c.fillStyle = 'rgba(255,220,160,.2)';
            c.fillRect(xx, top, 2, height);
          }
        }
      }
      c.globalAlpha = 1;
    }
    if (live) {
      this.weapon(game);
      if (game.damageFlash > 0) {
        c.fillStyle = `rgba(187,48,34,${game.damageFlash * 0.9})`;
        c.fillRect(0, 0, W, H);
      }
      if (p.shield > 0) {
        c.strokeStyle = 'rgba(126,208,239,.5)';
        c.lineWidth = 7;
        c.strokeRect(4, 4, W - 8, H - 8);
      }
      if (p.freeze > 0) {
        c.fillStyle = 'rgba(100,183,236,.08)';
        c.fillRect(0, 0, W, H);
      }
    }
    const vignette = c.createRadialGradient(W / 2, H / 2, H * 0.15, W / 2, H / 2, W * 0.65);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,.65)');
    c.fillStyle = vignette;
    c.fillRect(0, 0, W, H);
  }
  weapon(game) {
    const c = this.ctx,
      W = this.width,
      H = this.height,
      p = game.player,
      w = WEAPONS[p.weapon],
      motion = game.settings.reducedMotion ? 0 : Math.sin(this.clock * 6) * 2,
      recoil = game.shotFlash * 100,
      x = W * 0.64,
      y = H * 0.85 + motion + recoil,
      scale = H / 450;
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    poly(
      c,
      [
        [-65, 160],
        [-48, 39],
        [-23, -24],
        [25, -24],
        [55, 41],
        [95, 160],
      ],
      '#26333c',
      '#738185',
    );
    poly(
      c,
      [
        [-43, 120],
        [-35, 26],
        [-17, -7],
        [18, -7],
        [36, 26],
        [48, 120],
      ],
      '#47555a',
    );
    poly(
      c,
      [
        [-18, -15],
        [-14, -75],
        [14, -75],
        [18, -15],
      ],
      '#20282d',
      '#b1aaa0',
    );
    c.fillStyle = '#101a21';
    c.fillRect(-11, -73, 22, 24);
    c.fillStyle = w.color;
    c.fillRect(-6, -65, 12, 7);
    c.fillRect(-32, 39, 7, 38);
    c.fillRect(26, 39, 7, 38);
    c.fillStyle = '#1a252b';
    c.fillRect(-19, 23, 38, 30);
    c.fillStyle = w.color;
    c.fillRect(-12, 32, 24, 4);
    c.fillStyle = '#8b785b';
    c.fillRect(-34, 96, 68, 11);
    for (let i = 0; i < 3; i++) {
      c.fillStyle = '#17242c';
      c.fillRect(-18, 61 + i * 8, 36, 3);
    }
    if (game.shotFlash > 0) {
      c.globalAlpha = game.shotFlash * 8;
      c.fillStyle = w.color;
      poly(
        c,
        [
          [-25, -75],
          [-10, -91],
          [-32, -113],
          [-6, -103],
          [0, -139],
          [10, -104],
          [35, -121],
          [19, -91],
          [27, -75],
        ],
        w.color,
      );
      c.globalAlpha = 1;
    }
    c.restore();
    if (game.beam) {
      c.strokeStyle = game.beam.color;
      c.globalAlpha = 0.6;
      c.lineWidth = p.weapon === 5 ? 4 : 1.5;
      c.beginPath();
      c.moveTo(x, y - 80 * scale);
      c.lineTo(W / 2, H / 2);
      c.stroke();
      c.globalAlpha = 1;
    }
  }
  map(canvas, game, full = false) {
    const c = canvas.getContext('2d'),
      w = game.world,
      p = game.player;
    if (!w) return;
    const size = full ? 460 : 150;
    canvas.width = canvas.height = size;
    const unit = size / w.size;
    c.fillStyle = 'rgba(9,19,24,.9)';
    c.fillRect(0, 0, size, size);
    for (let y = 0; y < w.size; y++)
      for (let x = 0; x < w.size; x++) {
        if (!full && !w.seen[y][x]) continue;
        c.fillStyle = w.cells[y][x] ? '#56726f' : '#15292e';
        c.fillRect(x * unit, y * unit, unit - 0.5, unit - 0.5);
      }
    for (const i of w.pickups)
      if (!i.taken && (full || w.seen[Math.floor(i.y)]?.[Math.floor(i.x)])) {
        c.fillStyle =
          i.type === 'key'
            ? KEY_COLORS[i.key]
            : i.type === 'map'
              ? '#77e4ed'
              : i.type === 'health'
                ? '#86bf9d'
                : '#c4b292';
        c.fillRect(i.x * unit - 2, i.y * unit - 2, 4, 4);
      }
    c.strokeStyle = '#cfabf8';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(w.portal.x * unit, w.portal.y * unit, full ? 6 : 3, 0, TAU);
    c.stroke();
    for (const e of w.enemies)
      if (!e.dead && (full || Math.hypot(e.x - p.x, e.y - p.y) < 5)) {
        c.fillStyle = e.role === 'boss' ? '#ffb1ef' : '#f08974';
        c.beginPath();
        c.arc(e.x * unit, e.y * unit, full ? 3 : 1.8, 0, TAU);
        c.fill();
      }
    c.save();
    c.translate(p.x * unit, p.y * unit);
    c.rotate(p.a);
    poly(
      c,
      [
        [full ? 7 : 4, 0],
        [-4, -4],
        [-2, 0],
        [-4, 4],
      ],
      '#f3dfb4',
    );
    c.restore();
  }
}
