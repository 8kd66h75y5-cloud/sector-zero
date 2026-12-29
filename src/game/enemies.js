import { approach } from './navigation.js';
import { dist } from '../math.js';
import { variants } from './data.js';
import { obstacles, blocked, travelFraction, slide } from './physics.js';
export { spawnEnemy } from './arrivals.js';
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
    r.hp -= dt * (r.damageScale ?? 1) * (['boss', 'station_guardian'].includes(e.kind) ? 16 : 6);
    r.hurt = 0.15;
    return;
  }
  if (!chase && Math.hypot(e.x, e.z) < 2.1 + v.scale * 0.3) {
    r.core -= dt * (['boss', 'station_guardian'].includes(e.kind) ? 11 : e.kind === 'heavy' ? 4 : 2.4);
    return;
  }
  if (chase) e.target = null;
  const target = chase ? r : approach(e, radius, dt);
  const angle = Math.atan2(target.x - e.x, target.z - e.z);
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
