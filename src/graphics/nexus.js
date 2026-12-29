import { pylons, routes } from '../game/nexus.js';
import { crowdLimit } from '../game/arrivals.js';

export function createNexus(THREE, scene, { mesh, mat, geos }) {
  const group = new THREE.Group();
  scene.add(group);
  const violet = mat('#a37aff', 0, 0.4, true),
    amber = mat('#ffbc4c', 0, 0.4, true),
    steel = mat('#475068', 0.3),
    black = mat('#212538');
  mesh(group, 'box', 0, -0.16, 0, 85, 0.3, 85, black);
  const matrix = new THREE.Object3D();
  function batch(type, material, items) {
    const b = new THREE.InstancedMesh(geos[type], material, items.length);
    items.forEach(([x, y, z, w, h, d], i) => {
      matrix.position.set(x, y, z);
      matrix.scale.set(w, h, d);
      matrix.updateMatrix();
      b.setMatrixAt(i, matrix.matrix);
    });
    group.add(b);
  }
  batch(
    'box',
    steel,
    pylons.map((p) => [p.x, 3, p.z, 4, 6, 4]),
  );
  for (const [height, color] of [
    [0.45, amber],
    [5.3, violet],
  ])
    batch(
      'box',
      color,
      pylons.map((p) => [p.x, height, p.z, 4.06, 0.15, 4.06]),
    );
  for (const radius of [5, 13, 22, 36]) {
    const ring = mesh(group, 'ring', 0, 0.04, 0, radius, radius, 0.55, steel);
    ring.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 3; i++) {
    const spine = mesh(group, 'box', 0, 0.02, 0, 0.1, 0.02, 84, violet);
    spine.rotation.y = (i * Math.PI) / 3;
  }
  mesh(group, 'cyl', 0, 0.6, 0, 1.62, 1.2, 1.62, steel);
  const bands = [0, 1, 2].map((i) => {
    const ring = mesh(group, 'duct', 0, 1.6 + i * 0.6, 0, 1.32, 1.32, 0.42, violet);
    ring.rotation.x = Math.PI / 2;
    return ring;
  });
  const heart = mesh(group, 'facet', 0, 2.4, 0, 0.94, 1.85, 0.94, amber);
  const pads = Object.entries(routes).flatMap(([mode, points]) =>
    points.map(({ x, z }, i) => {
      const pad = new THREE.Group();
      pad.position.set(x, 0, z);
      group.add(pad);
      mesh(pad, 'cyl', 0, 0.57, 0, 0.59, 1.14, 0.59, steel);
      const icon = mesh(pad, 'facet', 0, 1.72, 0, 0.43, 0.55, 0.43, amber);
      return { pad, icon, mode, i };
    }),
  );
  const status = Array.from({ length: crowdLimit }, () =>
    mesh(group, 'ring', 0, 0, 0, 0.96, 0.96, 0.6, violet),
  );
  // Copies are visual instances only. They never enter collision, targeting or reward lists.
  const haze = new THREE.MeshBasicMaterial({
    color: '#a6cfff',
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const copies = new THREE.InstancedMesh(geos.capsule, haze, crowdLimit * 12);
  copies.frustumCulled = false;
  group.add(copies);
  function silhouette(x, y, z, w, h, d) {
    matrix.position.set(x, y, z);
    matrix.scale.set(w, h, d);
    matrix.updateMatrix();
    copies.setMatrixAt(copies.count++, matrix.matrix);
  }
  return (r) => {
    group.visible = r?.sector === '00';
    if (!group.visible) return;
    heart.rotation.y = r.time * 0.6;
    bands.forEach((b, i) => (b.material = i < r.stage ? amber : violet));
    for (const { pad, icon, mode, i } of pads) {
      pad.visible = mode === r.mode || (r.free && mode === 'dawn');
      icon.material = i < r.stage ? violet : amber;
    }
    copies.count = 0;
    status.forEach((ring, i) => {
      const e = r.enemies[i];
      ring.visible = e?.kind === 'zero';
      if (ring.visible) {
        ring.material = e.barrier ? violet : amber;
        ring.position.set(e.x, 1.24, e.z);
        ring.rotation.x = Math.PI / 2;
      }
      if (!e?.echoes) return;
      for (const side of [-1, 1]) {
        const x = e.x + side * 1.35 * Math.cos(e.face),
          z = e.z - side * 1.35 * Math.sin(e.face);
        silhouette(x, 1.17, z, 0.65, 0.49, 0.5);
        silhouette(x, 1.78, z, 0.4, 0.24, 0.4);
        for (const s of [-1, 1]) {
          silhouette(x + s * 0.15, 0.46, z, 0.23, 0.47, 0.23);
          silhouette(x + s * 0.39, 1.04, z, 0.2, 0.39, 0.2);
        }
      }
    });
    copies.instanceMatrix.needsUpdate = true;
  };
}
