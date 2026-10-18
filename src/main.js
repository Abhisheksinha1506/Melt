import { Storage } from './storage.js';
import { AudioSystem } from './audio.js';
import { Game } from './game.js';
import { generateLevel } from './world.js';
import { Renderer } from './render3d.js';
import { UI } from './ui.js';
import { keyPolicy, safeMotion, wheelDirection } from './controls.js';
function boot() {
  const storage = new Storage(),
    audio = new AudioSystem(),
    game = new Game(storage, audio),
    canvas = document.getElementById('world'),
    renderer = new Renderer(canvas),
    ui = new UI(game, renderer),
    keys = new Set(),
    touch = new Set();
  let touchLook = null;
  let mouseX = 0,
    mouseY = 0,
    lockStarted = -Infinity,
    lastWheel = -Infinity,
    hadPointerLock = false;
  let firing = false,
    last = performance.now(),
    accumulator = 0;
  function clearInput() {
    keys.clear();
    touch.clear();
    firing = false;
    touchLook = null;
    mouseX = mouseY = 0;
  }
  function focusGame() {
    if (game.state === 'playing') canvas.focus({ preventScroll: true });
  }
  function capture() {
    if (game.state !== 'playing' || matchMedia('(pointer:coarse)').matches) return;
    focusGame();
    if (document.pointerLockElement === canvas) return;
    try {
      const request = canvas.requestPointerLock?.();
      request?.catch?.(() => {
        document.getElementById('capture').classList.remove('hidden');
      });
    } catch {
      document.getElementById('capture').classList.remove('hidden');
    }
  }
  ui.onAction = (action) => {
    clearInput();
    if (action === 'capture') {
      focusGame();
      capture();
    }
    if (action === 'state') {
      if (game.state === 'playing') focusGame();
      else hadPointerLock = false;
    }
    if (action.startsWith('preview-')) renderer.preview = generateLevel(+action.slice(8));
  };
  window.addEventListener('resize', () => renderer.resize());
  document.getElementById('pause-button').onclick = () => {
    clearInput();
    game.pause();
  };
  document.getElementById('capture-button').onclick = capture;
  document.getElementById('close-map').onclick = () => {
    game.mapOpen = false;
    ui.update(0);
    capture();
  };
  document.getElementById('hud').addEventListener('click', (e) => {
    const a = e.target.closest('[data-ability]'),
      w = e.target.closest('[data-weapon]');
    if (a) game.useAbility(a.dataset.ability);
    if (w) game.setWeapon(+w.dataset.weapon);
    focusGame();
  });
  canvas.addEventListener('mousedown', (e) => {
    if (game.state !== 'playing' || e.button !== 0 || matchMedia('(pointer:coarse)').matches)
      return;
    audio.unlock();
    firing = true;
    if (!game.mapOpen) game.shoot();
    if (!document.pointerLockElement) capture();
  });
  window.addEventListener('mouseup', () => (firing = false));
  window.addEventListener('mousemove', (e) => {
    if (
      document.pointerLockElement !== canvas ||
      game.state !== 'playing' ||
      game.mapOpen ||
      performance.now() - lockStarted < 70
    )
      return;
    const delta = safeMotion(e.movementX, e.movementY);
    if (!delta) return;
    mouseX = Math.max(-120, Math.min(120, mouseX + delta.x));
    mouseY = Math.max(-120, Math.min(120, mouseY + delta.y));
  });
  document.addEventListener('pointerlockchange', () => {
    mouseX = mouseY = 0;
    const wasLocked = hadPointerLock;
    hadPointerLock = document.pointerLockElement === canvas;
    if (hadPointerLock) {
      lockStarted = performance.now();
      document.getElementById('capture').classList.add('hidden');
      focusGame();
    }
    if (wasLocked && !hadPointerLock && game.state === 'playing') {
      clearInput();
      game.pause();
    }
  });
  document.addEventListener('pointerlockerror', () => {
    if (game.state === 'playing') document.getElementById('capture').classList.remove('hidden');
  });
  window.addEventListener('contextmenu', (e) => {
    if (game.state === 'playing') e.preventDefault();
  });
  window.addEventListener(
    'keydown',
    (e) => {
      const policy = keyPolicy(e, game.state);
      if (policy === 'shortcut') {
        clearInput();
        return;
      }
      if (policy === 'ignore') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (policy === 'suppress' || e.repeat) return;
      audio.unlock();
      if (e.code === 'Escape' || e.code === 'KeyP') {
        clearInput();
        if (game.state === 'playing') game.pause();
        else if (game.state === 'paused') {
          game.resume();
          focusGame();
          capture();
        }
        return;
      }
      if (game.state !== 'playing') return;
      document.getElementById('capture').classList.add('hidden');
      focusGame();
      keys.add(e.code);
      if (e.code === 'Space' && !game.mapOpen) game.shoot();
      if (e.code === 'Enter') game.cycleWeapon();
      if (/^Digit[1-6]$/.test(e.code)) game.setWeapon(+e.code.slice(-1) - 1);
      if (e.code === 'KeyE') game.interact();
      if (e.code === 'KeyM') game.toggleMap();
      if (e.code === 'Tab') game.radar = !game.radar;
      if (e.code === 'AltRight' || e.code === 'KeyJ') game.jump();
      const ability = { KeyF: 'shield', KeyT: 'freeze', KeyG: 'bomb', KeyV: 'life' }[e.code];
      if (ability) game.useAbility(ability);
    },
    true,
  );
  window.addEventListener(
    'keyup',
    (e) => {
      keys.delete(e.code);
      const policy = keyPolicy(e, game.state);
      if (policy === 'game' || policy === 'suppress') {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  window.addEventListener('blur', () => {
    clearInput();
    game.pause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearInput();
      game.pause();
    }
  });
  window.addEventListener('pagehide', () => {
    if (['playing', 'paused'].includes(game.state)) storage.save(game);
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (game.state !== 'playing' || game.mapOpen) return;
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) return;
      const direction = wheelDirection(e, performance.now(), lastWheel);
      if (direction) {
        lastWheel = performance.now();
        game.cycleWeapon(direction);
      }
    },
    { passive: false },
  );
  for (const b of document.querySelectorAll('[data-hold]')) {
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      touch.add(b.dataset.hold);
      audio.unlock();
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
      b.addEventListener(event, () => touch.delete(b.dataset.hold));
  }
  document.getElementById('touch-jump').onclick = () => game.jump();
  document.getElementById('touch-use').onclick = () => game.interact();
  document.getElementById('touch-weapon').onclick = () => game.cycleWeapon();
  document.getElementById('touch-map').onclick = () => game.toggleMap();
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' && game.state === 'playing') {
      touchLook = { id: e.pointerId, x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (touchLook?.id === e.pointerId && game.state === 'playing' && !game.mapOpen) {
      const scale = 0.004 * game.settings.sensitivity;
      game.player.a += (e.clientX - touchLook.x) * scale;
      game.player.pitch = Math.max(
        -1.2,
        Math.min(1.2, game.player.pitch - (e.clientY - touchLook.y) * scale),
      );
      touchLook.x = e.clientX;
      touchLook.y = e.clientY;
    }
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(name, () => {
      touchLook = null;
    });
  function input() {
    const modern = game.settings.controls === 'modern',
      has = (k) => (keys.has(k) ? 1 : 0),
      t = (k) => (touch.has(k) ? 1 : 0);
    return {
      forward:
        has('ArrowUp') -
        has('ArrowDown') +
        (modern ? has('KeyW') - has('KeyS') : 0) +
        t('forward') -
        t('back'),
      strafe:
        has('KeyX') -
        has('KeyZ') +
        (modern ? has('KeyD') - has('KeyA') : 0) +
        t('right') -
        t('left'),
      turn: has('ArrowRight') - has('ArrowLeft') + t('turnRight') - t('turnLeft'),
      look: modern ? 0 : has('KeyQ') - has('KeyA'),
      sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      fire: firing || keys.has('Space') || touch.has('fire'),
    };
  }
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (game.state === 'playing' && !game.mapOpen) {
      game.player.a += mouseX * 0.0024 * game.settings.sensitivity;
      game.player.pitch = Math.max(
        -1.2,
        Math.min(1.2, game.player.pitch - mouseY * 0.0015 * game.settings.sensitivity),
      );
    }
    mouseX = mouseY = 0;
    accumulator += dt;
    while (accumulator >= 1 / 60) {
      game.update(1 / 60, input());
      accumulator -= 1 / 60;
    }
    renderer.render(game, dt);
    ui.update(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  // Development access is available only when explicitly running a local test URL.
  if (new URLSearchParams(location.search).has('test'))
    window.__MELT__ = { game, renderer, ui, input, clearInput };
  if (storage.error) ui.notice(storage.error);
}
try {
  boot();
} catch (error) {
  console.error('Melt could not initialize', error);
  const overlay = document.getElementById('overlay');
  overlay.classList.remove('hidden');
  overlay.innerHTML =
    '<div class="shell"><section class="panel" role="alert"><span class="eyebrow">GRAPHICS INITIALIZATION</span><h1>Your browser could not start 3D</h1><p>This edition requires WebGL2 and hardware acceleration. Enable graphics acceleration in your browser or open this local address in a recent Chrome, Edge, Firefox, or Safari browser.</p><p>http://127.0.0.1:4173</p><button class="action primary" onclick="location.reload()">Try again</button></section></div>';
}
