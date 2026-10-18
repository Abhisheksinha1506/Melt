import * as THREE from '../vendor/three/three.module.js';
import { THEMES } from './config.js';
import { rng, groundHeight } from './world.js';
import { material, emissive, mesh, box, cylinder } from './models.js';

function surfaceTexture(theme, type, seed) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d'),
    random = rng(seed);
  c.fillStyle = type === 'floor' ? theme.floor : theme.stone;
  c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const n = random();
    c.fillStyle =
      n > 0.5 ? `rgba(255,255,255,${random() * 0.09})` : `rgba(0,0,0,${random() * 0.14})`;
    c.fillRect(random() * 256, random() * 256, 1 + random() * 4, 1 + random() * 3);
  }
  if (type === 'wall') {
    if (['facility', 'alien', 'solar', 'vega', 'hyper'].includes(theme.kind)) {
      c.strokeStyle = '#0b21294d';
      c.lineWidth = 4;
      c.strokeRect(7, 7, 242, 242);
      c.fillStyle = '#0b212965';
      for (let i = 0; i < 6; i++) c.fillRect(38 + i * 31, 174, 15, 43);
      c.fillStyle = theme.accent;
      c.fillRect(22, 34, 5, 65);
      c.fillRect(229, 115, 5, 65);
    } else if (theme.kind === 'ship') {
      c.fillStyle = '#182a3455';
      for (let y = 0; y < 256; y += 64) c.fillRect(0, y, 256, 3);
      for (let y = 12; y < 256; y += 64)
        for (const x of [14, 242]) {
          c.fillStyle = '#ccba8b';
          c.beginPath();
          c.arc(x, y, 3, 0, Math.PI * 2);
          c.fill();
        }
    } else if (theme.kind === 'ice') {
      c.strokeStyle = '#d7efff77';
      c.lineWidth = 2;
      for (let i = 0; i < 16; i++) {
        c.beginPath();
        c.moveTo(random() * 256, 0);
        c.lineTo(random() * 256, 256);
        c.stroke();
      }
    } else {
      c.strokeStyle = '#16222b40';
      c.lineWidth = 3;
      for (let y = 0; y < 256; y += 64) {
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(256, y);
        c.stroke();
        for (let x = y % 128 ? 64 : 0; x < 256; x += 128) {
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x, y + 64);
          c.stroke();
        }
      }
      if (theme.kind === 'jungle') {
        c.fillStyle = '#244a394d';
        for (let i = 0; i < 130; i++) c.fillRect(random() * 256, random() * 256, 6, random() * 25);
      }
    }
  } else if (['ship', 'facility', 'solar', 'vega', 'hyper'].includes(theme.kind)) {
    c.strokeStyle = '#12263155';
    c.lineWidth = 3;
    c.strokeRect(0, 0, 256, 256);
    for (let i = 0; i < 5; i++) {
      c.fillStyle = '#16283140';
      c.fillRect(28, 35 + i * 40, 200, 2);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function createSky(scene, theme, index) {
  const sky = mesh(
    scene,
    new THREE.SphereGeometry(95, 24, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color(theme.sky[0]) },
        bottom: { value: new THREE.Color(theme.sky[1]) },
      },
      vertexShader:
        'varying vec3 vPosition;void main(){vPosition=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec3 vPosition;uniform vec3 top;uniform vec3 bottom;void main(){float h=clamp(normalize(vPosition).y,0.,1.);gl_FragColor=vec4(mix(bottom,top,pow(h,.55)),1.);}',
    }),
    [11, 0, 11],
  );
  sky.castShadow = sky.receiveShadow = false;
  const sun = mesh(
    scene,
    new THREE.SphereGeometry(index === 5 ? 3.8 : 2.2, 20, 12),
    new THREE.MeshBasicMaterial({ color: index === 5 ? '#7296ba' : theme.sun }),
    [40, 23, -38],
  );
  if (index === 5) {
    const earthRing = mesh(
      scene,
      new THREE.TorusGeometry(3.9, 0.08, 4, 48),
      new THREE.MeshBasicMaterial({ color: '#b7dfff' }),
      [40, 23, -38],
    );
    earthRing.lookAt(11, 0, 11);
  }
  if (index >= 5) {
    const random = rng(777),
      points = [];
    for (let i = 0; i < 350; i++) {
      const a = random() * Math.PI * 2,
        h = 0.1 + random() * 0.9,
        r = 80 * Math.sqrt(1 - h * h);
      points.push(11 + Math.cos(a) * r, h * 80, 11 + Math.sin(a) * r);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    scene.add(
      new THREE.Points(
        geo,
        new THREE.PointsMaterial({
          color: '#d7e4f1',
          size: 0.12,
          sizeAttenuation: true,
          fog: false,
        }),
      ),
    );
  }
  return sun;
}

function tree(parent, x, z, random, theme, scale = 1) {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.scale.setScalar(scale);
  parent.add(root);
  const bark = material('#4c5343'),
    leaf = material(theme.kind === 'alien' ? '#739a6b' : '#3e674f');
  cylinder(root, bark, [0, 1.6, 0], 0.16, 3.2, 7);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + random();
    const branch = cylinder(
      root,
      bark,
      [Math.cos(a) * 0.36, 2 + i * 0.35, Math.sin(a) * 0.36],
      0.06,
      1.15,
      5,
    );
    branch.rotation.z = 0.8;
    branch.rotation.y = a;
    mesh(
      root,
      new THREE.IcosahedronGeometry(0.85, 0),
      leaf,
      [Math.cos(a) * 0.65, 2.5 + i * 0.32, Math.sin(a) * 0.65],
      [1.3, 0.45, 1],
    );
  }
  mesh(root, new THREE.IcosahedronGeometry(0.9, 0), leaf, [0, 3.6, 0], [1.2, 0.65, 1.1]);
}

function crystal(parent, x, y, z, theme, random, scale = 1) {
  const mat = material(theme.stone, 0.3, 0.3),
    shine = emissive(theme.accent, 0.5);
  for (let i = 0; i < 3; i++) {
    const h = (0.55 + random() * 0.8) * scale;
    const shard = mesh(parent, new THREE.ConeGeometry(0.16 * scale, h, 5), i === 0 ? shine : mat, [
      x + (random() - 0.5) * 0.45,
      y + h / 2,
      z + (random() - 0.5) * 0.45,
    ]);
    shard.rotation.z = (random() - 0.5) * 0.5;
  }
}

function landmark(scene, theme, index) {
  const stone = material(theme.stone, 0.2),
    trim = material(theme.accent, 0.45, 0.5),
    glow = emissive(theme.accent, 1.2);
  // Landmarks sit beyond the enclosing collision boundary so no decorative prop blocks a route.
  const root = new THREE.Group();
  root.position.set(11, 0, -4);
  scene.add(root);
  if (theme.kind === 'egypt') {
    mesh(root, new THREE.ConeGeometry(7, 8, 4), stone, [0, 4, -4]).rotation.y = Math.PI / 4;
    mesh(root, new THREE.ConeGeometry(1.3, 1.5, 4), trim, [0, 7.4, -4]).rotation.y = Math.PI / 4;
    for (const x of [-7, 7]) {
      box(root, stone, [x, 2, 1], [0.75, 4, 0.75]);
      mesh(root, new THREE.ConeGeometry(0.53, 0.7, 4), trim, [x, 4.35, 1]).rotation.y = Math.PI / 4;
    }
  } else if (theme.kind === 'ship') {
    for (const x of [-4, 0, 4]) {
      cylinder(root, material('#a47543'), [x, 3.2, -3], 1, 5.3, 12);
      cylinder(root, material('#252c32'), [x, 5.9, -3], 1.02, 0.4, 12);
    }
    box(root, stone, [0, 0.65, -3], [17, 1.3, 7]);
    for (const x of [-9, 9]) cylinder(root, trim, [x, 4.5, 0], 0.1, 9);
    const sea = mesh(
      scene,
      new THREE.PlaneGeometry(200, 200),
      material('#183c4b', 0.45, 0.22),
      [11, -0.1, 11],
    );
    sea.rotation.x = -Math.PI / 2;
  } else if (['facility', 'solar', 'alien', 'vega', 'hyper'].includes(theme.kind)) {
    for (const x of [-3.2, 3.2]) box(root, stone, [x, 3, 0], [1, 6, 1]);
    box(root, stone, [0, 6, 0], [7.5, 0.8, 1.4]);
    const ring = mesh(root, new THREE.TorusGeometry(2.2, 0.16, 6, 40), trim, [0, 3, 0]);
    mesh(root, new THREE.TorusGeometry(1.95, 0.035, 4, 40), glow, [0, 3, 0.04]);
    root.userData.ring = ring;
  } else if (theme.kind === 'moon') {
    mesh(
      root,
      new THREE.SphereGeometry(3.4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      stone,
      [0, 0, 0],
    );
    for (const x of [-4, 4]) {
      box(root, stone, [x, 0.7, 0], [2, 1.4, 2]);
      cylinder(root, glow, [x, 2.2, 0], 0.035, 3);
    }
  } else if (theme.kind === 'crystal' || theme.kind === 'ice' || theme.kind === 'void') {
    const random = rng(index * 77);
    for (let i = 0; i < 10; i++)
      crystal(
        root,
        (random() - 0.5) * 13,
        0,
        (random() - 0.5) * 4,
        theme,
        random,
        3 + random() * 2,
      );
  } else {
    for (const x of [-3, 0, 3]) box(root, stone, [x, 2.5, 0], [1.2, 5, 1]);
    box(root, stone, [-1.5, 5.1, 0], [4.3, 0.8, 1.25]);
    box(root, stone, [1.5, 5.1, 0], [4.3, 0.8, 1.25]);
    if (theme.kind === 'lava') mesh(root, new THREE.ConeGeometry(6, 8, 7), stone, [8, 3, -8]);
  }
  return root;
}

// Merge immobile props by material. Hundreds of leaves and stones become a few
// draw calls; animated landmarks, instanced walls, sky shaders and actors stay separate.
function batchScenery(scene, monument) {
  scene.updateMatrixWorld(true);
  const buckets = new Map(),
    originals = [];
  scene.traverse((object) => {
    if (
      !object.isMesh ||
      object.isInstancedMesh ||
      !object.material.isMeshStandardMaterial ||
      object.material.map
    )
      return;
    for (let p = object; p; p = p.parent) if (p === monument && monument.userData.ring) return;
    const m = object.material;
    const key = [
      m.color.getHex(),
      m.emissive.getHex(),
      m.emissiveIntensity,
      m.metalness,
      m.roughness,
      object.castShadow,
    ].join('/');
    if (!buckets.has(key))
      buckets.set(key, { mat: m, positions: [], normals: [], uv: [], shadow: object.castShadow });
    const bucket = buckets.get(key);
    const geometry = (
      object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone()
    ).applyMatrix4(object.matrixWorld);
    const position = geometry.getAttribute('position'),
      normal = geometry.getAttribute('normal'),
      uv = geometry.getAttribute('uv');
    for (let i = 0; i < position.count; i++) {
      bucket.positions.push(position.getX(i), position.getY(i), position.getZ(i));
      bucket.normals.push(normal?.getX(i) || 0, normal?.getY(i) || 0, normal?.getZ(i) || 0);
      bucket.uv.push(uv?.getX(i) || 0, uv?.getY(i) || 0);
    }
    geometry.dispose();
    originals.push(object);
  });
  const retained = new Set([...buckets.values()].map((b) => b.mat));
  const oldGeometry = new Set(),
    oldMaterials = new Set();
  for (const object of originals) {
    object.removeFromParent();
    oldGeometry.add(object.geometry);
    if (!retained.has(object.material)) oldMaterials.add(object.material);
  }
  for (const g of oldGeometry) g.dispose();
  for (const m of oldMaterials) m.dispose();
  for (const bucket of buckets.values()) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(bucket.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(bucket.normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(bucket.uv, 2));
    const object = mesh(scene, geometry, bucket.mat);
    object.castShadow = bucket.shadow;
  }
}

export function buildEnvironment(world) {
  const theme = THEMES[world.index],
    scene = new THREE.Scene(),
    random = rng(921 + world.index);
  scene.background = new THREE.Color(theme.fog);
  scene.fog = new THREE.FogExp2(theme.fog, 0.036);
  const sun = createSky(scene, theme, world.index);
  scene.add(new THREE.HemisphereLight(theme.sun, '#293b42', 1.35));
  const light = new THREE.DirectionalLight(theme.sun, theme.light);
  light.position.set(8, 16, -8);
  light.target.position.set(11, 0, 11);
  scene.add(light, light.target);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  Object.assign(light.shadow.camera, {
    left: -16,
    right: 16,
    top: 16,
    bottom: -16,
    near: 1,
    far: 48,
  });
  light.shadow.bias = -0.001;

  const floorTexture = surfaceTexture(theme, 'floor', world.index * 123 + 1);
  floorTexture.repeat.set(23, 23);
  const ground = new THREE.PlaneGeometry(23, 23, 46, 46);
  ground.rotateX(-Math.PI / 2);
  ground.translate(11.5, 0, 11.5);
  const vertices = ground.getAttribute('position');
  for (let i = 0; i < vertices.count; i++)
    vertices.setY(i, groundHeight(world, vertices.getX(i), vertices.getZ(i)));
  ground.computeVertexNormals();
  const floor = mesh(
    scene,
    ground,
    new THREE.MeshStandardMaterial({
      map: floorTexture,
      roughness: 0.94,
      metalness: theme.kind === 'facility' ? 0.3 : 0.04,
    }),
  );
  floor.castShadow = false;
  const base = mesh(
    scene,
    new THREE.PlaneGeometry(180, 180),
    material(theme.floor),
    [11, -0.08, 11],
  );
  base.rotation.x = -Math.PI / 2;
  base.castShadow = false;

  const wallTexture = surfaceTexture(theme, 'wall', world.index * 123 + 2);
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTexture,
    roughness: 0.9,
    metalness: ['ship', 'facility', 'hyper'].includes(theme.kind) ? 0.25 : 0.03,
  });
  const locations = [];
  for (let y = 0; y < world.size; y++)
    for (let x = 0; x < world.size; x++) if (world.cells[y][x]) locations.push([x, y]);
  const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), wallMat, locations.length);
  const dummy = new THREE.Object3D();
  locations.forEach(([x, y], i) => {
    // Extend each wall down to the lowest floor corner so ramp walls never float.
    const top = groundHeight(world, x + 0.5, y + 0.5) + theme.wall,
      bottom = Math.min(
        groundHeight(world, x, y),
        groundHeight(world, x + 1, y),
        groundHeight(world, x, y + 1),
        groundHeight(world, x + 1, y + 1),
      );
    dummy.position.set(x + 0.5, (top + bottom) / 2, y + 0.5);
    dummy.scale.set(1, top - bottom, 1);
    dummy.updateMatrix();
    walls.setMatrixAt(i, dummy.matrix);
    walls.setColorAt(i, new THREE.Color().setScalar(0.82 + random() * 0.27));
  });
  walls.castShadow = walls.receiveShadow = true;
  scene.add(walls);

  const trimMat = material(theme.stone, 0.08),
    glow = emissive(theme.accent, 0.7);
  // Silhouettes and capstones break the old uniform corridor outline.
  for (const [x, y] of locations) {
    if (x === 0 || y === 0 || x === 22 || y === 22) continue;
    const floorY = groundHeight(world, x + 0.5, y + 0.5),
      value = random();
    if (value < 0.1) {
      if (['jungle', 'alien', 'vega'].includes(theme.kind))
        tree(scene, x + 0.5, y + 0.5, random, theme, 0.65 + random() * 0.3);
      else if (['ice', 'crystal', 'void', 'lava'].includes(theme.kind))
        crystal(scene, x + 0.5, floorY + theme.wall, y + 0.5, theme, random, 1);
      else box(scene, trimMat, [x + 0.5, floorY + theme.wall + 0.13, y + 0.5], [1.07, 0.26, 1.07]);
    } else if (value < 0.16) {
      cylinder(scene, trimMat, [x + 0.5, floorY + theme.wall + 0.25, y + 0.5], 0.12, 0.5);
      mesh(scene, new THREE.OctahedronGeometry(0.1), glow, [
        x + 0.5,
        floorY + theme.wall + 0.55,
        y + 0.5,
      ]);
    }
  }
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2,
      radius = 20 + random() * 10;
    const x = 11 + Math.cos(angle) * radius,
      z = 11 + Math.sin(angle) * radius;
    if (['jungle', 'alien', 'vega', 'stone'].includes(theme.kind))
      tree(scene, x, z, random, theme, 1.3 + random());
    else {
      const mountain = mesh(
        scene,
        new THREE.ConeGeometry(3 + random() * 4, 4 + random() * 7, 5),
        trimMat,
        [x, 1.5, z],
      );
      mountain.rotation.y = random() * 6;
    }
  }
  const monument = landmark(scene, theme, world.index);
  batchScenery(scene, monument);
  return { scene, theme, walls, floor, sun, monument, light };
}

export function disposeTree(root) {
  const geometries = new Set(),
    materials = new Set(),
    textures = new Set();
  root.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    for (const mat of Array.isArray(object.material)
      ? object.material
      : object.material
        ? [object.material]
        : []) {
      materials.add(mat);
      for (const value of Object.values(mat)) if (value?.isTexture) textures.add(value);
    }
    if (object.shadow?.map) object.shadow.map.dispose();
  });
  for (const value of textures) value.dispose();
  for (const value of materials) value.dispose();
  for (const value of geometries) value.dispose();
}
