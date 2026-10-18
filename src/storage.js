import { DEFAULT_SETTINGS, SAVE_VERSION, LEVELS, WEAPONS, CAMPAIGN_SECONDS } from './config.js';
const key = 'melt-reborn-v1';
export class Storage {
  constructor(backend) {
    this.error = '';
    try {
      this.backend = backend === undefined ? globalThis.localStorage : backend;
    } catch {
      this.backend = null;
      this.error = 'Storage is blocked. Progress will last only in this tab.';
    }
  }
  read() {
    try {
      return JSON.parse(this.backend?.getItem(key) || '{}') || {};
    } catch {
      this.error = 'Saved data could not be read.';
      return {};
    }
  }
  write(value) {
    try {
      this.backend.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      this.error = 'Storage unavailable. Keep this tab open to retain progress.';
      return false;
    }
  }
  settings() {
    const s = { ...DEFAULT_SETTINGS, ...this.read().settings };
    for (const k of ['volume', 'music'])
      s[k] = Number.isFinite(+s[k]) ? Math.max(0, Math.min(1, +s[k])) : DEFAULT_SETTINGS[k];
    s.sensitivity = Number.isFinite(+s.sensitivity)
      ? Math.max(0.3, Math.min(3, +s.sensitivity))
      : 1;
    s.fov = Number.isFinite(+s.fov) ? Math.max(60, Math.min(90, +s.fov)) : 70;
    if (!['story', 'normal', 'hard'].includes(s.difficulty)) s.difficulty = 'normal';
    if (!['balanced', 'performance', 'high'].includes(s.quality)) s.quality = 'balanced';
    if (!['modern', 'classic'].includes(s.controls)) s.controls = 'modern';
    return s;
  }
  setSettings(settings) {
    return this.write({ ...this.read(), settings });
  }
  save(game) {
    if (
      !game.world ||
      !['playing', 'paused', 'complete', 'dead'].includes(game.state) ||
      !game.player ||
      (game.player.hp <= 0 && game.state !== 'dead')
    )
      return false;
    const {
      world,
      player,
      remaining,
      score,
      kills,
      pods,
      levelIndex,
      unlocked,
      lives,
      abilities,
      visited,
      difficulty,
    } = game;
    return this.write({
      ...this.read(),
      save: {
        version: SAVE_VERSION,
        mode: game.state,
        world,
        player,
        remaining,
        score,
        kills,
        pods,
        levelIndex,
        unlocked,
        lives,
        abilities,
        visited,
        difficulty,
        savedAt: Date.now(),
      },
    });
  }
  load() {
    const s = this.read().save;
    if (!s || s.version !== SAVE_VERSION) return null;
    if (
      !Number.isInteger(s.levelIndex) ||
      s.levelIndex < 0 ||
      s.levelIndex >= LEVELS.length ||
      s.world?.index !== s.levelIndex ||
      s.world?.size !== 23 ||
      !Array.isArray(s.world.cells) ||
      s.world.cells.length !== 23 ||
      s.world.cells.some(
        (r) => !Array.isArray(r) || r.length !== 23 || r.some((c) => c !== 0 && c !== 1),
      )
    )
      return null;
    if (
      !s.player ||
      !Number.isFinite(s.player.x) ||
      !Number.isFinite(s.player.y) ||
      s.world.cells[Math.floor(s.player.y)]?.[Math.floor(s.player.x)] !== 0 ||
      !Number.isFinite(s.player.a) ||
      !Number.isFinite(s.player.hp) ||
      (s.player.hp <= 0 && s.mode !== 'dead') ||
      s.player.hp > 100 ||
      !Array.isArray(s.player.ammo) ||
      s.player.ammo.length !== WEAPONS.length ||
      s.player.ammo.some((a) => !Number.isFinite(a) || a < 0) ||
      !Array.isArray(s.player.owned) ||
      s.player.owned.length !== 6 ||
      !Array.isArray(s.player.keys) ||
      s.player.keys.length !== 3 ||
      !Number.isInteger(s.player.weapon) ||
      s.player.weapon < 0 ||
      s.player.weapon > 5
    )
      return null;
    if (
      !Number.isFinite(s.remaining) ||
      s.remaining <= 0 ||
      s.remaining > CAMPAIGN_SECONDS ||
      !Number.isInteger(s.lives) ||
      s.lives < 1 ||
      !Number.isFinite(s.score) ||
      !Array.isArray(s.world.enemies) ||
      !Array.isArray(s.world.pickups) ||
      !Array.isArray(s.visited) ||
      !Array.isArray(s.world.seen) ||
      !s.abilities ||
      !['story', 'normal', 'hard'].includes(s.difficulty)
    )
      return null;
    if (
      s.world.enemies.some(
        (e) => !Number.isFinite(e.x) || !Number.isFinite(e.y) || !Number.isFinite(e.hp) || !e.home,
      ) ||
      s.world.pickups.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))
    )
      return null;
    const finite = Number.isFinite;
    if (
      s.world.seen.length !== 23 ||
      s.world.seen.some(
        (row) =>
          !Array.isArray(row) || row.length !== 23 || row.some((v) => typeof v !== 'boolean'),
      )
    )
      return null;
    if (
      !s.world.portal ||
      !finite(s.world.portal.x) ||
      !finite(s.world.portal.y) ||
      !s.world.spawn ||
      !finite(s.world.spawn.x) ||
      !finite(s.world.spawn.y)
    )
      return null;
    if (
      s.player.keys.some((v) => typeof v !== 'boolean') ||
      s.player.owned.some((v) => typeof v !== 'boolean') ||
      !s.player.owned[s.player.weapon]
    )
      return null;
    if (['pitch', 'z', 'vz', 'cooldown', 'shield', 'freeze'].some((k) => !finite(s.player[k])))
      return null;
    if (
      ['shield', 'freeze', 'bomb', 'life'].some(
        (k) => !Number.isInteger(s.abilities[k]) || s.abilities[k] < 0,
      )
    )
      return null;
    if (
      !finite(s.kills) ||
      !finite(s.pods) ||
      !Number.isInteger(s.unlocked) ||
      s.unlocked < 0 ||
      s.unlocked > 13 ||
      s.visited.some((i) => !Number.isInteger(i) || i < 0 || i > 13)
    )
      return null;
    if (
      s.world.enemies.some(
        (e) =>
          typeof e.id !== 'string' ||
          !finite(e.maxHp) ||
          e.maxHp <= 0 ||
          !finite(e.home.x) ||
          !finite(e.home.y) ||
          !['hunter', 'ranged', 'protector', 'sentry', 'boss'].includes(e.role),
      )
    )
      return null;
    if (
      s.world.pickups.some(
        (p) =>
          typeof p.id !== 'string' ||
          !['map', 'key', 'ammo', 'health', 'weapon', 'shield', 'freeze', 'bomb', 'life'].includes(
            p.type,
          ) ||
          (p.type === 'key' && (!Number.isInteger(p.key) || p.key < 0 || p.key > 2)),
      )
    )
      return null;
    return s;
  }
  clearSave() {
    const data = this.read();
    delete data.save;
    this.write(data);
  }
  record(result) {
    const data = this.read(),
      records = Array.isArray(data.records) ? data.records : [];
    records.push(result);
    records.sort((a, b) => b.score - a.score);
    return this.write({ ...data, records: records.slice(0, 8) });
  }
}
