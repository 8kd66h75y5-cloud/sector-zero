import { buildings, routes } from '../game/observatory.js';
import { crowdLimit } from '../game/arrivals.js';
export function summit(THREE, scene, { mesh, mat, geos }) {
  const group = new THREE.Group();
  scene.add(group);
  const batches = new Map(),
    obj = new THREE.Object3D();
  function part(kind, color, x, y, z, w, h, d, tilt = 0) {
    const key = kind + color;
    if (!batches.has(key)) batches.set(key, { kind, color, items: [] });
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.set(tilt, 0, 0);
    obj.updateMatrix();
    batches.get(key).items.push(obj.matrix.clone());
  }
  const box = (...args) => part('box', ...args);
  const white = '#e3edf3',
    navy = '#324b61',
    steel = '#66829b';
  box(steel, 0, -0.12, 0, 84, 0.22, 84);
  for (let i = -40; i <= 40; i += 4) {
    box(navy, i, 0, 0, 0.048, 0.01, 84);
    box(navy, 0, 0, i, 84, 0.01, 0.048);
    for (const side of [-1, 1]) {
      box(white, side * 3, 0.01, i, 0.13, 0.02, 3.55);
      box(white, side * 42, 0.7, i, 0.15, 1.4, 0.15);
      box(white, i, 0.7, side * 42, 0.15, 1.4, 0.15);
    }
  }
  for (const side of [-1, 1]) {
    box(navy, side * 42, 1.3, 0, 0.17, 0.18, 84);
    box(navy, 0, 1.3, side * 42, 84, 0.18, 0.17);
  }
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16,
      h = 14 + (i % 5) * 4,
      x = Math.sin(a) * 67,
      z = Math.cos(a) * 67;
    part('cone', steel, x, -6, z, 14, h, 14);
    part('cone', white, x, h * 0.32 - 6, z, 5, h * 0.37, 5);
  }
  for (const { x, z, w, d, h } of buildings) {
    box(navy, x, h / 2, z, w, h, d);
    box(white, x, h, z, w + 0.23, 0.44, d + 0.23);
    for (const y of [1.2, 3.65]) box(steel, x, y, z, w + 0.1, 0.33, d + 0.1);
    for (const s of [-1, 1]) {
      box('#9fccdd', x, 2.44, z + (s * d) / 2, w * 0.92, 1.4, 0.09);
      box('#9fccdd', x + (s * w) / 2, 2.44, z, 0.09, 1.4, d * 0.92);
    }
    if (h === 6) {
      part('sphere', white, x, h, z, 4.2, 4.4, 3.14);
      box(navy, x, h + 2, z, 0.65, 4.9, 5.75);
    }
  }
  for (const { x, z } of routes.above) {
    part('cyl', navy, x, 1.62, z, 0.23, 3.24, 0.23);
    part('sphere', white, x, 3.35, z, 1.74, 0.34, 1.74, 0.78);
    part('cyl', steel, x, 4, z + 0.62, 0.055, 2.1, 0.055, 0.78);
    part('sphere', navy, x, 4.78, z + 1.4, 0.18, 0.18, 0.18);
  }
  for (const { kind, color, items } of batches.values()) {
    const b = new THREE.InstancedMesh(geos[kind], mat(color), items.length);
    items.forEach((m, i) => b.setMatrixAt(i, m));
    b.receiveShadow = true;
    group.add(b);
  }
  const gold = mat('#ffbc4c', 0, 0.4, true),
    ice = mat('#8defff', 0, 0.4, true);
  mesh(group, 'cyl', 0, 1, 0, 1.6, 2, 1.6, navy);
  mesh(group, 'sphere', 0, 2, 0, 1.59, 1.5, 1.59, white);
  const field = ice.clone();
  const band = mesh(group, 'ring', 0, 2, 0, 1.85, 1.85, 1, field);
  band.rotation.x = Math.PI / 2;
  const icons = ['facet', 'cone', 'sphere'].map((shape, i) => {
    const g = mesh(group, shape, 0, 4.24, 0, 0.53, i === 1 ? 1 : 0.53, 0.53, field);
    return g;
  });
  const stations = Object.entries(routes).flatMap(([mode, points]) =>
    points.map(({ x, z }, i) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      group.add(g);
      mesh(g, 'cyl', 0, 0.61, 0, 0.45, 1.22, 0.45, navy);
      const light = mesh(
        g,
        mode === 'zero' ? ['facet', 'cone', 'sphere'][i] : 'sphere',
        0,
        1.72,
        0,
        0.38,
        mode === 'zero' && i === 1 ? 0.83 : 0.39,
        0.38,
        gold,
      );
      return { mode, i, g, light };
    }),
  );
  const links = routes.chart.map((a, i) => {
    const b = routes.chart[(i + 1) % 3];
    const beam = mesh(
      group,
      'box',
      (a.x + b.x) / 2,
      1.72,
      (a.z + b.z) / 2,
      0.072,
      0.072,
      Math.hypot(b.x - a.x, b.z - a.z),
      ice,
    );
    beam.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    return beam;
  });
  const rings = Array.from({ length: crowdLimit }, () => mesh(group, 'ring', 0, 0, 0, 1, 1, 1, gold));
  return (r) => {
    group.visible = r?.sector === '03';
    if (!group.visible) return;
    links.forEach((beam, i) => (beam.visible = r.mode === 'chart' && r.stage > i));
    const tint = r.stage % 2 ? ice : gold;
    field.color.lerp(tint.color, 0.06);
    field.emissive.copy(field.color);
    icons.forEach((icon, i) => (icon.visible = r.mode === 'zero' && i === r.stage));
    for (const { mode, i, g, light } of stations) {
      g.visible = mode === r.mode;
      light.material = i < r.stage ? ice : gold;
    }
    rings.forEach((b, i) => {
      const e = r.enemies[i];
      b.visible = !!e?.radius;
      if (!b.visible) return;
      b.rotation.x = Math.PI / 2;
      b.position.set(e.x, 0.055, e.z);
      b.scale.set(e.radius, e.radius, 0.75);
      b.material = e.kind === 'frost' ? ice : gold;
    });
  };
}
