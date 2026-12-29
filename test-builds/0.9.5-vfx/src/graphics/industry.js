import { destination, routes } from '../game/expedition.js';
import { extent, gates, obstacles, sites } from '../game/sector.js';
import { blocked } from '../game/physics.js';

export function industrialYard(THREE, yard, { B, batch, building, random, flush }) {
  const steel = '#44555a',
    rust = '#a45737',
    light = '#ffd18b',
    glass = '#263a42';
  const lit = (x, y, z, w, h, d, c = light) => B(x, y, z, w, h, d, c, 0, 0, true);
  const cylinder = (x, y, z, r, h, c) => batch('cyl', x, y, z, r, h, r, c);
  const lamps = [];
  signs(THREE, yard);
  function hall({ x, z, w, d, h, kind }) {
    const shed = kind === 'depot',
      ruin = kind === 'ruin';
    const skin = ruin ? '#938576' : shed ? '#748986' : '#905e49';
    B(x, h / 2, z, w, h, d, skin);
    B(x, 0.5, z, w + 0.08, 1, d + 0.08, steel);
    B(x, h, z, w + 0.26, 0.25, d + 0.26, steel);
    const side = -Math.sign(z),
      front = z + (side * d) / 2;
    for (const s of [-1, 1]) {
      const face = z + s * (d / 2 + 0.055);
      B(x, h - 1.42, face, w - 0.4, 1.36, 0.1, glass);
      for (let i = 0; i < Math.floor(w); i++) {
        B(x - w / 2 + 0.5 + i, h - 1.42, face + s * 0.07, 0.07, 1.42, 0.09, steel);
        if (!ruin && random() > 0.72)
          lit(x - w / 2 + 1 + i, h - 1.4, face + s * 0.055, 0.72, 0.92, 0.035, '#ffcb83');
      }
      for (let i = 0; i < 5; i++) {
        const along = z + (d * (i - 2)) / 4.4;
        B(x + s * (w / 2 + 0.045), h / 2, along, 0.1, h, 0.27, steel);
        B(x + s * (w / 2 + 0.04), h - 1.44, along, 0.08, 1.25, d * 0.18, glass);
      }
    }
    B(x, 1.7, front + side * 0.08, 3.8, 3.4, 0.15, glass);
    for (let i = 0; i < 9; i++)
      B(x, 0.22 + i * 0.35, front + side * 0.17, 3.46, 0.3, 0.04, ruin ? '#544f49' : '#607078');
    for (const s of [-1, 1]) {
      B(x + s * (w / 2 - 0.38), h / 2, z - side * (d / 2 + 0.06), 0.24, h, 0.13, steel);
      for (let n = 0; n < 3; n++)
        B(x + s * (w / 2 - 0.38), 0.5 + n * 0.45, z - side * (d / 2 + 0.14), 0.25, 0.18, 0.04, '#ebac55');
    }
    if (ruin) {
      for (const s of [-1, 1]) {
        const rear = z - side * (d / 2 + 0.09);
        B(x + s * w * 0.33, 1.9, rear, 1.25, 2, 0.08, glass);
        for (const y of [1.32, 1.95, 2.52])
          B(x + s * w * 0.33, y, rear - side * 0.08, 1.45, 0.29, 0.08, '#715447');
        B(x + s * w * 0.27, 1.75, rear - side * 0.1, 0.14, 3.47, 0.05, '#504039');
      }
      for (let i = 0; i < 6; i++)
        B(x - w * 0.4 + i * w * 0.14, h + 0.5, z, 0.24, 1 + random() * 1.7, d * 0.88, steel);
      for (let i = 0; i < 4; i++) B(x, h + 0.35, z + (d * (i - 2)) / 5, w, 0.18, 0.18, rust);
      for (let i = 0; i < 12; i++) {
        const len = random() * 2.9;
        B(
          x - w / 2 + 0.4 + random() * (w - 1),
          h - len / 2,
          z + (i % 2 ? side : -side) * (d / 2 + 0.17),
          0.33,
          len,
          0.06,
          '#5b6d44',
        );
      }
    } else {
      for (let i = 0; i < 3; i++) B(x + (i - 1) * w * 0.28, h + 0.54, z, w * 0.2, 0.87, d * 0.72, '#53666b');
      lit(x, 3.52, front + side * 0.15, 2.4, 0.1, 0.09);
      if (!shed)
        for (const s of [-1, 1]) {
          const cx = x + s * w * 0.31,
            cz = z - side * d * 0.32;
          cylinder(cx, h + 3.1, cz, 0.61, 6.2, rust);
          for (const y of [4.1, 5.3]) cylinder(cx, h + y, cz, 0.63, 0.54, '#ded4ad');
          cylinder(cx, h + 6.2, cz, 0.7, 0.25, steel);
          cylinder(cx, h + 6.34, cz, 0.53, 0.04, '#262427');
        }
    }
  }
  function container(o, i) {
    const c = ['#7b896e', '#a97d42', '#567781', '#994e36'][i % 4];
    const across = o.w > o.d;
    const length = Math.max(o.w, o.d),
      width = Math.min(o.w, o.d);
    const part = (x, y, z, w, h, d, col) =>
      across ? B(o.x + x, y, o.z + z, w, h, d, col) : B(o.x + z, y, o.z + x, d, h, w, col);
    part(0, 1.16, 0, length, 2.32, width, c);
    part(0, 2.35, 0, length + 0.1, 0.12, width + 0.1, steel);
    for (const s of [-1, 1]) {
      part(length * 0.24, 1.7, s * (width / 2 + 0.07), 1.04, 0.46, 0.045, '#d9c99c');
      for (let k = 0; k < 4; k++)
        part(length * 0.24 - 0.36 + k * 0.24, 1.7, s * (width / 2 + 0.1), 0.115, 0.3, 0.03, steel);
    }
    for (const k of [-1, 1]) {
      for (let x = -length / 2 + 0.25; x < length / 2; x += 0.48)
        part(x, 1.15, (k * width) / 2, 0.095, 2.15, 0.095, steel);
      part((k * length) / 2, 1.15, 0, 0.1, 2.16, width * 0.88, '#556667');
      for (const s of [-1, 1]) part(k * (length / 2 + 0.06), 1.15, s * 0.55, 0.08, 2.12, 0.08, '#bbb69e');
    }
  }
  let i = 0;
  for (const o of obstacles) {
    const { kind, x, z, w, d, h } = o;
    if (kind === 'block') building(x, z, w, d, h, i++ % 3);
    else if (kind === 'container') container(o, i++);
    else if (kind === 'crate') {
      B(x, 0.52, z, w, 1.04, d, '#6c7776');
      B(x, 1.07, z, w + 0.14, 0.12, d + 0.14, '#92998b');
      for (const s of [-1, 1]) B(x + s * 0.7, 0.56, z + d / 2 + 0.03, 0.12, 0.95, 0.07, steel);
    } else if (kind === 'tree') {
      cylinder(x, 1.65, z, 0.22, 3.3, '#554c3c');
      for (let j = 0; j < 3; j++)
        batch(
          'facet',
          x + Math.sin(j * 3) * 0.65,
          3 + j * 0.65,
          z + Math.cos(j * 3) * 0.52,
          1.65,
          1.35,
          1.7,
          ['#495b3f', '#66734a', '#849358'][j],
          j,
        );
    } else if (kind === 'lamp') {
      const sign = Math.sign(x);
      B(x, 2.35, z, 0.2, 4.7, 0.2, steel);
      B(x - sign * 0.63, 4.7, z, 1.46, 0.19, 0.39, steel);
      lit(x - sign * 1.04, 4.56, z, 0.69, 0.1, 0.32);
      lamps.push([x - sign * 1.45, z]);
    } else hall(o);
  }
  // Boundary rails stop at the portal frames. The warning is visible over the lintel.
  for (const s of [-1, 1]) {
    for (let i = -extent; i <= extent; i += 2) {
      if (gates.some((g) => g.z === s * extent && Math.abs(i - g.x) < 4)) continue;
      for (const y of [0.65, 1.68]) {
        B(i, y, s * extent, 2, 0.09, 0.08, steel);
        B(s * extent, y, i, 0.08, 0.09, 2, steel);
      }
      B(i, 1, s * extent, 0.12, 2, 0.12, steel);
      B(s * extent, 1, i, 0.12, 2, 0.12, steel);
    }
    // Low-cost industrial skyline beyond the playable fence.
    for (let i = -extent; i <= extent; i += 10) {
      const y = 3 + random() * 5;
      B(i, y, s * (extent + 9), 9, 2 * y, 7, '#647177');
      B(s * (extent + 9), y, i, 7, 2 * y, 9, '#667579');
      B(i, 2 * y + 0.82, s * (extent + 9), 3, 1.64, 4, steel);
    }
  }
  for (const g of gates) {
    const across = Math.abs(g.z) === extent;
    for (const s of [-1, 1]) {
      const x = g.x + (across ? s * 3.25 : 0),
        z = g.z + (across ? 0 : s * 3.25);
      B(x, 2.1, z, 0.46, 4.2, 0.46, steel);
      for (const y of [0.8, 1.4, 2]) B(x, y, z, 0.49, 0.25, 0.49, '#cd8936');
      lit(x, 4.35, z, 0.32, 0.27, 0.32);
    }
    B(g.x, 3.95, g.z, across ? 7 : 0.45, 0.55, across ? 0.45 : 7, steel);
    B(g.x * 1.055, 1.9, g.z * 1.055, across ? 7 : 0.2, 3.8, across ? 0.2 : 7, '#202e30');
  }
  // Freight siding and striped loading apron.
  for (let x = -extent; x < extent; x += 1.35) B(x, 0.056, -24.4, 0.8, 0.06, 2, '#645f52');
  for (const z of [-25.1, -23.7]) B(0, 0.1, z, extent * 2, 0.09, 0.09, steel);
  for (let i = 0; i < 13; i++) B(24 + i * 0.8, 0.02, 22.4, 0.32, 0.04, 1.35, '#c7a355', -0.56);
  flush(yard);
  const details = new THREE.Group();
  yard.add(details);
  // Ground-only vegetation stays below knee height and never obstructs a route.
  for (let i = 0; i < 135; i++) {
    const x = (random() - 0.5) * 79,
      z = (random() - 0.5) * 79;
    if (Math.abs(x) < 6 || Math.abs(z) < 5 || blocked(x, z, 0.7)) continue;
    for (let j = 0; j < 4; j++)
      batch(
        'facet',
        x + random() * 0.68,
        0.09,
        z + random() * 0.68,
        0.14,
        0.15 + random() * 0.36,
        0.14,
        j % 2 ? '#768854' : '#919352',
        j,
      );
  }
  flush(details);
  // One shared radial texture gives the lamps soft pools without extra dynamic lights.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d'),
    gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,201,101,.35)');
  gradient.addColorStop(1, 'rgba(255,181,70,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const pool = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(7, 7),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas),
      color: 0xff9239,
      toneMapped: false,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    lamps.length,
  );
  lamps.forEach(([x, z], i) =>
    pool.setMatrixAt(i, new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(x, 0.071, z)),
  );
  pool.name = 'sector07-lamp-pools';
  details.add(pool);
  return details;
}

export function createSignals(THREE, parent, { mesh, mat, box }) {
  const yard = new THREE.Group();
  parent.add(yard);
  const caches = sites.map((site) => {
    const g = new THREE.Group();
    g.position.set(site.x, 0, site.z);
    const teal = mat('#65ffdc', 0, 0.35, true);
    const ring = mesh(g, 'ring', 0, 0.08, 0, 1.35, 1.35, 1.35, teal, 0, false);
    ring.rotation.x = Math.PI / 2;
    mesh(g, 'facet', 0, 1.1, 0, 0.32, 0.6, 0.32, teal, 0, false);
    yard.add(g);
    return g;
  });
  const terminal = new THREE.Group();
  yard.add(terminal);
  const steel = mat('#39474b', 0.5);
  const signal = mat('#ffb949', 0, 0.35, true);
  box(terminal, 0, 0.68, 0, 0.43, 1.36, 0.42, steel);
  box(terminal, 0, 1.42, 0, 1.22, 0.81, 0.24, steel);
  for (const side of [-1, 1]) {
    box(terminal, 0, 1.42, 0.13 * side, 1, 0.54, 0.04, signal);
    box(terminal, 0.43 * side, 2, 0, 0.048, 0.61, 0.048, steel);
  }
  const warning = box(yard, 0, 4, 0, 1, 0.28, 1, mat('#ff723d', 0, 0.35, true), 0, false);
  return (r) => {
    const expedition = r.mode === 'expedition';
    yard.visible = r.sector === '07' || expedition;
    if (!yard.visible) return;
    const points = routes[r.sector].sites;
    for (let i = 0; i < caches.length; i++) {
      caches[i].visible = !(r.surveyed & (1 << i));
      caches[i].position.set(points[i].x, 0, points[i].z);
    }
    terminal.visible =
      (expedition && (!r.stage || !!r.surveyed)) || r.mode === 'signal' || (r.mode === 'power' && !r.reserve);
    if (terminal.visible) {
      const site = expedition ? destination(r) : sites[r.mode === 'signal' ? 0 : 1];
      terminal.position.set(site.x, 0, site.z);
    }
    warning.visible = !!r.incoming;
    if (!r.incoming) return;
    const { x, z } = r.incoming.gate;
    warning.position.set(x, 4, z);
    warning.scale.set(Math.abs(z) === extent ? 5 : 0.6, 0.28, Math.abs(x) === extent ? 5 : 0.6);
  };
}

// A single atlas for district signs. Keep the labels visible even in Eco mode.
function signs(THREE, yard) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const labels = ['СТАНЦИЯ', 'ЛИТЕЙНЫЙ ЦЕХ', 'ГРУЗОВОЙ ДВОР', 'ЗАКРЫТО'];
  labels.forEach((label, i) => {
    const y = i * 128;
    ctx.fillStyle = '#19292c';
    ctx.fillRect(0, y, 512, 128);
    ctx.fillStyle = i === 3 ? '#df7449' : '#efb752';
    ctx.fillRect(4, y + 4, 124, 120);
    ctx.fillStyle = '#16272c';
    ctx.font = '900 82px sans-serif';
    ctx.fillText('07', 9, y + 94);
    ctx.fillStyle = '#e7e9d8';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(label, 149, y + 80, 341);
    ctx.fillRect(149, y + 99, 342, 4);
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  const positions = [],
    uvs = [];
  for (const o of obstacles) {
    const slot = ['block', 'factory', 'depot', 'ruin'].indexOf(o.kind);
    if (slot < 0) continue;
    const side = o.kind === 'block' ? -Math.sign(o.z) : Math.sign(o.z);
    const z = o.z + side * (o.d / 2 + 0.2);
    const y = o.kind === 'block' ? 2.74 : 2.05;
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ]) {
      positions.push(o.x + side * (a - 0.5) * 4.2, y + (b - 0.5) * 1.05, z);
      uvs.push(a, (3 - slot + 0.02 + b * 0.96) / 4);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  yard.add(new THREE.Mesh(geometry, material));
}
