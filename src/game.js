import { LEVELS, WEAPONS, CAMPAIGN_SECONDS, DIFFICULTY } from './config.js';
import {
  generateLevel,
  moveCircle,
  clearLine,
  distanceField,
  angleDifference,
  isWall,
  rng,
  groundHeight,
  wallHeight,
  clearLine3D,
} from './world.js';

export class Game {
  constructor(storage, audio) {
    this.storage = storage;
    this.audio = audio;
    this.settings = storage.settings();
    this.audio.settings = this.settings;
    this.state = 'menu';
    this.listeners = [];
    this.events = [];
    this.projectiles = [];
    this.particles = [];
    this.time = 0;
    this.autosave = 0;
    this.rng = rng(1997);
    this.mapOpen = false;
    this.radar = true;
    this.damageFlash = 0;
    this.shotFlash = 0;
    this.beam = null;
    this.onChange = () => {};
  }
  emit(type, data = {}) {
    this.eventSequence = (this.eventSequence || 0) + 1;
    this.events.push({ type, sequence: this.eventSequence, ...data });
    if (this.events.length > 30) this.events.shift();
    this.onChange(type, data);
  }
  notify(text) {
    this.emit('notice', { text });
  }
  newGame() {
    this.remaining = CAMPAIGN_SECONDS;
    this.score = 0;
    this.kills = 0;
    this.pods = 0;
    this.levelIndex = 0;
    this.unlocked = 0;
    this.lives = 3;
    this.visited = [];
    this.difficulty = this.settings.difficulty;
    this.abilities = { shield: 1, freeze: 1, bomb: 1, life: 0 };
    this.player = {
      hp: 100,
      x: 2.5,
      y: 2.5,
      a: 0,
      pitch: 0,
      z: 0,
      vz: 0,
      weapon: 0,
      ammo: WEAPONS.map((w) => w.ammo),
      owned: [true, true, true, false, false, true],
      keys: [false, false, false],
      map: false,
      cooldown: 0,
      shield: 0,
      freeze: 0,
    };
    this.enterLevel(0);
  }
  enterLevel(index) {
    this.levelIndex = index;
    this.world = generateLevel(index);
    const scale = DIFFICULTY[this.difficulty].health;
    for (const e of this.world.enemies) {
      e.hp = Math.round(e.hp * scale);
      e.maxHp = e.hp;
    }
    Object.assign(this.player, this.world.spawn, {
      keys: [false, false, false],
      map: false,
      pitch: 0,
      z: 0,
      vz: 0,
      cooldown: 0,
    });
    this.player.hp = Math.min(100, this.player.hp + 25);
    for (let i = 0; i < 6; i++)
      if (this.player.owned[i])
        this.player.ammo[i] = Math.min(
          WEAPONS[i].max,
          Math.max(this.player.ammo[i], i === 2 || i === 4 ? 4 : 40),
        );
    this.projectiles = [];
    this.particles = [];
    this.beam = null;
    this.field = null;
    this.navTimer = 0;
    this.mapOpen = false;
    this.damageFlash = 0;
    this.shotFlash = 0;
    this.state = 'playing';
    this.autosave = 0;
    this.reveal();
    this.storage.save(this);
    this.emit('state');
    this.notify(
      index === 13
        ? 'Hyperspace — find Eddie and close the fracture.'
        : `${LEVELS[index].name} — recover three key pods, then find the rift.`,
    );
  }
  continueGame() {
    const s = this.storage.load();
    if (!s) {
      this.notify('No valid campaign save found.');
      return false;
    }
    for (const k of [
      'world',
      'player',
      'remaining',
      'score',
      'kills',
      'pods',
      'levelIndex',
      'unlocked',
      'lives',
      'abilities',
      'visited',
      'difficulty',
    ])
      this[k] = structuredClone(s[k]);
    this.player.z = 0;
    this.player.vz = 0;
    this.field = null;
    this.navTimer = 0;
    this.projectiles = [];
    this.particles = [];
    this.mapOpen = false;
    this.state = s.mode === 'complete' ? 'complete' : s.mode === 'dead' ? 'dead' : 'playing';
    this.autosave = 0;
    this.emit('state');
    return true;
  }
  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.storage.save(this);
    this.emit('state');
  }
  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.emit('state');
  }
  toMenu() {
    if (['playing', 'paused'].includes(this.state)) this.storage.save(this);
    this.state = 'menu';
    this.emit('state');
  }
  setWeapon(i) {
    if (this.state !== 'playing' || !this.player.owned[i]) return;
    this.player.weapon = i;
    this.emit('weapon');
  }
  cycleWeapon(dir = 1) {
    for (let i = 1; i <= 6; i++) {
      const n = (this.player.weapon + i * dir + 12) % 6;
      if (this.player.owned[n] && this.player.ammo[n] > 0) {
        this.setWeapon(n);
        break;
      }
    }
  }
  toggleMap() {
    if (!this.player?.map) {
      this.notify('Find the cyan map pod first.');
      return;
    }
    this.mapOpen = !this.mapOpen;
  }
  jump() {
    if (this.state === 'playing' && this.player.z <= 0) this.player.vz = 3.3;
  }
  useAbility(type) {
    if (this.state !== 'playing') return false;
    if (!(this.abilities[type] > 0)) {
      this.notify(`No ${type} pod available.`);
      return false;
    }
    this.abilities[type]--;
    if (type === 'shield') {
      this.player.shield = 15;
      this.notify('Force field active for 15 seconds.');
    }
    if (type === 'freeze') {
      this.player.freeze = 8;
      this.notify('Time freeze active for 8 seconds.');
    }
    if (type === 'bomb') {
      for (const e of this.world.enemies)
        if (!e.dead && Math.hypot(e.x - this.player.x, e.y - this.player.y) < 9)
          this.damageEnemy(e, e.role === 'boss' ? 220 : 180);
      this.audio.play('missile');
      this.notify('Smart bomb detonated.');
    }
    if (type === 'life') {
      this.player.hp = 100;
      this.notify('Life force restored your health.');
    }
    return true;
  }
  shoot() {
    if (this.state !== 'playing' || this.player.cooldown > 0) return false;
    const p = this.player,
      w = WEAPONS[p.weapon];
    if (!p.ammo[p.weapon]) {
      p.cooldown = 0.25;
      this.audio.play('empty');
      this.notify('Weapon empty — switch weapons or find ammunition.');
      return false;
    }
    p.ammo[p.weapon]--;
    p.cooldown = w.cooldown;
    this.shotFlash = 0.11;
    this.audio.play(w.id);
    const eye = groundHeight(this.world, p.x, p.y) + 0.72 + p.z;
    const targets = this.world.enemies
      .filter((e) => !e.dead)
      .map((e) => {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        const height = e.role === 'boss' ? 1.9 : e.shape === 'crawler' ? 0.85 : 1.15;
        const floor = groundHeight(this.world, e.x, e.y);
        const rayZ = eye + Math.tan(p.pitch || 0) * d;
        return {
          e,
          d,
          height,
          rayZ,
          floor,
          ang: Math.abs(angleDifference(Math.atan2(e.y - p.y, e.x - p.x), p.a)),
        };
      })
      .filter(
        (t) =>
          t.ang < Math.atan2(t.e.role === 'boss' ? 0.45 : 0.26, t.d) + 0.012 &&
          t.rayZ > t.floor + 0.06 &&
          t.rayZ < t.floor + t.height &&
          clearLine3D(this.world, p.x, p.y, eye, t.e.x, t.e.y, t.rayZ),
      )
      .sort((a, b) => a.d - b.d);
    if (['hitscan', 'pierce', 'tractor'].includes(w.kind)) {
      const hit = targets.filter((t) => w.kind !== 'tractor' || t.d < 6);
      for (const t of w.kind === 'pierce' ? hit : hit.slice(0, 1)) {
        this.damageEnemy(t.e, w.damage);
        this.emit('impact', { x: t.e.x, y: t.e.y, z: t.rayZ, color: w.color });
        if (w.kind === 'tractor') {
          const a = Math.atan2(p.y - t.e.y, p.x - t.e.x);
          moveCircle(this.world, t.e, Math.cos(a) * 0.25, Math.sin(a) * 0.25);
          p.hp = Math.min(100, p.hp + 1);
        }
      }
      this.beam = { time: 0.1, color: w.color };
    } else {
      const target =
        w.kind === 'guided'
          ? targets[0]?.e ||
            this.world.enemies
              .filter((e) => !e.dead && clearLine(this.world, p.x, p.y, e.x, e.y))
              .sort(
                (a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
              )[0]
          : null;
      this.projectiles.push({
        x: p.x + Math.cos(p.a) * 0.3,
        y: p.y + Math.sin(p.a) * 0.3,
        z: eye - 0.04,
        a: p.a,
        pitch: p.pitch || 0,
        speed: w.speed,
        damage: w.damage,
        kind: w.kind,
        color: w.color,
        targetId: target?.id,
        owner: 'player',
        life: 5,
      });
    }
    return true;
  }
  damageEnemy(e, damage) {
    if (e.dead) return;
    e.hp -= damage;
    e.hit = 0.18;
    e.alert = 12;
    e.targetPlayer = true;
    this.emit('hit');
    this.emit('impact', {
      x: e.x,
      y: e.y,
      z: groundHeight(this.world, e.x, e.y) + 0.6,
      color: '#eab799',
    });
    if (e.hp <= 0) {
      e.hp = 0;
      e.dead = true;
      e.death = 0.9;
      this.kills++;
      this.score += e.role === 'boss' ? 5000 : 100 + this.levelIndex * 10;
      this.audio.play('kill');
      if (e.role === 'boss') this.finish(true);
      else if (this.rng() < 0.25)
        this.world.pickups.push({ id: `drop${e.id}`, type: 'ammo', x: e.x, y: e.y });
    }
  }
  damagePlayer(amount) {
    if (this.state !== 'playing') return;
    if (this.player.shield > 0) amount *= 0.2;
    amount *= DIFFICULTY[this.difficulty].damage;
    this.player.hp = Math.max(0, this.player.hp - amount);
    this.damageFlash = 0.35;
    this.audio.play('damage');
    if (this.player.hp <= 0) {
      this.lives--;
      this.mapOpen = false;
      if (this.lives <= 0) this.finish(false, 'Your last life was lost.');
      else {
        this.state = 'dead';
        this.storage.save(this);
        this.emit('state');
      }
    }
  }
  respawn() {
    if (this.state !== 'dead') return;
    this.remaining = Math.max(0, this.remaining - 30);
    if (!this.remaining) {
      this.finish(false, 'The clock ran out.');
      return;
    }
    this.player.hp = 100;
    this.enterLevel(this.levelIndex);
    this.notify('Timeline restored. A life and 30 seconds were lost.');
  }
  interact() {
    if (this.state !== 'playing') return;
    if (this.levelIndex === 13) {
      this.notify('Defeat Eddie to close the fracture.');
      return;
    }
    const d = Math.hypot(this.player.x - this.world.portal.x, this.player.y - this.world.portal.y);
    if (d > 1.5) {
      this.notify('Move closer to the violet rift to travel.');
      return;
    }
    if (!this.player.keys.every(Boolean)) {
      this.notify('The rift requires all three key pods.');
      return;
    }
    this.completeLevel();
  }
  completeLevel() {
    if (this.state !== 'playing' || !this.player.keys.every(Boolean) || this.levelIndex === 13)
      return false;
    this.score += 500 + Math.max(0, Math.floor(240 - this.world.elapsed));
    this.visited = [...new Set([...this.visited, this.levelIndex])];
    this.unlocked = Math.max(this.unlocked, this.levelIndex + 1);
    this.state = 'complete';
    this.storage.save(this);
    this.audio.play('portal');
    this.emit('state');
    return true;
  }
  nextLevel() {
    if (this.state === 'complete' && this.levelIndex < 13) this.enterLevel(this.levelIndex + 1);
  }
  finish(won, reason = 'The clock ran out.') {
    if (['victory', 'gameover'].includes(this.state)) return;
    this.state = won ? 'victory' : 'gameover';
    this.reason = reason;
    if (won) this.score += Math.floor(this.remaining) * 2;
    this.storage.record({
      won,
      score: this.score,
      time: Math.round(CAMPAIGN_SECONDS - this.remaining),
      level: this.levelIndex,
      date: new Date().toISOString(),
      difficulty: this.difficulty,
    });
    this.storage.clearSave();
    this.emit('state');
  }
  reveal() {
    const p = this.player;
    for (let y = Math.floor(p.y) - 4; y <= p.y + 4; y++)
      for (let x = Math.floor(p.x) - 4; x <= p.x + 4; x++)
        if (this.world.seen[y]?.[x] !== undefined && Math.hypot(x - p.x, y - p.y) < 4)
          this.world.seen[y][x] = true;
  }
  pickup(item) {
    const p = this.player;
    switch (item.type) {
      case 'key':
        p.keys[item.key] = true;
        this.pods++;
        this.score += 200;
        this.notify(
          `${['Amber', 'Jade', 'Azure'][item.key]} key pod recovered. ${p.keys.filter(Boolean).length}/3 rift seals released.`,
        );
        break;
      case 'map':
        p.map = true;
        this.pods++;
        this.score += 50;
        this.notify('Cartography pod recovered. Press M for the full map.');
        break;
      case 'health':
        p.hp = Math.min(100, p.hp + 35);
        this.notify('Health restored +35');
        break;
      case 'ammo':
        for (let i = 0; i < 6; i++)
          if (p.owned[i])
            p.ammo[i] = Math.min(WEAPONS[i].max, p.ammo[i] + (i === 2 || i === 4 ? 3 : 35));
        this.score += 15;
        this.notify('Ammunition recovered');
        break;
      case 'weapon':
        p.owned[item.weapon] = true;
        p.ammo[item.weapon] = Math.min(
          WEAPONS[item.weapon].max,
          p.ammo[item.weapon] + (item.weapon === 4 ? 8 : 70),
        );
        p.weapon = item.weapon;
        this.pods++;
        this.notify(`${WEAPONS[item.weapon].name} unlocked`);
        break;
      case 'shield':
      case 'freeze':
      case 'bomb':
      case 'life':
        this.abilities[item.type]++;
        this.pods++;
        this.notify(
          `${{ shield: 'Force field · F', freeze: 'Time freeze · T', bomb: 'Smart bomb · G', life: 'Life force · V' }[item.type]} pod recovered`,
        );
        break;
    }
    item.taken = true;
    this.emit('collected', { x: item.x, y: item.y });
    this.audio.play('pickup');
  }
  update(dt, input = {}) {
    if (this.state !== 'playing') return;
    dt = Math.min(dt, 0.05);
    this.time += dt;
    this.world.elapsed += dt;
    this.remaining = Math.max(0, this.remaining - dt);
    if (!this.remaining) {
      this.finish(false);
      return;
    }
    const p = this.player;
    p.cooldown = Math.max(0, p.cooldown - dt);
    p.shield = Math.max(0, p.shield - dt);
    p.freeze = Math.max(0, p.freeze - dt);
    this.damageFlash = Math.max(0, this.damageFlash - dt);
    this.shotFlash = Math.max(0, this.shotFlash - dt);
    if (this.beam) {
      this.beam.time -= dt;
      if (this.beam.time <= 0) this.beam = null;
    }
    p.a += (input.turn || 0) * dt * 2.1;
    p.pitch = Math.max(-1.2, Math.min(1.2, p.pitch + (input.look || 0) * dt * 0.7));
    let f = input.forward || 0,
      s = input.strafe || 0,
      len = Math.hypot(f, s);
    if (len > 1) {
      f /= len;
      s /= len;
    }
    const speed = (input.sprint ? 3.65 : 2.55) * (this.levelIndex === 5 ? 0.85 : 1);
    moveCircle(
      this.world,
      p,
      (Math.cos(p.a) * f - Math.sin(p.a) * s) * speed * dt,
      (Math.sin(p.a) * f + Math.cos(p.a) * s) * speed * dt,
      0.2,
    );
    p.vz -= (this.levelIndex === 5 ? 4.5 : 9) * dt;
    p.z = Math.max(0, p.z + p.vz * dt);
    if (p.z === 0) p.vz = 0;
    if (input.fire && !this.mapOpen) this.shoot();
    for (const item of this.world.pickups)
      if (
        !item.taken &&
        Math.hypot(p.x - item.x, p.y - item.y) < 0.48 &&
        (item.type !== 'health' || p.hp < 100)
      )
        this.pickup(item);
    for (const particle of this.particles) particle.life -= dt;
    this.particles = this.particles.filter((p) => p.life > 0);
    this.reveal();
    this.navTimer = (this.navTimer || 0) - dt;
    if (this.navTimer <= 0) {
      this.navTimer = 0.4;
      this.field = distanceField(this.world.cells, p.x, p.y);
    }
    if (p.freeze <= 0)
      for (const e of this.world.enemies) {
        this.updateEnemy(e, dt);
        if (this.state !== 'playing') break;
      }
    if (this.state !== 'playing') return;
    this.updateProjectiles(dt);
    this.autosave += dt;
    if (this.autosave > 8) {
      this.autosave = 0;
      this.storage.save(this);
    }
    this.audio.update(dt, true);
  }
  updateEnemy(e, dt) {
    if (e.dead) {
      e.death = Math.max(0, e.death - dt);
      return;
    }
    e.hit = Math.max(0, e.hit - dt);
    e.cooldown -= dt;
    e.think -= dt;
    e.alert = Math.max(0, e.alert - dt);
    const p = this.player,
      dist = Math.hypot(p.x - e.x, p.y - e.y),
      angle = Math.atan2(p.y - e.y, p.x - e.x),
      visible = dist < 10 && clearLine(this.world, e.x, e.y, p.x, p.y);
    if (visible && (Math.abs(angleDifference(angle, e.a)) < 1.3 || dist < 2.5)) e.alert = 10;
    if (e.role === 'boss') {
      e.alert = 100;
      e.teleport -= dt;
      if (e.teleport <= 0) {
        const spots = [];
        for (let y = 1; y < this.world.size - 1; y++)
          for (let x = 1; x < this.world.size - 1; x++)
            if (
              !this.world.cells[y][x] &&
              Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) > 3 &&
              Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) < 7 &&
              clearLine(this.world, x + 0.5, y + 0.5, p.x, p.y)
            )
              spots.push({ x: x + 0.5, y: y + 0.5 });
        if (spots.length) {
          this.emit('teleport', { x: e.x, y: e.y, z: groundHeight(this.world, e.x, e.y) + 0.7 });
          Object.assign(e, spots[Math.floor(this.rng() * spots.length)]);
          this.emit('teleport', { x: e.x, y: e.y, z: groundHeight(this.world, e.x, e.y) + 0.7 });
          e.hit = 0.4;
          this.audio.play('portal');
          this.notify('Eddie tears through the timeline.');
        }
        e.teleport = e.hp < e.maxHp * 0.5 ? 4 + this.rng() * 4 : 8 + this.rng() * 7;
      }
    }
    if (e.think <= 0) {
      e.think = 0.3 + this.rng() * 0.4;
      if (e.alert > 0) {
        const confidence =
          (e.hp / e.maxHp / Math.max(0.1, p.hp / 100)) * Math.max(0.3, Math.min(1, dist / 5)) * 0.3;
        e.state =
          e.role === 'boss'
            ? 'frenzy'
            : confidence < 0.09
              ? 'retreat'
              : confidence < 0.17
                ? 'careful'
                : confidence < 0.25
                  ? 'attack'
                  : 'frenzy';
      } else e.state = 'patrol';
      if (e.state === 'patrol') {
        if (!e.goal || Math.hypot(e.x - e.goal.x, e.y - e.goal.y) < 0.4) {
          // Only choose goals a short walk away, so patrols never aim through walls.
          const route = this.fieldTo(e.x, e.y),
            options = [];
          for (let y = Math.floor(e.y) - 3; y <= e.y + 3; y++)
            for (let x = Math.floor(e.x) - 3; x <= e.x + 3; x++)
              if (
                route[y]?.[x] <= 6 &&
                Math.hypot(x + 0.5 - e.home.x, y + 0.5 - e.home.y) < 6
              )
                options.push({ x: x + 0.5, y: y + 0.5 });
          e.goal = options[Math.floor(this.rng() * options.length)] || e.home;
        }
      }
    }
    let tx = e.x,
      ty = e.y,
      speed = e.speed;
    if (e.state === 'retreat') {
      const health = this.world.pickups
        .filter((i) => i.type === 'health' && !i.taken)
        .sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0];
      if (health && clearLine(this.world, e.x, e.y, health.x, health.y)) {
        tx = health.x;
        ty = health.y;
        if (Math.hypot(tx - e.x, ty - e.y) < 0.4) {
          health.taken = true;
          e.hp = Math.min(e.maxHp, e.hp + 45);
        }
      } else if (this.field) {
        // Climb the player's distance field so the escape follows corridors.
        ({ x: tx, y: ty } = this.fieldStep(this.field, e, true));
      } else {
        tx = e.x - Math.cos(angle) * 2;
        ty = e.y - Math.sin(angle) * 2;
      }
      speed *= 1.25;
    } else if (e.state === 'patrol') {
      if (e.role !== 'sentry' && e.goal) {
        ({ x: tx, y: ty } = this.routeTo(e, e.goal));
        speed *= 0.5;
      }
    } else if (
      e.role === 'protector' &&
      Math.hypot(e.x - e.home.x, e.y - e.home.y) > 4 &&
      dist > 2
    ) {
      ({ x: tx, y: ty } = this.routeTo(e, e.home));
    } else if (visible && dist < e.attackRange && e.role !== 'hunter') {
      if (dist < 2) {
        tx = e.x - Math.cos(angle);
        ty = e.y - Math.sin(angle);
      } else if (e.state === 'careful') {
        tx = e.x + Math.cos(angle + Math.PI / 2) * Math.sin(this.time);
        ty = e.y + Math.sin(angle + Math.PI / 2) * Math.sin(this.time);
      }
    } else if (visible) {
      tx = p.x;
      ty = p.y;
      speed *= e.state === 'frenzy' ? 1.35 : 1;
    } else if (e.alert > 0 && this.field) {
      ({ x: tx, y: ty } = this.fieldStep(this.field, e));
    }
    const md = Math.hypot(tx - e.x, ty - e.y);
    if (md > 0.1) {
      const ma = Math.atan2(ty - e.y, tx - e.x);
      e.a = ma;
      moveCircle(
        this.world,
        e,
        Math.cos(ma) * speed * dt,
        Math.sin(ma) * speed * dt,
        e.role === 'boss' ? 0.3 : 0.19,
      );
    }
    if (e.alert > 0) e.a = angle;
    if (e.alert > 0 && visible && e.cooldown <= 0) {
      if (dist < 0.95) {
        if (p.z < 0.45) this.damagePlayer(e.role === 'boss' ? 28 : 11 + this.levelIndex * 0.65);
        e.cooldown = 1;
      } else if (e.role !== 'hunter' && dist < 8) {
        const spread = (this.rng() - 0.5) * 0.16;
        e.cooldown = e.role === 'boss' ? (e.hp < e.maxHp * 0.5 ? 0.52 : 0.8) : 1.5 + this.rng();
        const eye = groundHeight(this.world, e.x, e.y) + (e.role === 'boss' ? 1.1 : 0.72),
          targetZ = groundHeight(this.world, p.x, p.y) + 0.65 + p.z;
        for (const offset of e.role === 'boss' && e.hp < e.maxHp * 0.5 ? [-0.13, 0, 0.13] : [0])
          this.projectiles.push({
            x: e.x + Math.cos(angle) * 0.35,
            y: e.y + Math.sin(angle) * 0.35,
            z: eye,
            pitch: Math.atan2(targetZ - eye, dist),
            a: angle + spread + offset,
            speed: e.role === 'boss' ? 4 : 3,
            damage: e.role === 'boss' ? 20 : 9 + this.levelIndex * 0.5,
            kind: 'enemy',
            color: e.role === 'boss' ? '#eaa0f0' : '#ff9075',
            owner: e.id,
            life: 5,
          });
        this.audio.play('enemy');
      }
    }
  }
  /**
   * Returns the walking distance field toward a world cell, memoized per maze.
   *
   * The cache resets whenever the world's cell grid is replaced, so it never
   * serves routes from a previous world.
   *
   * @param {number} x World x coordinate of the destination.
   * @param {number} y World y coordinate of the destination.
   * @returns {number[][]} Grid of step counts; Infinity marks unreachable cells.
   */
  fieldTo(x, y) {
    if (this.fieldCells !== this.world.cells) {
      this.fieldCells = this.world.cells;
      this.fieldCache = new Map();
    }
    const key = Math.floor(y) * this.world.size + Math.floor(x);
    if (!this.fieldCache.has(key)) this.fieldCache.set(key, distanceField(this.world.cells, x, y));
    return this.fieldCache.get(key);
  }
  /**
   * Picks the adjacent open cell centre that moves an actor along a distance field.
   *
   * Moving only between edge-sharing open cells keeps the actor's collision
   * circle clear of wall corners.
   *
   * @param {number[][]} field Distance field, as returned by distanceField.
   * @param {{x: number, y: number}} e Actor position.
   * @param {boolean} [away=false] Climb the field (flee) instead of descending it.
   * @returns {{x: number, y: number}} Waypoint, or the actor's own position when
   *   no neighbour improves on the current cell.
   */
  fieldStep(field, e, away = false) {
    const x = Math.floor(e.x),
      y = Math.floor(e.y);
    let best = field[y]?.[x] ?? Infinity,
      target = { x: e.x, y: e.y };
    if (!Number.isFinite(best)) return target;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const d = field[y + dy]?.[x + dx] ?? Infinity;
      if (Number.isFinite(d) && (away ? d > best : d < best)) {
        best = d;
        target = { x: x + dx + 0.5, y: y + dy + 0.5 };
      }
    }
    return target;
  }
  /** Returns the next waypoint on the walking route from an actor to a destination. */
  routeTo(e, goal) {
    if (Math.floor(e.x) === Math.floor(goal.x) && Math.floor(e.y) === Math.floor(goal.y))
      return goal;
    return this.fieldStep(this.fieldTo(goal.x, goal.y), e);
  }
  updateProjectiles(dt) {
    for (const b of this.projectiles) {
      if (b.dead) continue;
      b.life -= dt;
      if (b.life <= 0) {
        b.dead = true;
        continue;
      }
      b.z ??= groundHeight(this.world, b.x, b.y) + 0.65;
      b.pitch ??= 0;
      if (b.kind === 'guided') {
        const e = this.world.enemies.find((e) => e.id === b.targetId && !e.dead);
        if (e) {
          const target = Math.atan2(e.y - b.y, e.x - b.x);
          b.a += Math.max(-3 * dt, Math.min(3 * dt, angleDifference(target, b.a)));
          const pitch = Math.atan2(
            groundHeight(this.world, e.x, e.y) + 0.6 - b.z,
            Math.hypot(e.x - b.x, e.y - b.y),
          );
          b.pitch += Math.max(-2 * dt, Math.min(2 * dt, pitch - b.pitch));
        }
      }
      const steps = Math.max(1, Math.ceil((b.speed * dt) / 0.08));
      for (let i = 0; i < steps && !b.dead; i++) {
        const oldX = b.x,
          oldY = b.y,
          oldZ = b.z;
        b.x += (Math.cos(b.a) * Math.cos(b.pitch) * b.speed * dt) / steps;
        b.y += (Math.sin(b.a) * Math.cos(b.pitch) * b.speed * dt) / steps;
        b.z += (Math.sin(b.pitch) * b.speed * dt) / steps;
        const floor = groundHeight(this.world, b.x, b.y);
        if (
          b.z < floor ||
          (isWall(this.world, b.x, b.y) && b.z < floor + wallHeight(this.world, b.x, b.y))
        ) {
          b.x = oldX;
          b.y = oldY;
          b.z = oldZ;
          this.explode(b);
          break;
        }
        if (b.owner === 'player') {
          const e = this.world.enemies.find(
            (e) =>
              !e.dead &&
              Math.hypot(e.x - b.x, e.y - b.y) < (e.role === 'boss' ? 0.45 : 0.28) &&
              b.z >= groundHeight(this.world, e.x, e.y) + 0.04 &&
              b.z <=
                groundHeight(this.world, e.x, e.y) +
                  (e.role === 'boss' ? 1.9 : e.shape === 'crawler' ? 0.85 : 1.15),
          );
          if (e) {
            if (['missile', 'guided'].includes(b.kind)) this.explode(b);
            else {
              this.damageEnemy(e, b.damage);
              b.dead = true;
            }
          }
        } else {
          const p = this.player,
            base = groundHeight(this.world, p.x, p.y) + p.z;
          if (Math.hypot(p.x - b.x, p.y - b.y) < 0.25 && b.z > base + 0.05 && b.z < base + 1) {
            this.damagePlayer(b.damage);
            b.dead = true;
          }
        }
      }
    }
    this.projectiles = this.projectiles.filter((b) => !b.dead);
  }

  explode(b) {
    b.dead = true;
    const z = b.z ?? groundHeight(this.world, b.x, b.y) + 0.65;
    if (b.owner === 'player' && ['missile', 'guided'].includes(b.kind)) {
      for (const e of this.world.enemies)
        if (!e.dead) {
          const ez = groundHeight(this.world, e.x, e.y) + 0.6;
          const d = Math.hypot(e.x - b.x, e.y - b.y, ez - z);
          if (d < 2.2 && clearLine3D(this.world, b.x, b.y, z, e.x, e.y, ez))
            this.damageEnemy(e, b.damage * (1 - d / 2.5));
        }
      const p = this.player;
      if (
        Math.hypot(p.x - b.x, p.y - b.y, groundHeight(this.world, p.x, p.y) + 0.65 + p.z - z) < 1.2
      )
        this.damagePlayer(18);
    }
    this.emit(['missile', 'guided'].includes(b.kind) ? 'explosion' : 'impact', {
      x: b.x,
      y: b.y,
      z,
      color: b.color || '#ffbd83',
    });
    this.particles.push({ x: b.x, y: b.y, z, life: 0.35, color: b.color });
    if (this.particles.length > 30) this.particles.shift();
  }
}
