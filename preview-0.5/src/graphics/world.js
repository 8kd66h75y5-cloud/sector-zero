import { obstacles, blocked } from '../game/physics.js';
import { TAU } from '../math.js';
export function createWorld(THREE, renderer, { geos, mat, mesh, box }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#a1b7bb');
  scene.fog = new THREE.FogExp2('#9aadb1', 0.018);
  let hemi = new THREE.HemisphereLight('#d8eff7', '#4b4a39', 2.05);
  scene.add(hemi);
  let sun = new THREE.DirectionalLight('#ffdfad', 3.1);
  sun.position.set(-20, 32, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 85 });
  sun.shadow.bias = -0.00015;
  sun.shadow.normalBias = 0.035;
  scene.add(sun, sun.target);
  let rim = new THREE.DirectionalLight('#a5d8fa', 0.65);
  rim.position.set(13, 9, -18);
  scene.add(rim);
  const yard = new THREE.Group(),
    hangar = new THREE.Group(),
    dynamic = new THREE.Group();
  scene.add(yard, hangar, dynamic);
  function seeded(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      return (seed >>> 0) / 4294967296;
    };
  }
  const random = seeded(8353);
  function texture(base, kind) {
    let c = document.createElement('canvas');
    c.width = c.height = 256;
    let g = c.getContext('2d');
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2100; i++) {
      g.fillStyle = random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.07)';
      g.fillRect(random() * 256, random() * 256, 1 + random() * 5, 1 + random() * 4);
    }
    if (kind === 'concrete') {
      g.strokeStyle = '#00000021';
      g.lineWidth = 1;
      for (let i = 0; i < 16; i++) {
        let x = random() * 256,
          y = random() * 256;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + random() * 20 - 10, y + random() * 12);
        g.lineTo(x + random() * 35 - 17, y + random() * 18);
        g.stroke();
      }
    }
    let t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(16, 16);
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  const groundMat = new THREE.MeshStandardMaterial({ map: texture('#686e68', 'concrete'), roughness: 0.96 }),
    roadMat = new THREE.MeshStandardMaterial({ map: texture('#4e5658', 'concrete'), roughness: 0.96 }),
    hangarMat = new THREE.MeshStandardMaterial({
      map: texture('#56636a', 'concrete'),
      roughness: 0.67,
      metalness: 0.1,
    });
  const batches = new Map();
  function batch(g, x, y, z, w, h, d, c, rot = 0, metal = 0, glow = false) {
    const k = [g, c, metal, glow].join();
    if (!batches.has(k)) batches.set(k, { g, m: mat(c, metal, 0.78, glow), rows: [] });
    batches.get(k).rows.push([x, y, z, w, h, d, rot]);
  }
  function B(x, y, z, w, h, d, c, r = 0, metal = 0, glow = false) {
    batch('box', x, y, z, w, h, d, c, r, metal, glow);
  }
  function flush(parent) {
    let dummy = new THREE.Object3D();
    for (const b of batches.values()) {
      let o = new THREE.InstancedMesh(geos[b.g], b.m, b.rows.length);
      b.rows.forEach((v, i) => {
        dummy.position.set(v[0], v[1], v[2]);
        dummy.scale.set(v[3], v[4], v[5]);
        dummy.rotation.set(0, v[6], 0);
        dummy.updateMatrix();
        o.setMatrixAt(i, dummy.matrix);
      });
      o.instanceMatrix.needsUpdate = true;
      o.castShadow = true;
      o.receiveShadow = true;
      parent.add(o);
    }
    batches.clear();
  }
  function building(x, z, w, d, h, kind = 0) {
    let wall = ['#8c8a7b', '#79858a', '#a09b88'][kind % 3];
    B(x, h / 2, z, w, h, d, wall);
    B(x, h + 0.16, z, w + 0.45, 0.32, d + 0.45, '#56626a');
    B(x, 0.25, z, w + 0.2, 0.5, d + 0.2, '#616d70');
    for (let y = 1.65; y < h - 0.5; y += 2.1) {
      for (let xx = -w / 2 + 0.9; xx < w / 2 - 0.5; xx += 1.55) {
        for (const sign of [-1, 1]) {
          B(x + xx, y, z + sign * (d / 2 + 0.025), 0.92, 1.05, 0.05, '#344e5b');
          B(x + xx, y - 0.54, z + sign * (d / 2 + 0.055), 1.08, 0.12, 0.17, '#5d6c6d');
          if (random() > 0.6) B(x + xx + 0.1, y, z + sign * (d / 2 + 0.06), 0.035, 1, 0.07, '#b1b8aa');
        }
      }
    }
    for (let y = 2; y < h - 0.5; y += 2.3) {
      B(x - w / 2 - 0.025, y, z, 0.05, 0.95, Math.min(3, d * 0.4), '#435965');
      B(x + w / 2 + 0.025, y, z, 0.05, 0.95, Math.min(3, d * 0.4), '#435965');
    }
    B(x, h + 0.65, z, 2.1, 0.68, 1.6, '#69777b');
    B(x + 0.5, h + 1.4, z, 0.1, 1.5, 0.1, '#4e6067');
  }
  box(yard, 0, -0.18, 0, 100, 0.32, 100, groundMat, 0, false);
  box(yard, 0, 0.015, 0, 11, 0.05, 60, roadMat, 0, false);
  box(yard, 0, 0.017, 0, 60, 0.05, 8, roadMat, 0, false);
  for (let i = -27; i <= 27; i += 4) {
    B(0, 0.05, i, 0.12, 0.022, 1.7, '#c6bda1');
    B(i, 0.052, 0, 1.7, 0.022, 0.12, '#c6bda1');
  }
  for (const x of [-5.7, 5.7]) B(x, 0.08, 0, 0.32, 0.16, 56, '#9b9f91');
  for (const z of [-4.25, 4.25]) B(0, 0.08, z, 56, 0.16, 0.32, '#9b9f91');
  for (let i = 0; i < 4; i++) {
    let o = obstacles[i];
    building(o.x, o.z, o.w, o.d, 6 + (i % 3) * 2, i);
  }
  function container(o, col) {
    B(o.x, 1.16, o.z, o.w, 2.32, o.d, col);
    B(o.x, 2.35, o.z, o.w + 0.1, 0.12, o.d + 0.1, '#526169');
    for (let x = -o.w / 2 + 0.3; x < o.w / 2; x += 0.5) {
      for (let k of [-1, 1]) B(o.x + x, 1.15, o.z + k * (o.d / 2 + 0.03), 0.07, 2.1, 0.07, '#53666a');
    }
    for (let k of [-1, 1]) B(o.x + k * (o.w / 2 + 0.03), 1.15, o.z, 0.06, 2.1, o.d * 0.75, '#617378');
  }
  container(obstacles[4], '#75836c');
  container(obstacles[5], '#967953');
  container(obstacles[6], '#697f89');
  container(obstacles[7], '#83665d');
  for (let i = 8; i < 10; i++) {
    let o = obstacles[i];
    B(o.x, 0.52, o.z, o.w, 1.04, o.d, '#6c7776');
    B(o.x, 1.07, o.z, o.w + 0.14, 0.12, o.d + 0.14, '#92998b');
    for (let k of [-1, 1]) B(o.x + k * 0.7, 0.56, o.z + o.d / 2 + 0.03, 0.12, 0.95, 0.07, '#445760');
  }
  for (let x = -36; x <= 36; x += 9) {
    building(x, -36, 7, 6, 6 + random() * 11, Math.floor(random() * 3));
    building(x, 36, 7, 6, 5 + random() * 9, Math.floor(random() * 3));
  }
  for (let z = -26; z <= 26; z += 13) {
    building(-36, z, 7, 9, 7 + random() * 10, 1);
    building(36, z, 7, 9, 6 + random() * 9, 2);
  }
  for (let i = -28; i <= 28; i += 3.5) {
    for (let z of [-29, 29]) {
      B(i, 1, z, 0.13, 2, 0.13, '#57666b');
      B(i, 1.65, z, 3.4, 0.045, 0.045, '#758183');
      B(i, 0.65, z, 3.4, 0.045, 0.045, '#758183');
    }
    for (let x of [-29, 29]) {
      B(x, 1, i, 0.13, 2, 0.13, '#57666b');
      B(x, 1.65, i, 0.045, 0.045, 3.4, '#758183');
      B(x, 0.65, i, 0.045, 0.045, 3.4, '#758183');
    }
  }
  for (let i = 0; i < 28; i++) {
    let x = (random() - 0.5) * 53,
      z = (random() - 0.5) * 53;
    if (Math.abs(x) < 6 || Math.abs(z) < 5 || blocked(x, z, 0.8)) continue;
    batch('cyl', x, 0.7, z, 0.14, 1.4, 0.14, '#716955');
    batch('cone', x, 1.8, z, 0.8, 1.7, 0.8, '#72846e');
    batch('cone', x, 2.4, z, 0.62, 1.4, 0.62, '#899982');
  }
  for (let i = 0; i < 160; i++) {
    let x = (random() - 0.5) * 55,
      z = (random() - 0.5) * 55;
    if (blocked(x, z, 0.3) || Math.hypot(x, z) < 4) continue;
    let onRoad = Math.abs(x) < 5 || Math.abs(z) < 4;
    if (onRoad) {
      B(x, 0.052, z, 0.06 + random() * 0.2, 0.018, 0.3 + random() * 0.9, '#353f43', random() * TAU);
    } else {
      B(
        x,
        0.06,
        z,
        0.13 + random() * 0.45,
        0.09 + random() * 0.16,
        0.13 + random() * 0.4,
        random() > 0.5 ? '#909487' : '#636e6e',
        random() * TAU,
      );
    }
  }
  for (let z of [-22, -10, 10, 22])
    for (let x of [-6.6, 6.6]) {
      B(x, 2.0, z, 0.12, 4, 0.12, '#53626b');
      B(x + Math.sign(x) * -0.4, 4, z, 0.9, 0.13, 0.2, '#687983');
      B(x + Math.sign(x) * -0.65, 3.91, z, 0.38, 0.07, 0.22, '#fff0c1', 0, 0, true);
    }
  for (let i = -27; i < 28; i += 1.4) {
    B(i, 0.055, -25, 0.8, 0.075, 2.0, '#5c5b52');
  }
  for (let z of [-25.7, -24.3]) B(0, 0.12, z, 56, 0.13, 0.09, '#737d80', 0, 0.6);
  flush(yard);
  const reactor = new THREE.Group();
  yard.add(reactor);
  mesh(reactor, 'cyl', 0, 0.16, 0, 2.15, 0.32, 2.15, mat('#495b65', 0.4));
  mesh(reactor, 'cyl', 0, 0.65, 0, 1.5, 0.72, 1.5, mat('#677b7d', 0.5));
  mesh(reactor, 'cyl', 0, 1.48, 0, 0.7, 1.05, 0.7, mat('#72e3d8', 0.15, 0.28, true));
  mesh(reactor, 'cyl', 0, 2.1, 0, 1.25, 0.25, 1.25, mat('#435660', 0.5));
  for (let i = 0; i < 6; i++) {
    let a = (i * TAU) / 6;
    box(reactor, Math.cos(a) * 1.12, 1.33, Math.sin(a) * 1.12, 0.25, 1.7, 0.29, mat('#40525a', 0.6), a);
  }
  let coreRing = mesh(reactor, 'ring', 0, 1.5, 0, 1.0, 1.0, 1.0, mat('#81f2e7', 0.1, 0.25, true));
  coreRing.rotation.x = Math.PI / 2;
  let ring2 = mesh(reactor, 'ring', 0, 0.035, 0, 2.5, 2.5, 2.5, mat('#d7ba77', 0, 0.6, true));
  ring2.rotation.x = Math.PI / 2;
  let coreLight = new THREE.PointLight('#78e9de', 3, 8, 2);
  coreLight.position.y = 1.6;
  reactor.add(coreLight);
  // A separately lit, industrial operator bay.
  box(hangar, 0, -0.18, 0, 23, 0.32, 22, hangarMat, 0, false);
  B(0, 3.7, -9, 23, 7.4, 0.5, '#394e5b');
  B(-11, 3.7, 0, 0.5, 7.4, 18, '#394c57');
  B(11, 3.7, 0, 0.5, 7.4, 18, '#394c57');
  B(0, 7.3, 0, 23, 0.25, 18, '#34444d');
  for (let z = -8; z <= 8; z += 4) {
    for (const x of [-10.4, 10.4]) {
      B(x, 3.6, z, 0.6, 7.2, 0.7, '#576b75');
      B(x, 1.1, z, 0.72, 0.28, 0.8, '#bd9b58');
    }
    B(0, 6.7, z, 21, 0.34, 0.45, '#52636d');
    B(0, 6.46, z, 5, 0.06, 0.22, '#f8e9c2', 0, 0, true);
    B(7, 6.46, z, 3, 0.06, 0.22, '#b1d5dc', 0, 0, true);
  }
  for (let x = -9; x < 10; x += 3) {
    B(x, 2.3, -8.7, 2.5, 3.2, 0.2, '#263b46');
    B(x, 3.75, -8.53, 2.1, 0.08, 0.08, '#7cb4bc', 0, 0, true);
    B(x, 0.55, -7.2, 2.1, 1.1, 1.3, '#5b6d72');
    B(x, 1.13, -7.2, 2.2, 0.15, 1.4, '#87928e');
  }
  for (let i = -10; i <= 10; i += 2) {
    B(i, 0.013, 0, 0.027, 0.02, 19, '#75838a');
    B(0, 0.014, i, 21, 0.02, 0.027, '#75838a');
  }
  for (let x = -7; x <= 7; x += 1.1) {
    B(x, 0.025, 3.8, 0.65, 0.025, 0.13, '#d7b76b');
    B(x, 0.025, -3.8, 0.65, 0.025, 0.13, '#d7b76b');
  }
  flush(hangar);
  mesh(hangar, 'cyl', 0, 0.12, 0, 2.0, 0.22, 2.0, mat('#576971', 0.45));
  let platformRing = mesh(hangar, 'ring', 0, 0.24, 0, 1.8, 1.8, 1.8, mat('#9adad9', 0.1, 0.4, true));
  platformRing.rotation.x = Math.PI / 2;
  let bayLight = new THREE.PointLight('#7fd9e6', 8, 12, 2);
  bayLight.position.set(3, 3, 2);
  hangar.add(bayLight);

  return { scene, hemi, sun, yard, hangar, dynamic, coreRing, ring2, coreLight };
}
