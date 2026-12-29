import { TAU } from '../math.js';
import { variants } from '../game/data.js';

// One draw per visible shape. The simulation owns lifetimes and damage.
export function createSignals(THREE, parent, geos) {
  const material = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
    toneMapped: false,
  });
  const dummy = new THREE.Object3D(),
    tint = new THREE.Color();
  const batches = [];
  function batch(shape, limit) {
    const mesh = new THREE.InstancedMesh(geos[shape], material, limit);
    mesh.name = 'signals-' + shape;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    batches.push(mesh);
    parent.add(mesh);
    return (color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, strength = 1) => {
      if (mesh.count >= limit) return;
      dummy.position.set(x, y, z);
      dummy.scale.set(w, h, d);
      dummy.rotation.set(rx, ry, rz);
      dummy.updateMatrix();
      mesh.setMatrixAt(mesh.count, dummy.matrix);
      mesh.setColorAt(mesh.count++, tint.set(color).multiplyScalar(strength));
    };
  }
  const torus = batch('ring', 96),
    shard = batch('facet', 160),
    bar = batch('box', 16);
  const ring = (color, x, y, z, size, strength = 1) =>
    torus(color, x, y, z, size, size, size, Math.PI / 2, 0, 0, strength);
  function link(color, x, y, z, end) {
    const dx = end.x - x,
      dy = end.y - y,
      dz = end.z - z;
    const length = Math.hypot(dx, dy, dz);
    if (length < 0.01) return;
    dummy.position.set(x, y, z);
    dummy.lookAt(end.x, end.y, end.z);
    const { x: rx, y: ry, z: rz } = dummy.rotation;
    bar(color, x + dx / 2, y + dy / 2, z + dz / 2, 0.025, 0.025, length, rx, ry, rz);
  }
  function operator(r, d, motion) {
    const { x, y, z, op, stats } = r;
    const age = stats.cooldown - r.abilityWait;
    const alternate = r.operatorLook.mutationPath === 'B';
    const pulse = motion ? r.time * 1.6 : 0;
    if (r.abilityTime > 0) {
      switch (op.id) {
        case 'vanguard':
          ring('#ffc865', x, y + 0.08, z, 0.74);
          torus('#ffc865', x, y + 0.92, z, 0.74, 1.05, 0.74, 0, pulse);
          ring('#ffe5a7', x, y + 0.12 + (1.55 * r.abilityTime) / stats.abilityDuration, z, 0.68);
          break;
        case 'warden':
          link('#74ffea', x, y + 1, z, d);
          break;
        case 'nomad':
          for (const c of r.cells)
            if (Math.hypot(c.x - x, c.z - z) < r.scan) ring('#ffdb76', c.x, 0.1, c.z, 0.48);
          break;
        case 'sentinel':
          ring('#8ffae0', x, y + 0.09, z, 0.68);
          if (r.sector === '07') ring('#8ffae0', 0, 0.085, 0, 2.85);
          break;
        case 'atlas':
          for (let i = 0; i < 6; i++) {
            const a = (i * TAU) / 6 + pulse * 0.35;
            shard(
              alternate ? '#a0edff' : '#87c9eb',
              x + 0.67 * Math.sin(a),
              y + 0.95,
              z + 0.67 * Math.cos(a),
              alternate ? 0.13 : 0.24,
              alternate ? 0.38 : 0.62,
              0.1,
              0,
              a,
              alternate ? 0.48 : 0,
            );
          }
          break;
        case 'echo':
          ring(
            '#96f6ff',
            x,
            0.08,
            z,
            r.scan * (motion ? 0.12 + 0.88 * (((1 - r.abilityTime / stats.abilityDuration) * 3) % 1) : 1),
          );
          ring('#96f6ff', x, 0.1, z, alternate ? 0.53 : 0.84);
          break;
      }
    } else if (r.abilityWait > 0 && age < 0.72) {
      const u = motion ? age / 0.72 : 0.4;
      if (op.id === 'spectre') {
        const a = r.face;
        for (let i = 0; i < 4; i++) {
          const dist = 0.35 + i * 0.34;
          shard(
            '#7adfff',
            x - dist * Math.sin(a),
            y + 0.8,
            z - dist * Math.cos(a),
            0.12,
            0.52 * (1 - u),
            0.23,
            0,
            a,
          );
        }
      }
      if (op.id === 'phoenix')
        for (let i = -1; i <= 1; i++) bar('#ff9855', x + i * 0.32, y + 0.4 + u, z, 0.05, 0.6, 0.05);
      if (op.id === 'chimera')
        for (let i = 0; i < 3; i++)
          torus(
            '#de98ff',
            x,
            y + 0.36 + u,
            z,
            0.7,
            0.7,
            0.7,
            Math.PI / 2 + (alternate ? 0.25 : 0.55),
            0,
            (i * TAU) / 3,
          );
    }
  }
  function support(r, d, motion) {
    if (r.droneTime <= 0) return;
    const { x, y, z } = d;
    switch (r.droneLook.id) {
      case 'scout':
        ring('#69ebe5', x, y - 0.16, z, 0.46 + (motion ? 0.09 * Math.sin(r.time * 4) : 0));
        break;
      case 'medic':
        bar('#79ff9e', x, y + 0.42, z, 0.4, 0.09, 0.09);
        bar('#79ff9e', x, y + 0.42, z, 0.09, 0.4, 0.09);
        bar('#79ff9e', x, y + 0.42, z, 0.09, 0.09, 0.4);
        break;
      case 'bastion':
        torus('#ffc85a', x, y, z, 0.54, 0.42, 0.54);
        ring('#ffc85a', r.x, r.y + 0.24, r.z, 0.71);
        break;
      case 'harvester':
        shard('#ff9f61', x, y + 0.4, z, 0.15, 0.22, 0.15);
        for (const c of r.cells)
          if (Math.hypot(c.x - r.x, c.z - r.z) < r.scan) {
            link('#ff9f61', c.x, 0.55, c.z, d);
            break;
          }
    }
  }
  return (r, d, motion) => {
    for (const mesh of batches) mesh.count = 0;
    operator(r, d, motion);
    support(r, d, motion);
    for (const f of r.fx) {
      const life = f.life / f.max,
        radius = motion ? 0.15 + (1 - life) * 1.02 : 0.42;
      ring(f.color, f.x, f.y, f.z, radius, life);
      if (motion && f.type !== 'ring')
        for (let i = 0; i < 4; i++) {
          const a = (i * TAU) / 4 + f.id;
          shard(
            f.color,
            f.x + radius * Math.cos(a),
            f.y + life * (1 - life) * 1.8,
            f.z + radius * Math.sin(a),
            0.09 * life,
            0.15 * life,
            0.09 * life,
            0,
            a,
            a,
            life,
          );
        }
    }
    for (const e of r.enemies) {
      const v = variants[e.kind];
      if (v.scale >= 1.5) ring(v.color, e.x, 0.06, e.z, v.scale * 0.78);
      if (e.guarded || e.barrier || e.fieldTime > 0 || e.echoes)
        ring('#bcb5ff', e.x, 0.13, e.z, e.kind === 'conductor' && e.fieldTime > 0 ? 5 : 0.79);
    }
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
  };
}
