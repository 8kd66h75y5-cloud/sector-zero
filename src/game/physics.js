import { dist } from '../math.js';
export const obstacles = [
  { x: -15, z: -12, w: 8, d: 6 },
  { x: 14, z: -12, w: 7, d: 9 },
  { x: -18, z: 11, w: 6, d: 9 },
  { x: 15, z: 12, w: 8, d: 7 },
  { x: -10, z: 20, w: 5, d: 2.8 },
  { x: 10, z: -22, w: 5, d: 2.8 },
  { x: -23, z: -2, w: 3, d: 6 },
  { x: 23, z: 3, w: 3, d: 6 },
  { x: -9, z: 5, w: 2.1, d: 2.1 },
  { x: 8, z: -6, w: 2.1, d: 2.1 },
];
export function blocked(x, z, r = 0.36) {
  if (Math.abs(x) > 28 - r || Math.abs(z) > 28 - r) return true;
  for (const o of obstacles) {
    let dx = Math.max(Math.abs(x - o.x) - o.w / 2, 0),
      dz = Math.max(Math.abs(z - o.z) - o.d / 2, 0);
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}
export function slide(a, dx, dz, r = 0.4) {
  const free = (x, z) => !blocked(x, z, r) && Math.hypot(x, z) > 1.65 + r;
  if (free(a.x + dx, a.z)) a.x += dx;
  if (free(a.x, a.z + dz)) a.z += dz;
}
// First contact along a horizontal segment, including the arena edge and reactor.
// Expand walls by the moving object's clearance so even a short corner crossing counts.
export function travelFraction(from, to, radius) {
  const x = from.x,
    z = from.z,
    dx = to.x - x,
    dz = to.z - z,
    edge = 28 - radius;
  let limit = 1;
  if (dx) limit = Math.min(limit, (Math.sign(dx) * edge - x) / dx);
  if (dz) limit = Math.min(limit, (Math.sign(dz) * edge - z) / dz);
  for (const o of obstacles) {
    const w = o.w / 2 + radius,
      h = o.d / 2 + radius;
    if ((!dx && Math.abs(o.x - x) > w) || (!dz && Math.abs(o.z - z) > h)) continue;
    const tx = dx ? (o.x - x) / dx : 0,
      tz = dz ? (o.z - z) / dz : 0;
    const sx = dx ? w / Math.abs(dx) : Infinity,
      sz = dz ? h / Math.abs(dz) : Infinity;
    const enter = Math.max(0, tx - sx, tz - sz),
      exit = Math.min(tx + sx, tz + sz);
    if (enter <= exit) limit = Math.min(limit, enter);
  }
  const lengthSq = dx * dx + dz * dz,
    dot = x * dx + z * dz;
  const discriminant = dot * dot - lengthSq * (x * x + z * z - (1.65 + radius) ** 2);
  if (dot < 0 && discriminant > 0) limit = Math.min(limit, (-dot - Math.sqrt(discriminant)) / lengthSq);
  return Math.max(0, limit);
}
export function clearPath(a, b) {
  let n = Math.max(1, Math.ceil(dist(a, b) / 0.65));
  for (let i = 1; i < n; i++)
    if (blocked(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, 0.06)) return false;
  return true;
}

export function movePlayer(r, dt, input) {
  let x = input.x || 0,
    z = input.z || 0,
    len = Math.hypot(x, z);
  if (len > 1) {
    x /= len;
    z /= len;
  }
  let dx = x * Math.cos(r.yaw) + z * Math.sin(r.yaw),
    dz = -x * Math.sin(r.yaw) + z * Math.cos(r.yaw);
  if (input.jump && r.y < 0.01) {
    r.vy = 5.1;
  }
  if (r.boost > 0 && len < 0.1) {
    dx = Math.sin(r.face);
    dz = Math.cos(r.face);
  }
  let speed = (r.stats?.speed ?? r.op.speed) * r.speed * (r.boost > 0 ? 2.45 : 1),
    mix = 1 - Math.exp(-dt * 12);
  r.vx += (dx * speed - r.vx) * mix;
  r.vz += (dz * speed - r.vz) * mix;
  slide(r, r.vx * dt, r.vz * dt, 0.42);
  if (len > 0.1) r.face = Math.atan2(dx, dz);
  r.vy -= 15 * dt;
  r.y = Math.max(0, r.y + r.vy * dt);
  if (!r.y && r.vy < 0) r.vy = 0;
}
