import { dist, TAU } from '../math.js';
import { variants } from './data.js';
import { obstacles, blocked, travelFraction, slide } from './physics.js';
export function spawnEnemy(r, random = Math.random) {
  const boss = r.wave % 5 === 0 && r.spawned === r.quota - 1;
  let q = random(),
    kind = boss ? 'boss' : r.wave >= 3 && q < 0.25 ? 'heavy' : r.wave >= 2 && q < 0.62 ? 'runner' : 'walker';
  let v = variants[kind];
  for (let i = 0; i < 32; i++) {
    let a = random() * TAU,
      d = 21 + random() * 5,
      x = Math.sin(a) * d,
      z = Math.cos(a) * d;
    if (!blocked(x, z, v.scale * 0.43) && Math.hypot(x - r.x, z - r.z) > 8) {
      r.enemies.push({
        id: ++r.nextId,
        x,
        z,
        kind,
        hp: v.hp + Math.floor((r.wave - 1) / 5),
        maxhp: v.hp + Math.floor((r.wave - 1) / 5),
        slow: 0,
        hit: 0,
        face: 0,
        walk: 0,
        offset: random() * TAU,
      });
      r.spawned++;
      return true;
    }
  }
  return false;
}
export function stepEnemy(r, e, dt) {
  const v = variants[e.kind],
    radius = v.scale * 0.36,
    dPlayer = dist(r, e);
  // Large enemies only need room to reach melee distance, not the player's center.
  const reach = 1.05 * v.scale;
  const chase =
    dPlayer < 5 &&
    travelFraction(e, r, 0) === 1 &&
    (dPlayer < reach || travelFraction(e, r, radius) * dPlayer > dPlayer - reach);
  e.slow = Math.max(0, e.slow - dt);
  e.hit = Math.max(0, e.hit - dt);
  if (chase && dPlayer < reach) {
    r.hp -= dt * (r.damageScale ?? 1) * (e.kind === 'boss' ? 16 : 6);
    r.hurt = 0.15;
    return;
  }
  if (!chase && Math.hypot(e.x, e.z) < 2.1 + v.scale * 0.3) {
    r.core -= dt * (e.kind === 'boss' ? 11 : e.kind === 'heavy' ? 4 : 2.4);
    return;
  }
  const angle = chase ? Math.atan2(r.x - e.x, r.z - e.z) : Math.atan2(-e.x, -e.z);
  const speed = v.speed * (e.slow > 0 ? 0.48 : 1) * (1 + Math.min(0.5, (r.wave - 1) * 0.025));
  // Keep the same side during a detour, even when a few direct steps become possible.
  e.detour = Math.max(0, (e.detour || 0) - dt);
  for (const off of [0, 0.62, 1.25, 1.57, 2.1, 2.65, Math.PI]) {
    const a = angle + off * (e.side || 1),
      dx = Math.sin(a) * speed * dt,
      dz = Math.cos(a) * speed * dt;
    if (blocked(e.x + dx, e.z + dz, radius)) {
      if (off === 0) {
        if (!e.detour) {
          const wall = obstacles.find(
            (o) => Math.abs(e.x + dx - o.x) < o.w / 2 + radius && Math.abs(e.z + dz - o.z) < o.d / 2 + radius,
          );
          e.side = wall && dz * (wall.x - e.x) - dx * (wall.z - e.z) > 0 ? -1 : 1;
        }
        e.detour = 0.6;
      }
      continue;
    }
    let sepX = 0,
      sepZ = 0;
    for (const other of r.enemies) {
      if (other === e) continue;
      const k = dist(e, other),
        gap = (0.68 * (v.scale + variants[other.kind].scale)) / 2;
      if (k > 0.01 && k < gap) {
        sepX += ((e.x - other.x) / k) * (gap - k) * dt * 2;
        sepZ += ((e.z - other.z) / k) * (gap - k) * dt * 2;
      }
    }
    // Step around a crowd instead of balancing indefinitely against its push.
    if (sepX * dx + sepZ * dz < -0.65 * (dx * dx + dz * dz)) {
      const side = sepX * dz - sepZ * dx >= 0 ? 1 : -1;
      slide(e, 0.35 * dx + side * dz, 0.35 * dz - side * dx, radius);
    } else slide(e, dx + sepX, dz + sepZ, radius);
    e.face = a;
    e.walk += dt * speed * 3;
    return;
  }
}
