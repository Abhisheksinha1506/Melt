import { LEVELS, WEAPONS, KEY_COLORS, DIFFICULTY, THEMES } from './config.js';
export const formatTime = (s) =>
  `${Math.floor(Math.max(0, s) / 60)
    .toString()
    .padStart(2, '0')}:${Math.floor(Math.max(0, s) % 60)
    .toString()
    .padStart(2, '0')}`;
const escape = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const stableHTML = (id, html) => {
  const el = document.getElementById(id);
  if (el.dataset.content !== html) {
    el.innerHTML = html;
    el.dataset.content = html;
  }
};
export class UI {
  constructor(game, renderer) {
    this.g = game;
    this.r = renderer;
    this.overlay = document.getElementById('overlay');
    this.screen = 'menu';
    this.returnScreen = 'menu';
    this.noticeTime = 0;
    this.hitTime = 0;
    this.elapsed = 0;
    this.onAction = () => {};
    this.g.onChange = (type, data) => {
      if (type === 'state') this.state();
      if (type === 'notice') this.notice(data.text);
      if (type === 'hit') {
        this.hitTime = 0.15;
      }
    };
    this.overlay.addEventListener('click', (e) => {
      const b = e.target.closest('[data-action]');
      if (b) this.action(b.dataset.action);
    });
    this.overlay.addEventListener('input', (e) => this.setting(e));
    this.overlay.addEventListener('change', (e) => this.setting(e));
    this.state();
  }
  button(label, action, primary = false, disabled = false) {
    return `<button class="action ${primary ? 'primary' : 'secondary'}" aria-label="${escape(label)}" data-action="${action}" ${disabled ? 'disabled' : ''}>${label}<span aria-hidden="true">↗</span></button>`;
  }
  layout(content, wide = false) {
    return `<div class="shell"><div class="brand-bar"><span class="micro-logo">MELT</span><small>THE FRACTURE CHRONICLES · 1997 / REBORN</small></div><section class="panel ${wide ? 'wide' : ''}">${content}</section><div class="menu-footer"><span>FOURTEEN WORLDS. ONE CLOCK.</span><span>LOCAL CAMPAIGN · NO ACCOUNT REQUIRED</span></div></div>`;
  }
  head(eyebrow, title, back = 'back') {
    return `<div class="panel-head"><span class="eyebrow">${eyebrow}</span><button class="text-button" data-action="${back}">← BACK</button></div><h1>${title}</h1>`;
  }
  state() {
    this.onAction('state');
    const s = this.g.state;
    document
      .getElementById('hud')
      .classList.toggle('hidden', !['playing', 'paused', 'dead'].includes(s));
    document
      .getElementById('touch-controls')
      .classList.toggle('hidden', s !== 'playing' || !matchMedia('(pointer:coarse)').matches);
    document.getElementById('capture').classList.add('hidden');
    if (s === 'playing') {
      this.overlay.classList.add('hidden');
      this.screen = 'play';
    } else {
      if (document.pointerLockElement) document.exitPointerLock();
      this.overlay.classList.remove('hidden');
      this.show(s === 'paused' ? 'pause' : s);
    }
    this.update(0);
  }
  show(screen) {
    this.screen = screen;
    this.overlay.classList.remove('hidden');
    const g = this.g;
    let html = '';
    if (screen === 'menu') {
      this.onAction('preview-0');
      const save = g.storage.load();
      html = `<div class="shell"><div class="brand-bar"><span class="micro-logo">MELT</span><small>SINGLE PLAYER · FOURTEEN WORLDS · ONE HOUR</small></div><div class="menu-body"><section><div class="tag">THE 1997 EXPEDITION REIMAGINED</div><h1 class="hero-title">MELT</h1><div class="hero-sub">REBORN <span>THE FRACTURE CHRONICLES</span></div><p class="intro"><span class="intro-lead">Every world has an ending.<br>Find yours before the clock does.</span>History is coming apart. Cross fourteen fractured worlds, recover the pods, and confront Eddie.<br><strong>You have one hour before everything disappears.</strong></p><nav class="menu-nav" aria-label="Main menu">${save ? this.button('Continue expedition', 'continue', true) : ''}${this.button('Begin new expedition', 'new', !save)}${this.button('Field manual', 'manual')}<div class="mobile-atlas">${this.button('World atlas', 'atlas')}</div>${this.button('Settings', 'settings')}${this.button('Expedition records', 'records')}</nav></section><aside class="expedition-card"><span class="eyebrow">EXPEDITION 001 · EARTH ORIGIN</span><div class="destination-number">01<span>/ 14</span></div><h2>Before the<br>beginning.</h2><p>An ancient sanctuary. A fracture in time. Your first step into a world that should not exist.</p><div class="expedition-facts"><div><strong>60</strong><span>MINUTES</span></div><div><strong>14</strong><span>WORLDS</span></div><div><strong>01</strong><span>WAY HOME</span></div></div>${this.button('Explore destinations', 'atlas')}</aside></div><div class="menu-footer"><span>A JOURNEY THROUGH TIME AND THE STARS</span><button class="text-button" data-action="credits">ABOUT THE EXPEDITION ↗</button></div></div>`;
    } else if (screen === 'confirm-new') {
      html = this.layout(
        `${this.head('NEW TIMELINE', 'Begin again', 'menu')}<p>Your saved expedition will be replaced when the new campaign begins. Settings and expedition records remain.</p><div class="panel-actions">${this.button('Start new campaign', 'start', true)}${this.button('Keep my save', 'menu')}</div>`,
      );
    } else if (screen === 'intro') {
      html = this.layout(
        `${this.head('MISSION BRIEFING', 'Time is breaking', 'menu')}<p>Fourteen worlds have been pulled into a fracture in time. Eddie waits at its centre. Recover the <strong>amber, jade, and azure key pods</strong> in each world to unlock its violet rift.</p><p>Your campaign clock starts at <strong>60 minutes</strong>. You have three lives. Death costs a life and 30 seconds, then resets the current world. Defeat Eddie in Hyperspace to close the fracture.</p><h3>Your first destination</h3><p>Jurassic Earth. Find the cyan map pod near your arrival point. Keep moving, collect ammunition, and use the map to locate the three keys and exit.</p><p class="small-note">WASD moves · mouse or arrows aim · click or Space fires · 1–6 selects weapons · E enters a rift · P pauses. Touch controls appear on touch devices.</p>${this.button('Enter the fracture', 'start', true)}`,
      );
    } else if (screen === 'pause') {
      html = this.layout(
        `${this.head('EXPEDITION SUSPENDED', 'A moment outside time', 'resume')}<p>${LEVELS[g.levelIndex].name} · ${formatTime(g.remaining)} remaining · ${Math.round(g.player.hp)} health</p><div class="menu-nav">${this.button('Resume expedition', 'resume', true)}${this.button('Save expedition', 'save')}${this.button('World navigator', 'navigator')}${this.button('Field manual', 'manual')}<div class="mobile-atlas">${this.button('World atlas', 'atlas')}</div>${this.button('Settings', 'settings')}${this.button('Return to main menu', 'quit')}</div><p class="small-note">The campaign clock is paused. Progress saves automatically during play.</p>`,
      );
    } else if (screen === 'manual') {
      const rows = [
        ['Move', 'W A S D / ARROWS'],
        ['Turn', 'MOUSE / ← →'],
        ['Strafe', 'Z / X'],
        ['Fire', 'CLICK / SPACE'],
        ['Switch weapon', 'ENTER / WHEEL'],
        ['Choose weapon', '1 – 6'],
        ['Jump', 'RIGHT ALT / J'],
        ['Sprint', 'SHIFT'],
        ['Enter rift', 'E'],
        ['Full map after map pod', 'M'],
        ['Toggle radar', 'TAB'],
        ['Pause', 'P / ESC'],
        ['Force field', 'F'],
        ['Time freeze', 'T'],
        ['Smart bomb', 'G'],
        ['Restore health with life force', 'V'],
      ];
      html = this.layout(
        `${this.head('FIELD MANUAL', 'Survive the fracture')}<p>Collect all three key pods, locate the violet rift, and press E nearby. Each jump leads to the next world. Defeat Eddie in the fourteenth world.</p><div class="control-grid">${rows.map(([a, b]) => `<div class="control-row"><span>${a}</span><kbd>${b}</kbd></div>`).join('')}</div><h3>Know your equipment</h3><p>Rail guns hit instantly. Super rail shots pierce aligned enemies. Plasma travels quickly. Missiles explode and can hurt you at close range. Guided missiles turn toward a visible target. The tractor beam pulls nearby enemies and restores a small amount of health on a hit.</p><h3>Read the battlefield</h3><p>Injured enemies may retreat and seek health. Sentries favour ranged fire. Guardians defend their territory. Frozen enemies cannot act, but shots already in flight keep moving. The map does not pause the clock.</p><p class="small-note">Classic controls in Settings restore Q / A for looking and disable WASD movement. On touch devices use the directional, turn, FIRE, USE, WEAPON, and MAP buttons. Pod controls are also tappable in the HUD.</p>`,
        true,
      );
    } else if (screen === 'settings') {
      html = this.layout(
        `${this.head('EXPEDITION CONFIGURATION', 'Settings')}<div class="settings-grid"><label class="field">Effects and master volume <output id="volume-out">${Math.round(g.settings.volume * 100)}%</output><input data-setting="volume" aria-label="Master volume" type="range" min="0" max="1" step=".05" value="${g.settings.volume}"></label><label class="field">Ambient music <output id="music-out">${Math.round(g.settings.music * 100)}%</output><input data-setting="music" aria-label="Music volume" type="range" min="0" max="1" step=".05" value="${g.settings.music}"></label><label class="field">Mouse sensitivity <output id="sensitivity-out">${g.settings.sensitivity.toFixed(1)}</output><input data-setting="sensitivity" aria-label="Mouse sensitivity" type="range" min=".3" max="3" step=".1" value="${g.settings.sensitivity}"></label><label class="field">Field of view <output id="fov-out">${g.settings.fov}°</output><input data-setting="fov" aria-label="Field of view" type="range" min="60" max="90" step="5" value="${g.settings.fov}"></label><label class="field">Difficulty for new campaigns<select data-setting="difficulty">${Object.entries(
          DIFFICULTY,
        )
          .map(
            ([k, v]) =>
              `<option value="${k}" ${g.settings.difficulty === k ? 'selected' : ''}>${v.label}</option>`,
          )
          .join(
            '',
          )}</select></label><label class="field">Keyboard controls<select data-setting="controls"><option value="modern" ${g.settings.controls === 'modern' ? 'selected' : ''}>Modern — WASD and mouse</option><option value="classic" ${g.settings.controls === 'classic' ? 'selected' : ''}>Classic — arrows, Z / X, Q / A</option></select></label><label class="field">Graphics quality<select data-setting="quality"><option value="performance" ${g.settings.quality === 'performance' ? 'selected' : ''}>Performance — lower resolution</option><option value="balanced" ${g.settings.quality === 'balanced' ? 'selected' : ''}>Balanced — recommended</option><option value="high" ${g.settings.quality === 'high' ? 'selected' : ''}>High — dynamic shadows</option></select></label><label class="field check-field"><input data-setting="showHints" type="checkbox" ${g.settings.showHints ? 'checked' : ''}>Show objective direction marker</label><label class="field check-field"><input data-setting="reducedMotion" type="checkbox" ${g.settings.reducedMotion ? 'checked' : ''}>Reduce weapon sway and character animation</label></div><p class="small-note">Settings save on change. Difficulty remains fixed for an existing campaign. All audio is synthesized locally.</p>`,
      );
    } else if (screen === 'atlas') {
      const selected = this.atlasIndex || 0,
        l = LEVELS[selected],
        t = THEMES[selected];
      html = this.layout(
        `${this.head('EXPEDITION ATLAS', 'A fracture across the universe')}<div class="atlas-detail"><span class="eyebrow">${l.zone} · DESTINATION ${selected + 1}</span><h2>${l.name}</h2><p>${t.lore}</p><span class="landmark">LANDMARK · ${t.landmark}</span></div><div class="atlas-grid">${LEVELS.map((world, i) => `<button data-action="preview-${i}" class="atlas-world ${i === selected ? 'selected' : ''}" aria-pressed="${i === selected}" style="--world-accent:${THEMES[i].accent}"><span>${String(i + 1).padStart(2, '0')}</span>${world.name}</button>`).join('')}</div><p class="small-note">Select a world to preview its environment. The expedition visits all fourteen in order.</p>`,
        true,
      );
    } else if (screen === 'navigator') {
      html = this.layout(
        `${this.head('WORLD NAVIGATOR', 'Fourteen fractured worlds')}<p>Recover each world's keys to open the next destination. Your current expedition is marked below.</p><div class="world-list">${LEVELS.map((l, i) => `<div class="world-card ${i === g.levelIndex ? 'current' : g.visited.includes(i) ? 'done' : 'locked'}"><span class="number">${String(i + 1).padStart(2, '0')}</span><div><strong>${l.name}</strong><small>${i === g.levelIndex ? 'CURRENT LOCATION' : g.visited.includes(i) ? 'RIFT STABILIZED' : 'AWAITING DISCOVERY'} · ${l.zone}</small></div></div>`).join('')}</div>`,
        true,
      );
    } else if (screen === 'complete') {
      html = this.layout(
        `<span class="eyebrow">RIFT STABILIZED · WORLD ${g.levelIndex + 1} OF 14</span><h1>${LEVELS[g.levelIndex].name} survived</h1><p>Three key pods recovered. The fracture opens toward <strong>${LEVELS[g.levelIndex + 1].name}</strong>.</p><div class="stats-row"><div><span class="eyebrow">TIME REMAINING</span><strong>${formatTime(g.remaining)}</strong></div><div><span class="eyebrow">CAMPAIGN SCORE</span><strong>${g.score}</strong></div><div><span class="eyebrow">ENEMIES DEFEATED</span><strong>${g.kills}</strong></div></div><p>${LEVELS[g.levelIndex + 1].tag}. Your equipment carries forward, health recovers by 25, and minimum ammunition is replenished on arrival.</p>${this.button('Travel to ' + LEVELS[g.levelIndex + 1].name, 'next', true)}<p class="small-note">The clock is paused on this screen. Your completed world is saved. You can reload and continue from this departure screen.</p>`,
      );
    } else if (screen === 'dead') {
      html = this.layout(
        `<span class="eyebrow">TIMELINE INTERRUPTED</span><h1>Not your last chance</h1><p>${g.lives} ${g.lives === 1 ? 'life remains' : 'lives remain'}. Reconstitute at the start of ${LEVELS[g.levelIndex].name}. The world and its keys reset; campaign equipment stays with you.</p><p>Reconstitution costs <strong>30 seconds</strong>.</p>${this.button('Reconstitute', 'respawn', true)}${this.button('Abandon expedition', 'abandon')}`,
      );
    } else if (screen === 'victory' || screen === 'gameover') {
      const won = screen === 'victory';
      html = this.layout(
        `<span class="eyebrow">${won ? 'FRACTURE CLOSED' : 'EXPEDITION ENDED'}</span><h1>${won ? 'You outran oblivion' : 'Eddie claims the timeline'}</h1><p>${won ? 'Eddie is defeated. Fourteen worlds are free of the fracture. For the first time, there is no need to hurry.' : escape(g.reason || 'The expedition ended.')}</p><div class="stats-row"><div><span class="eyebrow">FINAL SCORE</span><strong>${g.score}</strong></div><div><span class="eyebrow">WORLD REACHED</span><strong>${g.levelIndex + 1}/14</strong></div><div><span class="eyebrow">ENEMIES DEFEATED</span><strong>${g.kills}</strong></div></div><p>${won ? 'Time bonus included · ' + formatTime(g.remaining) + ' remaining' : 'Your result has been added to expedition records.'}</p><div class="panel-actions">${this.button('Play again', 'intro', true)}${this.button('Main menu', 'menu')}</div>`,
      );
    } else if (screen === 'records') {
      const stored = g.storage.read().records;
      const data = (Array.isArray(stored) ? stored : []).filter(
        (r) =>
          r &&
          typeof r === 'object' &&
          Number.isFinite(r.score) &&
          Number.isInteger(r.level) &&
          r.level >= 0 &&
          r.level < 14,
      );
      html = this.layout(
        `${this.head('LOCAL ARCHIVE', 'Expedition records')}<p>Your eight highest-scoring expeditions, saved on this browser.</p>${data.length ? data.map((r, i) => `<div class="record"><span>${i + 1}</span><span class="${r.won ? 'win' : ''}">${r.won ? 'FRACTURE CLOSED' : escape(LEVELS[r.level]?.name || 'Unknown')}</span><span>${Number(r.score) || 0} PTS</span><span>${formatTime(r.time)}</span></div>`).join('') : '<p>No expeditions recorded yet. Your first journey starts in Jurassic Earth.</p>'}`,
      );
    } else if (screen === 'credits') {
      html = this.layout(
        `${this.head('ABOUT', 'A lost expedition reborn')}<p>A standalone browser redevelopment inspired by the preserved 1997 Melt game from Virtual Studios. Its timed journey, pods, reactive enemies, and Eddie encounter guide this implementation.</p><p>This version uses newly generated maps, locally generated 3D environments and animated mesh characters, and synthesized audio. It does not include the original commercial assets, soundtrack, or videos. It is not an exact recreation of the historical game.</p><p>Original game and character rights remain with their respective owners. This local project does not establish permission for public or commercial use of the Melt name or characters.</p>`,
      );
    }
    this.overlay.innerHTML = html;
    requestAnimationFrame(() => {
      if (!this.overlay.classList.contains('hidden'))
        this.overlay.querySelector('button:not([disabled])')?.focus({ preventScroll: true });
    });
  }
  action(action) {
    const g = this.g;
    g.audio.unlock();
    if (action.startsWith('preview-')) {
      this.atlasIndex = +action.slice(8);
      this.onAction(action);
      this.show('atlas');
      return;
    }
    if (action === 'new') {
      if (g.storage.load()) this.show('confirm-new');
      else this.show('intro');
      return;
    }
    if (action === 'start') {
      g.newGame();
      this.onAction('capture');
      return;
    }
    if (action === 'continue') {
      if (g.continueGame()) this.onAction('capture');
      return;
    }
    if (action === 'resume') {
      g.resume();
      this.onAction('capture');
      return;
    }
    if (action === 'next') {
      g.nextLevel();
      this.onAction('capture');
      return;
    }
    if (action === 'respawn') {
      g.respawn();
      this.onAction('capture');
      return;
    }
    if (action === 'save') {
      this.notice(g.storage.save(g) ? 'Expedition saved.' : g.storage.error);
      const button = this.overlay.querySelector('[data-action="save"]');
      if (button)
        button.firstChild.textContent = g.storage.error ? 'SAVE UNAVAILABLE' : 'EXPEDITION SAVED';
      return;
    }
    if (action === 'quit') {
      g.toMenu();
      return;
    }
    if (action === 'abandon') {
      g.finish(false, 'The expedition was abandoned.');
      return;
    }
    if (action === 'back') {
      if (g.state === 'paused') this.show('pause');
      else this.show('menu');
      return;
    }
    if (action === 'menu') {
      g.toMenu();
      return;
    }
    this.show(action);
  }
  setting(e) {
    const key = e.target.dataset.setting;
    if (!key) return;
    const value =
      e.target.type === 'checkbox'
        ? e.target.checked
        : e.target.type === 'range'
          ? +e.target.value
          : e.target.value;
    this.g.settings[key] = value;
    this.g.audio.settings = this.g.settings;
    this.g.storage.setSettings(this.g.settings);
    const out = document.getElementById(key + '-out');
    if (out)
      out.textContent =
        key === 'volume' || key === 'music'
          ? Math.round(value * 100) + '%'
          : key === 'fov'
            ? value + '°'
            : Number(value).toFixed(1);
  }
  notice(text) {
    const el = document.getElementById('notices');
    el.textContent = text;
    el.style.opacity = 1;
    this.noticeTime = 4;
  }
  update(dt) {
    const g = this.g;
    this.noticeTime -= dt;
    this.hitTime -= dt;
    document.getElementById('notices').style.opacity = this.noticeTime > 0 ? 1 : 0;
    document.getElementById('hit-marker').style.opacity = this.hitTime > 0 ? 1 : 0;
    if (!g.world) return;
    this.elapsed += dt;
    if (this.elapsed < 0.08 && dt) return;
    this.elapsed = 0;
    const p = g.player;
    const heading = ((((p.a * 180) / Math.PI + 90) % 360) + 360) % 360;
    document.getElementById('compass-heading').textContent =
      String(Math.round(heading)).padStart(3, '0') +
      '° ' +
      ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(heading / 45) % 8];
    const target = this.r.target?.(g);
    document.getElementById('target-info').classList.toggle('hidden', !target || g.mapOpen);
    if (target) {
      document.getElementById('target-name').textContent =
        target.role === 'boss' ? 'EDDIE' : LEVELS[g.levelIndex].enemy;
      document.getElementById('target-health').value = target.hp / target.maxHp;
    }
    const objective =
      g.levelIndex === 13
        ? g.world.enemies.find((e) => e.role === 'boss' && !e.dead)
        : !p.map
          ? g.world.pickups.find((i) => i.type === 'map' && !i.taken)
          : g.world.pickups
              .filter((i) => i.type === 'key' && !i.taken)
              .sort(
                (a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
              )[0] || g.world.portal;
    const waypoint = document.getElementById('waypoint');
    waypoint.classList.toggle(
      'hidden',
      !g.settings.showHints || !objective || g.mapOpen || g.state !== 'playing',
    );
    if (objective) {
      const a = Math.atan2(objective.y - p.y, objective.x - p.x) - p.a;
      const angle = Math.atan2(Math.sin(a), Math.cos(a));
      const dx = Math.max(-0.42, Math.min(0.42, angle / ((g.settings.fov * Math.PI) / 180)));
      waypoint.style.left = 50 + dx * 100 + '%';
      document.getElementById('waypoint-label').textContent =
        objective.role === 'boss'
          ? 'EDDIE'
          : objective.type === 'map'
            ? 'MAP POD'
            : objective.type === 'key'
              ? ['AMBER KEY', 'JADE KEY', 'AZURE KEY'][objective.key]
              : 'EXIT RIFT';
      document.getElementById('waypoint-distance').textContent =
        Math.round(Math.hypot(objective.x - p.x, objective.y - p.y) * 3) +
        ' m ' +
        (Math.abs(angle) > 1.2 ? (angle > 0 ? '→' : '←') : '');
    }
    document.getElementById('zone').textContent =
      `${String(g.levelIndex + 1).padStart(2, '0')} / 14 · ${LEVELS[g.levelIndex].zone}`;
    document.getElementById('level-title').textContent = LEVELS[g.levelIndex].name;
    document.getElementById('clock').textContent = formatTime(g.remaining);
    document.querySelector('.clock-block').classList.toggle('danger', g.remaining < 300);
    document.getElementById('health').textContent = Math.ceil(p.hp);
    document.getElementById('health-meter').value = p.hp;
    document.querySelector('.health-stat').classList.toggle('low', p.hp < 30);
    document.getElementById('lives').textContent = `${g.lives} ${g.lives === 1 ? 'LIFE' : 'LIVES'}`;
    document.getElementById('weapon-name').textContent = WEAPONS[p.weapon].name;
    document.getElementById('ammo').textContent = p.ammo[p.weapon];
    document.getElementById('ammo-max').textContent = '/ ' + WEAPONS[p.weapon].max;
    document.getElementById('score').textContent = String(g.score).padStart(6, '0');
    stableHTML(
      'key-seals',
      p.keys.map(
        (v, i) =>
          `<span class="seal ${v ? 'collected' : ''}" style="--key-color:${KEY_COLORS[i]}" aria-label="${['Amber', 'Jade', 'Azure'][i]} key ${v ? 'collected' : 'missing'}"></span>`,
      )
      .join(''),
    );
    document.getElementById('objective-text').textContent =
      g.levelIndex === 13
        ? 'Find and defeat Eddie'
        : p.keys.every(Boolean)
          ? 'Find the violet rift · press E to travel'
          : `Recover the three key pods · ${p.keys.filter(Boolean).length}/3`;
    const abilities = [
      ['shield', 'F', 'Force field'],
      ['freeze', 'T', 'Time freeze'],
      ['bomb', 'G', 'Smart bomb'],
      ['life', 'V', 'Life force'],
    ];
    stableHTML(
      'abilities',
      abilities
        .map(
          ([id, key, name]) =>
            `<button class="ability icon-button ${!g.abilities[id] ? 'empty' : ''} ${p[id] > 0 ? 'active' : ''}" data-ability="${id}" aria-label="${name}, ${g.abilities[id]} available"><kbd>${key}</kbd>${p[id] > 0 ? Math.ceil(p[id]) + 's' : g.abilities[id]}</button>`,
        )
        .join(''),
    );
    stableHTML(
      'weapon-belt',
      WEAPONS.map(
        (w, i) =>
          `<button data-weapon="${i}" class="weapon-slot ${i === p.weapon ? 'selected' : ''} ${!p.owned[i] ? 'locked' : ''}" ${!p.owned[i] ? 'disabled' : ''}>${i + 1} ${w.short}</button>`,
      ).join(''),
    );
    const near = Math.hypot(p.x - g.world.portal.x, p.y - g.world.portal.y) < 1.5;
    document
      .getElementById('interaction')
      .classList.toggle('hidden', !near || g.state !== 'playing');
    document.querySelector('#interaction span').textContent =
      g.levelIndex === 13
        ? 'Defeat Eddie'
        : p.keys.every(Boolean)
          ? 'Enter the rift'
          : 'Three key pods required';
    document.getElementById('radar').classList.toggle('hidden', !g.radar);
    if (g.radar) this.r.map(document.getElementById('radar-map'), g);
    document
      .getElementById('map-panel')
      .classList.toggle('hidden', !g.mapOpen || g.state !== 'playing');
    if (g.mapOpen) {
      document.getElementById('map-title').textContent = LEVELS[g.levelIndex].name;
      this.r.map(document.getElementById('full-map'), g, true);
    }
    const boss = g.world.enemies.find((e) => e.role === 'boss' && !e.dead);
    document.getElementById('boss-bar').classList.toggle('hidden', !boss);
    if (boss) document.getElementById('boss-health').value = boss.hp / boss.maxHp;
  }
}
