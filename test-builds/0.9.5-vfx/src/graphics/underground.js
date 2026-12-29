import { walls, panel, lab, radio, logs, node, terminals, target12 } from '../game/underground.js';
export function complex(THREE, scene, { box, mesh, mat, geos }) {
  const group = new THREE.Group();
  scene.add(group);
  const blue = mat('#59d5ff', 0, 0.4, true),
    amber = mat('#ffbb55', 0, 0.4, true),
    steel = mat('#344555'),
    dark = mat('#1c2834');
  box(group, 0, -0.12, 0, 85, 0.22, 85, dark);
  function batch(material, rows) {
    const b = new THREE.InstancedMesh(geos.box, material, rows.length);
    const o = new THREE.Object3D();
    rows.forEach(([x, y, z, w, h, d], i) => {
      o.position.set(x, y, z);
      o.scale.set(w, h, d);
      o.updateMatrix();
      b.setMatrixAt(i, o.matrix);
    });
    group.add(b);
    return b;
  }
  const blocks = [],
    lamps = [],
    trim = [];
  for (const { x, z, w, d, h } of walls) {
    blocks.push([x, h / 2, z, w, h, d]);
    lamps.push([x, 3, z, w + 0.05, 0.085, d + 0.05]);
    for (const s of [-1, 1]) trim.push([x + s * (w / 2 - 0.2), 2.5, z, 0.28, 5, d + 0.09]);
  }
  for (let i = -40; i <= 40; i += 4) trim.push([0, 0, i, 84, 0.012, 0.05], [i, 0, 0, 0.05, 0.012, 84]);
  for (const s of [-1, 1]) {
    blocks.push([42 * s, 3, 0, 0.4, 6, 84], [0, 3, 42 * s, 84, 6, 0.4]);
    for (const a of [-18, 0, 18]) lamps.push([41.7 * s, 2, a, 0.25, 4, 4], [a, 2, 41.7 * s, 4, 4, 0.25]);
  }
  // Recessed archive racks and laboratory windows stay inside the wall clearance.
  const markers = [];
  for (const s of [-1, 1]) {
    for (const z of [-10, 10]) {
      for (let j = -4; j <= 4; j += 2) {
        trim.push([9.49 * s, 1.56, z + j, 0.06, 2.4, 1.7]);
        for (let l = 0; l < 4; l++) blocks.push([9.44 * s, 0.82 + l * 0.46, z + j, 0.08, 0.28, 1.55]);
        markers.push([9.38 * s, 2.18, z + j, 0.04, 0.09, 0.38]);
      }
      lamps.push([12.53 * s, 2.3, z, 0.1, 1.1, 8.5]);
    }
    for (let i = -38; i <= 38; i += 2) {
      markers.push([3.5 * s, 0.02, i, 0.105, 0.02, 1.35], [i, 0.02, 3.5 * s, 1.35, 0.02, 0.105]);
    }
    for (const x of [-23, 23]) {
      for (let j = -5; j <= 5; j += 2) {
        trim.push([x + j, 1.7, 13.47 * s, 1.72, 2.9, 0.12]);
        lamps.push([x + j, 2.2, 13.38 * s, 1.46, 0.65, 0.08]);
      }
    }
  }
  batch(mat('#609da6', 0, 0.6, true), markers);
  batch(steel, blocks);
  batch(mat('#536778'), trim);
  const lights = batch(blue, lamps);
  mesh(group, 'cyl', 0, 1, 0, 1.6, 2, 1.6, steel);
  for (let i = 0; i < 3; i++)
    mesh(group, 'ring', 0, 1.9 + i * 0.4, 0, 1.5 - i * 0.25, 1.5 - i * 0.25, 0.3, blue).rotation.x =
      Math.PI / 2;
  const stations = [panel, ...logs, lab, radio, node, ...terminals].map((p, i) => {
    const g = new THREE.Group();
    group.add(g);
    g.position.set(p.x, 0, p.z);
    box(g, 0, 0.7, 0, 0.8, 1.4, 0.51, steel);
    const face = box(g, 0, 1.3, 0, 0.9, 0.42, 0.55, blue);
    const icon = mesh(
      g,
      i === 7 ? 'cone' : i === 8 ? 'sphere' : 'facet',
      0,
      2.1,
      0,
      0.34,
      i === 7 ? 0.72 : 0.36,
      0.34,
      amber,
    );
    return { p, g, face, icon };
  });
  const rings = Array.from({ length: 12 }, () => {
    const ring = mesh(group, 'ring', 0, 0.05, 0, 3, 3, 1, mat('#ae83ff', 0, 0.4, true));
    ring.rotation.x = Math.PI / 2;
    return ring;
  });
  return (r) => {
    group.visible = r?.sector === '12';
    if (!group.visible) return;
    lights.visible = r.mode !== 'tunnels' || r.stage > 0;
    const target = r.free || r.mode === 'expedition' ? null : target12(r);
    for (const { p, g, face, icon } of stations) {
      g.visible = p === target || (r.mode === 'depth' && r.stage > 0 && terminals.includes(p));
      face.material = p === target ? amber : blue;
      icon.rotation.y = r.time;
    }
    rings.forEach((ring, i) => {
      const f = r.fields[i];
      ring.visible = !!f;
      if (f) ring.position.set(f.x, 0.06, f.z);
    });
  };
}
