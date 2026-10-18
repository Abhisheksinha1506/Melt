import * as THREE from '../vendor/three/three.module.js';
import { LEVELS, THEMES, WEAPONS, KEY_COLORS } from './config.js';
import { generateLevel, groundHeight, clearLine, angleDifference } from './world.js';
import { buildEnvironment, disposeTree } from './environments.js';
import { enemyModel, weaponModel, podModel, portalModel, mesh, emissive } from './models.js';

const POD_COLORS = {
  health: '#8bedb5',
  ammo: '#ebc48b',
  map: '#77e9f2',
  weapon: '#c6a6ff',
  shield: '#8bbdff',
  freeze: '#b3efff',
  bomb: '#ffad76',
  life: '#d0f494',
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.engine = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.engine.outputColorSpace = THREE.SRGBColorSpace;
    this.engine.toneMapping = THREE.ACESFilmicToneMapping;
    this.engine.toneMappingExposure = 1.1;
    this.engine.shadowMap.type = THREE.PCFSoftShadowMap;
    this.engine.autoClear = false;
    this.camera = new THREE.PerspectiveCamera(75, 1, 0.035, 180);
    this.viewCamera = new THREE.PerspectiveCamera(65, 1, 0.025, 5);
    this.viewScene = new THREE.Scene();
    this.viewScene.add(new THREE.HemisphereLight('#e7f5e9', '#273841', 2.5));
    this.viewScene.add(new THREE.AmbientLight('#b5c9c9', 1.2));
    const viewLight = new THREE.DirectionalLight('#ffe3bc', 3);
    viewLight.position.set(-1, 2, 2);
    this.viewScene.add(viewLight);
    this.weapons = WEAPONS.map((w, i) => {
      const model = weaponModel(i, w.color);
      this.viewScene.add(model);
      return model;
    });
    this.preview = generateLevel(0);
    this.world = null;
    this.scene = null;
    this.clock = 0;
    this.enemyObjects = new Map();
    this.podObjects = new Map();
    this.projectileObjects = new Map();
    this.effectObjects = [];
    this.lastEvent = null;
    this.shotSequence = 0;
    this.stats = { renderer: 'WebGL2 3D', frames: 0, drawCalls: 0, triangles: 0 };
    this.resize();
  }

  resize() {
    const quality = this.quality || 'balanced';
    const ratio =
      quality === 'performance'
        ? 0.75
        : quality === 'high'
          ? Math.min(window.devicePixelRatio, 1.65)
          : Math.min(window.devicePixelRatio, 1.15);
    this.engine.setPixelRatio(ratio);
    this.engine.setSize(window.innerWidth, window.innerHeight, false);
    this.camera.aspect = this.viewCamera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.viewCamera.updateProjectionMatrix();
  }

  loadWorld(world) {
    if (this.scene) disposeTree(this.scene);
    this.enemyObjects.clear();
    this.podObjects.clear();
    this.projectileObjects.clear();
    this.effectObjects.length = 0;
    this.world = world;
    const environment = buildEnvironment(world);
    Object.assign(this, environment);
    this.dynamic = new THREE.Group();
    this.scene.add(this.dynamic);
    this.portal = portalModel();
    this.portal.position.set(
      world.portal.x,
      groundHeight(world, world.portal.x, world.portal.y),
      world.portal.y,
    );
    this.dynamic.add(this.portal);
    this.portalLight = new THREE.PointLight('#bc87ff', 2, 4, 2);
    this.portalLight.position.copy(this.portal.position).add(new THREE.Vector3(0, 0.9, 0));
    this.scene.add(this.portalLight);
    this.flashLight = new THREE.PointLight('#e9d5ad', 0, 3, 2);
    this.scene.add(this.flashLight);
    this.trace = mesh(
      this.scene,
      new THREE.CylinderGeometry(0.008, 0.008, 1, 5),
      new THREE.MeshBasicMaterial({ color: '#e8d3a0', transparent: true, opacity: 0.7 }),
    );
    this.trace.castShadow = this.trace.receiveShadow = false;
    this.trace.visible = false;
    this.raycaster = new THREE.Raycaster();
    for (const enemy of world.enemies) {
      const model = enemyModel(enemy, this.theme);
      this.enemyObjects.set(enemy.id, model);
      this.dynamic.add(model);
    }
    for (const item of world.pickups) this.addPod(item);
  }

  addPod(item) {
    const color = item.type === 'key' ? KEY_COLORS[item.key] : POD_COLORS[item.type] || '#e5d4b4';
    const model = podModel(item, color);
    model.position.set(item.x, groundHeight(this.world, item.x, item.y), item.y);
    this.podObjects.set(item.id, model);
    this.dynamic.add(model);
  }

  burst(x, y, z, color = '#ffd299', amount = 12, scale = 1) {
    if (!this.scene) return;
    const group = new THREE.Group(),
      mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 });
    const geometry = new THREE.TetrahedronGeometry(0.025 * scale);
    const points = [];
    for (let i = 0; i < amount; i++) {
      const bit = mesh(group, geometry, mat);
      const a = i * 2.399,
        v = 0.5 + (i % 5) * 0.22;
      points.push({
        object: bit,
        vx: Math.cos(a) * v,
        vy: 0.5 + (i % 4) * 0.3,
        vz: Math.sin(a) * v,
      });
    }
    group.position.set(x, z, y);
    this.scene.add(group);
    this.effectObjects.push({ group, points, mat, life: 0.55, max: 0.55 });
    if (this.effectObjects.length > 24) this.removeEffect(this.effectObjects.shift());
  }

  removeEffect(effect) {
    effect.group.removeFromParent();
    disposeTree(effect.group);
  }

  consumeEvents(game) {
    for (const event of game.events) {
      if ((event.sequence || 0) <= (this.lastEvent || 0)) continue;
      this.lastEvent = event.sequence;
      if (event.type === 'impact') this.burst(event.x, event.y, event.z, event.color, 8);
      if (event.type === 'explosion') this.burst(event.x, event.y, event.z, event.color, 22, 2);
      if (event.type === 'teleport')
        this.burst(event.x, event.y, event.z || 0.65, '#d3a2ff', 20, 1.6);
      if (event.type === 'collected')
        this.burst(
          event.x,
          event.y,
          groundHeight(game.world, event.x, event.y) + 0.4,
          event.color || '#a5e4cf',
          10,
        );
    }
  }

  render(game, dt) {
    const active = game.state === 'playing';
    if (active || game.state === 'menu') this.clock += dt;
    const live = game.world && game.state !== 'menu';
    const world = live ? game.world : this.preview;
    if (world !== this.world) this.loadWorld(world);
    if (this.quality !== game.settings.quality) {
      this.quality = game.settings.quality || 'balanced';
      this.engine.shadowMap.enabled = this.quality === 'high';
      this.resize();
    }
    const p = live
      ? game.player
      : {
          x: 3.1,
          y: 3.4,
          a: -0.65 + Math.sin(this.clock * 0.065) * 0.25,
          pitch: 0.15,
          z: 0,
          weapon: 0,
        };
    const eye = groundHeight(world, p.x, p.y) + 0.72 + (p.z || 0);
    const sway = 0; // Keep the view stable at rest and during mouse aiming.
    this.camera.position.set(p.x, eye + sway, p.y);
    if (this.camera.fov !== (game.settings.fov || 75)) {
      this.camera.fov = game.settings.fov || 75;
      this.camera.updateProjectionMatrix();
    }
    const cp = Math.cos(p.pitch || 0);
    this.camera.lookAt(
      p.x + Math.cos(p.a) * cp,
      eye + Math.sin(p.pitch || 0),
      p.y + Math.sin(p.a) * cp,
    );

    for (const e of world.enemies) {
      let model = this.enemyObjects.get(e.id);
      if (!model) {
        model = enemyModel(e, this.theme);
        this.enemyObjects.set(e.id, model);
        this.dynamic.add(model);
      }
      model.visible = !e.dead || e.death > 0;
      if (!model.visible) continue;
      const ground = groundHeight(world, e.x, e.y);
      model.position.set(
        e.x,
        ground + (model.userData.drone ? Math.sin(this.clock * 2 + e.x) * 0.06 : 0),
        e.y,
      );
      model.rotation.y = Math.PI / 2 - e.a;
      const death = e.dead ? Math.max(0.01, e.death / 0.9) : 1;
      model.scale.copy(model.userData.baseScale).multiplyScalar(e.dead ? 0.25 + death * 0.75 : 1);
      model.rotation.z = e.dead ? (1 - death) * 1.4 : 0;
      model.userData.body.emissive.set(e.hit > 0 ? '#b86748' : '#000000');
      model.userData.body.emissiveIntensity = e.hit > 0 ? 0.8 : 0;
      const walk = e.state === 'patrol' ? 0.35 : 1;
      if (!game.settings.reducedMotion && !e.dead && !(p.freeze > 0)) {
        model.userData.limbs.forEach((limb, i) => {
          limb.rotation.x = Math.sin(this.clock * 8 + i * Math.PI) * 0.45 * walk;
        });
        if (model.userData.drone) model.userData.head.rotation.y = this.clock * 0.7;
      }
    }

    for (const item of world.pickups) {
      if (!this.podObjects.has(item.id)) this.addPod(item);
      const model = this.podObjects.get(item.id);
      model.visible = !item.taken;
      if (model.visible && !game.settings.reducedMotion) {
        model.userData.floating.rotation.y = this.clock * 0.8;
        model.userData.floating.position.y = 0.4 + Math.sin(this.clock * 2 + item.x) * 0.045;
      }
    }
    this.portal.userData.surface.material.uniforms.time.value = this.clock;
    this.portal.userData.surface.material.uniforms.unlocked.value =
      live && p.keys?.every(Boolean) ? 1 : 0;
    this.portal.rotation.y = Math.atan2(p.x - world.portal.x, p.y - world.portal.y);
    this.portal.userData.inner.rotation.z = this.clock * 0.15;
    if (this.monument.userData.ring) this.monument.userData.ring.rotation.z = this.clock * 0.1;

    const current = new Set();
    for (const b of game.projectiles || []) {
      const id = b.id || (b.id = `projectile-${++this.shotSequence}`);
      current.add(id);
      let model = this.projectileObjects.get(id);
      if (!model) {
        model = mesh(
          this.dynamic,
          new THREE.IcosahedronGeometry(
            b.kind === 'missile' || b.kind === 'guided' ? 0.055 : 0.075,
            0,
          ),
          emissive(b.color || '#ffab83', 2),
        );
        this.projectileObjects.set(id, model);
      }
      model.position.set(b.x, b.z ?? groundHeight(world, b.x, b.y) + 0.65, b.y);
      model.scale.setScalar(1 + Math.sin(this.clock * 30) * 0.1);
    }
    for (const [id, model] of this.projectileObjects)
      if (!current.has(id)) {
        model.removeFromParent();
        disposeTree(model);
        this.projectileObjects.delete(id);
      }
    this.consumeEvents(game);
    for (const effect of [...this.effectObjects]) {
      if (active) effect.life -= dt;
      effect.mat.opacity = Math.max(0, effect.life / effect.max);
      if (active)
        for (const p of effect.points) {
          p.object.position.x += p.vx * dt;
          p.object.position.y += p.vy * dt;
          p.object.position.z += p.vz * dt;
          p.vy -= 3 * dt;
        }
      if (effect.life <= 0) {
        this.removeEffect(effect);
        this.effectObjects.splice(this.effectObjects.indexOf(effect), 1);
      }
    }

    this.flashLight.position.copy(this.camera.position);
    this.flashLight.intensity = live && game.shotFlash > 0 ? 2 : 0;
    this.trace.visible = live && !!game.beam && !game.mapOpen;
    if (this.trace.visible) {
      const direction = this.camera.getWorldDirection(new THREE.Vector3());
      this.raycaster.set(this.camera.position, direction);
      this.raycaster.far = p.weapon === 5 ? 6 : 16;
      const hit = this.raycaster.intersectObjects(
        [
          this.walls,
          ...[...this.enemyObjects.entries()]
            .filter(([id]) => !world.enemies.find((e) => e.id === id)?.dead)
            .map(([, model]) => model),
        ],
        true,
      )[0];
      const length = hit ? hit.distance : this.raycaster.far;
      const start = this.camera.position
        .clone()
        .add(new THREE.Vector3(Math.sin(p.a) * 0.08, -0.08, -Math.cos(p.a) * 0.08));
      const end = this.camera.position.clone().addScaledVector(direction, length);
      const delta = end.clone().sub(start);
      this.trace.position.copy(start).addScaledVector(delta, 0.5);
      this.trace.scale.set(p.weapon === 5 ? 2 : 0.5, delta.length(), p.weapon === 5 ? 2 : 0.5);
      this.trace.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
      this.trace.material.color.set(WEAPONS[p.weapon].color);
    }
    this.engine.clear();
    this.engine.render(this.scene, this.camera);
    const worldCalls = this.engine.info.render.calls;
    const worldTriangles = this.engine.info.render.triangles;
    for (let i = 0; i < this.weapons.length; i++) {
      const weapon = this.weapons[i];
      weapon.visible = live && p.weapon === i && !game.mapOpen;
      if (!weapon.visible) continue;
      const recoil = game.shotFlash > 0 ? Math.sin(((game.shotFlash / 0.11) * Math.PI) / 2) : 0;
      weapon.scale.setScalar(0.8);
      weapon.position.set(0.2 + sway, -0.2 - sway - recoil * 0.025, -0.52 + recoil * 0.06);
      weapon.rotation.set(recoil * 0.07, -0.04, -0.03);
      weapon.userData.flash.visible = game.shotFlash > 0.045;
      weapon.userData.flash.rotation.z = this.clock * 15;
      weapon.userData.light.intensity = game.shotFlash > 0.045 ? 1.7 : 0;
    }
    if (live) {
      this.engine.clearDepth();
      this.engine.render(this.viewScene, this.viewCamera);
    }
    this.stats.frames++;
    this.stats.drawCalls = worldCalls + (live ? this.engine.info.render.calls : 0);
    this.stats.triangles = worldTriangles + (live ? this.engine.info.render.triangles : 0);

    const hud = document.getElementById('hud');
    hud.style.setProperty(
      '--damage',
      live && !game.settings.reducedMotion ? game.damageFlash * 1.2 : 0,
    );
    hud.classList.toggle('shielded', live && p.shield > 0);
    hud.classList.toggle('frozen', live && p.freeze > 0);
  }

  // Maps remain a readable orthographic UI instrument, independent of the 3D view.
  map(canvas, game, full = false) {
    const c = canvas.getContext('2d'),
      w = game.world,
      p = game.player;
    if (!w) return;
    const size = full ? 460 : 150;
    if (canvas.width !== size) canvas.width = canvas.height = size;
    const unit = size / w.size;
    c.fillStyle = '#0d1a21';
    c.fillRect(0, 0, size, size);
    for (let y = 0; y < w.size; y++)
      for (let x = 0; x < w.size; x++) {
        if (!full && !w.seen[y][x]) continue;
        c.fillStyle = w.cells[y][x] ? '#405a59' : '#172a30';
        c.fillRect(x * unit, y * unit, unit - 0.5, unit - 0.5);
      }
    for (const item of w.pickups)
      if (!item.taken && (full || w.seen[Math.floor(item.y)]?.[Math.floor(item.x)])) {
        c.fillStyle =
          item.type === 'key' ? KEY_COLORS[item.key] : POD_COLORS[item.type] || '#b5bda9';
        c.beginPath();
        c.arc(item.x * unit, item.y * unit, full && item.type === 'key' ? 4 : 2, 0, Math.PI * 2);
        c.fill();
        if (full && item.type === 'key') {
          c.strokeStyle = c.fillStyle;
          c.lineWidth = 1;
          c.strokeRect(item.x * unit - 6, item.y * unit - 6, 12, 12);
        }
      }
    c.strokeStyle = '#d5a9ff';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(w.portal.x * unit, w.portal.y * unit, full ? 6 : 3, 0, Math.PI * 2);
    c.stroke();
    for (const e of w.enemies)
      if (!e.dead && (full || Math.hypot(e.x - p.x, e.y - p.y) < 5)) {
        c.fillStyle = e.role === 'boss' ? '#f6a5dd' : '#e9846d';
        c.beginPath();
        c.arc(e.x * unit, e.y * unit, full ? 3 : 1.7, 0, Math.PI * 2);
        c.fill();
      }
    c.save();
    c.translate(p.x * unit, p.y * unit);
    c.rotate(p.a);
    c.fillStyle = '#f4dfb3';
    c.beginPath();
    c.moveTo(full ? 8 : 5, 0);
    c.lineTo(-4, -4);
    c.lineTo(-2, 0);
    c.lineTo(-4, 4);
    c.closePath();
    c.fill();
    c.restore();
  }

  target(game) {
    if (!game.player || game.state !== 'playing') return null;
    const p = game.player;
    return (
      game.world.enemies
        .filter(
          (e) =>
            !e.dead &&
            Math.abs(angleDifference(Math.atan2(e.y - p.y, e.x - p.x), p.a)) < 0.11 &&
            clearLine(game.world, p.x, p.y, e.x, e.y),
        )
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0] ||
      null
    );
  }
}
