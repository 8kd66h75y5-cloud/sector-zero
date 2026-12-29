import { structures, routes, target19 } from '../game/forest.js';
import { crowdLimit } from '../game/arrivals.js';
export function woodland(THREE, scene, { mesh, mat, geos }) {
  const group = new THREE.Group();
  scene.add(group);
  const batches = new Map(),
    obj = new THREE.Object3D();
  function part(kind, color, x, y, z, w, h, d, tilt = 0) {
    const key = kind + color;
    if (!batches.has(key)) batches.set(key, { kind, color, items: [] });
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.set(0, 0, tilt);
    obj.updateMatrix();
    batches.get(key).items.push(obj.matrix.clone());
  }
  const box = (...args) => part('box', ...args);
  box('#596144', 0, -0.12, 0, 86, 0.23, 86);
  let seed = 19;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function tree(x, z, h) {
    part('cyl', '#483f32', x, h * 0.26, z, 0.34, h * 0.52, 0.34);
    for (let i = 0; i < 3; i++)
      part(
        'cone',
        ['#253f37', '#375844', '#4a684a'][i],
        x,
        h * (0.42 + 0.2 * i),
        z,
        h * (0.31 - 0.055 * i),
        h * 0.55,
        h * (0.31 - 0.055 * i),
      );
  }
  for (let i = 0; i < 110; i++) {
    const a = rand() * 86 - 43,
      b = (i % 2 ? 1 : -1) * (45 + rand() * 5);
    tree(i % 4 < 2 ? a : b, i % 4 < 2 ? b : a, 6 + rand() * 10);
  }
  for (let i = 0; i < 450; i++) {
    const x = rand() * 82 - 41,
      z = rand() * 82 - 41;
    if (Math.abs(x) < 4 || Math.abs(z) < 4) continue;
    part('cone', i % 2 ? '#849357' : '#405832', x, 0.15, z, 0.26, 0.35 + rand() * 0.65, 0.22);
  }
  for (const { x, z, w, d, h } of structures) {
    if (h >= 6) {
      tree(x, z, h + 2);
      for (let i = -1; i <= 1; i++) part('sphere', '#424f41', x + i, 0.7, z, 1.25, 1.3, 1.88);
    } else if (h === 5) {
      box('#394d48', x, h / 2, z, w, h, d);
      box('#263b35', x, h, z, w + 0.36, 0.34, d + 0.36);
      for (const side of [-1, 1]) {
        for (let i = -3; i <= 3; i += 2) {
          box('#8bb2a8', x + i, 2.7, z + (side * d) / 2, 1.74, 1.73, 0.11);
          box('#a2a780', x + i, 1.7, z + (side * d) / 2, 1.9, 0.13, 0.28);
        }
        box('#ddac54', x, 4.4, z + (side * d) / 2, w, 0.21, 0.12);
      }
    } else
      for (let i = 0; i < 21; i++)
        part(
          'facet',
          i % 3 ? '#dda74f' : '#ffe094',
          x + (rand() - 0.5) * (w - 1),
          1,
          z + (rand() - 0.5) * (d - 1),
          0.59,
          1 + rand() * 2,
          0.74,
          rand() - 0.5,
        );
  }
  for (const side of [-1, 1]) {
    for (let i = -9; i <= 9; i++) box('#898873', side * 2.7, 0.01, i * 4, 0.14, 0.03, 3.8);
    for (const a of [-18, 0, 18]) {
      box('#c89441', side * 42, 2, a, 0.25, 4, 4);
      box('#c89441', a, 2, side * 42, 4, 4, 0.25);
    }
  }
  const canopy = [];
  for (const { kind, color, items } of batches.values()) {
    const b = new THREE.InstancedMesh(geos[kind], mat(color), items.length);
    items.forEach((m, i) => b.setMatrixAt(i, m));
    if (kind === 'cone') canopy.push(b);
    b.receiveShadow = true;
    group.add(b);
  }
  const gold = mat('#ffbb38', 0, 0.4, true),
    green = mat('#65ffcb', 0, 0.4, true),
    steel = mat('#334847');
  mesh(group, 'cyl', 0, 1, 0, 1.65, 2, 1.65, steel);
  const bands = [0, 1, 2].map((i) => {
    const b = mesh(group, 'ring', 0, 2 + i * 0.45, 0, 1.28, 1.28, 1, gold);
    b.rotation.x = Math.PI / 2;
    return b;
  });
  const markers = Object.values(routes)
    .flat()
    .map((p) => {
      const g = new THREE.Group();
      group.add(g);
      g.position.set(p.x, 0, p.z);
      mesh(g, 'cyl', 0, 0.62, 0, 0.47, 1.24, 0.47, steel);
      const icon = mesh(g, 'facet', 0, 1.85, 0, 0.38, 0.55, 0.38, gold);
      return { p, g, icon };
    });
  const rings = Array.from({ length: crowdLimit }, () => mesh(group, 'ring', 0, 0, 0, 1, 1, 1, gold));
  return (r, animate) => {
    group.visible = r?.sector === '19';
    if (!group.visible) return;
    canopy.forEach((batch, i) => {
      batch.position.x = animate ? Math.sin(r.time * 1.35 + i * 0.21) * (i < 3 ? 0.055 : 0.023) : 0;
    });
    const target = r.free || r.mode === 'expedition' ? null : target19(r),
      route = routes[r.mode] ?? [];
    bands.forEach((b, i) => (b.material = i < r.stage ? green : gold));
    for (const { p, g, icon } of markers) {
      const i = route.indexOf(p);
      g.visible = i >= 0 && i <= r.stage;
      icon.material = p === target ? gold : green;
      icon.rotation.y = r.time;
    }
    rings.forEach((b, i) => {
      const e = r.enemies[i];
      b.visible = !!e?.fieldTime;
      if (!b.visible) return;
      const aura = e.kind === 'conductor',
        radius = aura ? 5 : 1.04;
      b.rotation.x = Math.PI / 2;
      b.position.set(e.x, aura ? 0.06 : 1, e.z);
      b.scale.set(radius, radius, 0.65);
      b.material = aura ? green : gold;
    });
  };
}
