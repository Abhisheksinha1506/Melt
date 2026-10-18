import * as THREE from '../vendor/three/three.module.js';

// All art is generated locally as real meshes. Coordinates use Y as elevation.
export function material(color, metalness = 0, roughness = 0.8) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, flatShading: true });
}

export function emissive(color, intensity = 1.5) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.35,
  });
}

export function mesh(parent, geometry, mat, position = [0, 0, 0], scale = [1, 1, 1]) {
  const object = new THREE.Mesh(geometry, mat);
  object.position.set(...position);
  object.scale.set(...scale);
  object.castShadow = true;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}

export function box(parent, mat, position, scale) {
  return mesh(parent, new THREE.BoxGeometry(1, 1, 1), mat, position, scale);
}

export function cylinder(parent, mat, position, radius = 0.1, height = 0.5, segments = 8) {
  return mesh(parent, new THREE.CylinderGeometry(radius, radius, height, segments), mat, position);
}

function limb(parent, mat, x, y, length, width = 0.1) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, 0);
  parent.add(pivot);
  box(pivot, mat, [0, -length / 2, 0], [width, length, width * 1.2]);
  return pivot;
}

export function enemyModel(enemy, theme) {
  const group = new THREE.Group();
  const body = material(enemy.role === 'boss' ? '#6e6579' : theme.stone, 0.22, 0.65);
  const dark = material('#1c2c33', 0.5, 0.5);
  const pale = material('#d7c5a0', 0.05, 0.55);
  const glow = emissive(enemy.role === 'boss' ? '#f09bbc' : '#ff966a', 2.5);
  const limbs = [];
  const head = new THREE.Group();
  group.add(head);
  const drone = enemy.shape === 'drone';
  const crawler = enemy.shape === 'crawler';
  const raptor = enemy.shape === 'raptor';

  if (drone) {
    head.position.y = 0.7;
    mesh(head, new THREE.IcosahedronGeometry(0.23, 0), body);
    mesh(head, new THREE.TorusGeometry(0.31, 0.035, 5, 18), dark).rotation.x = Math.PI / 2;
    box(head, glow, [0, 0, 0.2], [0.23, 0.05, 0.04]);
    for (const side of [-1, 1]) {
      box(head, dark, [side * 0.33, -0.04, 0], [0.25, 0.05, 0.16]);
      cylinder(head, glow, [side * 0.4, -0.08, 0], 0.075, 0.04);
    }
    group.userData.drone = true;
  } else if (raptor || crawler) {
    box(group, body, [0, 0.42, -0.06], [0.32, 0.32, 0.63]);
    mesh(group, new THREE.ConeGeometry(0.13, 0.65, 5), body, [0, 0.4, -0.65]).rotation.x =
      -Math.PI / 2;
    head.position.set(0, 0.58, 0.3);
    box(head, body, [0, 0.02, 0], [0.25, 0.23, 0.3]);
    box(head, body, [0, -0.035, 0.2], [0.2, 0.12, 0.25]);
    box(head, dark, [0, -0.075, 0.25], [0.2, 0.02, 0.2]);
    for (const side of [-1, 1]) {
      box(head, glow, [side * 0.128, 0.06, 0.09], [0.018, 0.045, 0.07]);
      for (let i = 0; i < 3; i++) {
        mesh(head, new THREE.ConeGeometry(0.018, 0.07, 3), pale, [
          side * 0.08,
          -0.08,
          0.15 + i * 0.065,
        ]).rotation.z = Math.PI;
      }
      const leg = limb(group, body, side * 0.19, 0.43, 0.3, 0.1);
      box(leg, pale, [0, -0.31, 0.06], [0.13, 0.05, 0.22]);
      limbs.push(leg);
      const arm = limb(group, body, side * 0.19, 0.54, 0.2, 0.055);
      arm.position.z = 0.15;
      arm.rotation.x = -0.5;
    }
    if (crawler) group.scale.set(1.2, 0.8, 1.1);
  } else {
    const brute = enemy.shape === 'brute';
    const boss = enemy.role === 'boss';
    box(group, dark, [0, 0.4, 0], [0.27, 0.2, 0.2]);
    box(group, body, [0, 0.69, 0], [brute ? 0.52 : 0.39, 0.44, 0.24]);
    box(group, pale, [0, 0.76, 0.13], [0.25, 0.035, 0.025]);
    mesh(group, new THREE.OctahedronGeometry(0.055), glow, [0, 0.65, 0.15]);
    head.position.y = 1.02;
    box(head, body, [0, 0, 0], [0.24, 0.25, 0.23]);
    box(head, dark, [0, 0, 0.12], [0.22, 0.1, 0.025]);
    for (const side of [-1, 1]) {
      box(head, glow, [side * 0.065, 0.025, 0.14], [0.065, 0.025, 0.018]);
      const leg = limb(group, dark, side * 0.115, 0.43, 0.35, 0.12);
      box(leg, body, [0, -0.2, 0.02], [0.13, 0.12, 0.15]);
      box(leg, dark, [0, -0.34, 0.055], [0.14, 0.08, 0.23]);
      limbs.push(leg);
      const arm = limb(group, body, side * 0.275, 0.87, 0.36, 0.13);
      mesh(group, new THREE.IcosahedronGeometry(0.14, 0), body, [side * 0.27, 0.88, 0]);
      limbs.push(arm);
      if (boss) {
        const horn = mesh(head, new THREE.ConeGeometry(0.065, 0.35, 5), pale, [
          side * 0.18,
          0.15,
          -0.03,
        ]);
        horn.rotation.z = -side * 0.65;
        mesh(group, new THREE.ConeGeometry(0.08, 0.28, 4), pale, [
          side * 0.38,
          0.96,
          0,
        ]).rotation.z = -side * 0.7;
      }
    }
    if (enemy.role !== 'hunter') {
      box(group, dark, [0.28, 0.51, 0.2], [0.12, 0.12, 0.4]);
      box(group, glow, [0.28, 0.52, 0.42], [0.07, 0.04, 0.025]);
    }
    if (boss) {
      group.scale.setScalar(1.65);
      for (let i = 0; i < 5; i++)
        box(head, pale, [(i - 2) * 0.035, -0.075, 0.14], [0.02, 0.055, 0.025]);
    }
  }

  const shadow = mesh(
    group,
    new THREE.CircleGeometry(0.3, 16),
    new THREE.MeshBasicMaterial({
      color: '#030a0f',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
    [0, 0.012, 0],
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.castShadow = false;
  group.userData = { ...group.userData, limbs, head, body, baseScale: group.scale.clone(), shadow };
  return group;
}

export function weaponModel(index, color) {
  const root = new THREE.Group();
  const dark = material('#34454d', 0.2, 0.5);
  const steel = material('#92a6a7', 0.35, 0.4);
  const trim = material('#bc9c67', 0.3, 0.4);
  const glow = emissive(color, 0.8);
  box(root, dark, [0, -0.025, 0.03], [0.14, 0.13, 0.32]);
  box(root, steel, [0, 0.04, -0.015], [0.12, 0.04, 0.26]);
  box(root, dark, [0, -0.13, 0.13], [0.065, 0.18, 0.09]).rotation.x = -0.25;
  box(root, trim, [0, -0.075, 0.15], [0.15, 0.035, 0.05]);
  box(root, glow, [0.072, 0.005, 0.05], [0.008, 0.025, 0.11]);
  box(root, glow, [-0.072, 0.005, 0.05], [0.008, 0.025, 0.11]);

  if (index === 2 || index === 4) {
    for (const side of index === 4 ? [-1, 1] : [0]) {
      const barrel = cylinder(
        root,
        dark,
        [side * 0.065, 0.015, -0.19],
        index === 4 ? 0.065 : 0.085,
        0.36,
        10,
      );
      barrel.rotation.x = Math.PI / 2;
      const rim = mesh(
        root,
        new THREE.TorusGeometry(index === 4 ? 0.055 : 0.075, 0.012, 5, 12),
        trim,
        [side * 0.065, 0.015, -0.37],
      );
      rim.rotation.x = 0;
      box(root, glow, [side * 0.065, 0.015, -0.375], [0.04, 0.04, 0.01]);
    }
    box(root, steel, [0, 0.11, -0.04], [0.09, 0.06, 0.12]);
  } else if (index === 1 || index === 5) {
    const barrel = cylinder(root, steel, [0, 0, -0.17], 0.055, 0.25);
    barrel.rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) {
      mesh(
        root,
        new THREE.TorusGeometry(0.07 + (index === 5 ? i * 0.012 : 0), 0.012, 5, 16),
        glow,
        [0, 0, -0.1 - i * 0.065],
      );
    }
    mesh(root, new THREE.IcosahedronGeometry(0.042), glow, [0, 0, -0.3]);
  } else {
    for (const side of [-1, 1]) {
      box(root, steel, [side * 0.037, 0.01, -0.19], [0.025, 0.035, index === 3 ? 0.43 : 0.3]);
      box(root, glow, [side * 0.022, 0.01, -0.2], [0.009, 0.015, 0.24]);
    }
    box(root, dark, [0, 0.085, -0.03], [0.04, 0.055, 0.1]);
    box(root, glow, [0, 0.115, -0.03], [0.018, 0.008, 0.025]);
  }
  // Low-poly gloved hands anchor the weapon in the player's body.
  const glove = material('#35474a', 0.1, 0.9);
  box(root, glove, [0.035, -0.115, 0.15], [0.085, 0.12, 0.09]);
  box(root, glove, [-0.075, -0.075, -0.06], [0.075, 0.085, 0.13]).rotation.z = -0.2;
  const muzzle = new THREE.Group();
  muzzle.position.set(0, 0.01, index === 3 ? -0.43 : -0.38);
  root.add(muzzle);
  const flash = mesh(
    muzzle,
    new THREE.IcosahedronGeometry(0.09, 0),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }),
    [0, 0, -0.04],
    [0.7, 0.7, 1.8],
  );
  const light = new THREE.PointLight(color, 0, 3);
  muzzle.add(light);
  root.userData = { muzzle, flash, light };
  return root;
}

export function podModel(item, color) {
  const group = new THREE.Group();
  const dark = material('#35474f', 0.2, 0.5);
  const trim = material('#9eafac', 0.3, 0.4);
  const glow = emissive(color, 0.7);
  cylinder(group, dark, [0, 0.055, 0], 0.2, 0.11, 8);
  cylinder(group, glow, [0, 0.115, 0], 0.155, 0.018, 8);
  const floating = new THREE.Group();
  floating.position.y = 0.4;
  group.add(floating);
  mesh(floating, new THREE.OctahedronGeometry(0.16, 0), glow, [0, 0, 0], [1, 1.5, 1]);
  const ring = mesh(floating, new THREE.TorusGeometry(0.2, 0.012, 4, 16), trim);
  ring.rotation.x = Math.PI / 2.5;
  if (item.type === 'health') {
    box(floating, dark, [0, 0, 0.145], [0.15, 0.05, 0.02]);
    box(floating, dark, [0, 0, 0.145], [0.05, 0.15, 0.02]);
  }
  group.userData.floating = floating;
  return group;
}

export function portalModel() {
  const root = new THREE.Group();
  const stone = material('#343f4d', 0.65, 0.45);
  const glow = emissive('#c698ff', 2);
  cylinder(root, stone, [0, 0.08, 0], 0.75, 0.16, 20);
  const ring = mesh(root, new THREE.TorusGeometry(0.64, 0.075, 8, 48), stone, [0, 0.86, 0]);
  const inner = mesh(root, new THREE.TorusGeometry(0.58, 0.018, 5, 48), glow, [0, 0.86, 0.025]);
  const surface = mesh(
    root,
    new THREE.CircleGeometry(0.56, 48),
    new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      uniforms: { time: { value: 0 }, unlocked: { value: 0 } },
      vertexShader:
        'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 vUv; uniform float time; uniform float unlocked; void main(){vec2 p=vUv*2.-1.;float r=length(p);float a=atan(p.y,p.x);float waves=sin(r*28.-time*3.+sin(a*4.+time)*2.)*.5+.5;vec3 col=mix(vec3(.09,.06,.2),vec3(.54,.27,.85),waves);col+=pow(r,5.)*vec3(.45,.32,.65);col=mix(col*.4,col,unlocked*.65+.35);gl_FragColor=vec4(col,.85);}',
    }),
    [0, 0.86, 0.008],
  );
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    box(
      root,
      glow,
      [Math.sin(a) * 0.68, 0.86 + Math.cos(a) * 0.68, 0.035],
      [0.045, 0.07, 0.04],
    ).rotation.z = -a;
  }
  root.userData = { ring, inner, surface };
  return root;
}
