import { pylons } from './nexus.js';
import { buildings } from './observatory.js';
import { structures } from './forest.js';
import { walls } from './underground.js';
import { extent, obstacles as surface, reactorRadius } from './sector.js';
export let obstacles = surface;
// Fixed broad phase for the common player, enemy and projectile radii.
const size = 7,
  count = Math.ceil((2 * extent) / size);
const index = (v) => Math.min(count - 1, Math.floor((v + extent) / size));
let buckets;
export function selectMap(sector) {
  const next =
    sector === '00'
      ? pylons
      : sector === '03'
        ? buildings
        : sector === '19'
          ? structures
          : sector === '12'
            ? walls
            : surface;
  if (buckets && obstacles === next) return;
  obstacles = next;
  buckets = Array.from({ length: count * count }, () => []);
  for (const o of obstacles) {
    for (let i = index(o.x - o.w / 2 - 1); i <= index(o.x + o.w / 2 + 1); i++)
      for (let j = index(o.z - o.d / 2 - 1); j <= index(o.z + o.d / 2 + 1); j++)
        buckets[i * count + j].push(o);
  }
}
selectMap('07');
export function blocked(x, z, r = 0.36) {
  if (Math.abs(x) > extent - r || Math.abs(z) > extent - r) return true;
  for (const o of r <= 1 ? buckets[index(x) * count + index(z)] : obstacles) {
    let dx = Math.max(Math.abs(x - o.x) - o.w / 2, 0),
      dz = Math.max(Math.abs(z - o.z) - o.d / 2, 0);
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}
export function slide(a, dx, dz, r = 0.4) {
  const free = (x, z) => !blocked(x, z, r) && Math.hypot(x, z) > reactorRadius + r;
  if (free(a.x + dx, a.z)) a.x += dx;
  if (free(a.x, a.z + dz)) a.z += dz;
}
// First contact along a horizontal segment, including the arena edge and reactor.
// Expand walls by the moving object's clearance so even a short corner crossing counts.
export function travelFraction(from, to, radius, reactor = true, walls = obstacles) {
  const x = from.x,
    z = from.z,
    dx = to.x - x,
    dz = to.z - z,
    edge = extent - radius;
  let limit = 1;
  if (dx) limit = Math.min(limit, (Math.sign(dx) * edge - x) / dx);
  if (dz) limit = Math.min(limit, (Math.sign(dz) * edge - z) / dz);
  for (const o of walls) {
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
  if (!reactor) return Math.max(0, limit);
  const lengthSq = dx * dx + dz * dz,
    dot = x * dx + z * dz;
  const discriminant = dot * dot - lengthSq * (x * x + z * z - (reactorRadius + radius) ** 2);
  if (dot < 0 && discriminant > 0) limit = Math.min(limit, (-dot - Math.sqrt(discriminant)) / lengthSq);
  return Math.max(0, limit);
}
export function clearPath(a, b) {
  return travelFraction(a, b, 0.06, false) === 1;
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
  let speed =
      (r.stats?.speed ?? r.op.speed) *
      r.speed *
      (r.abilitySpeed ?? 1) *
      (r.chilled ? 0.75 : 1) *
      (r.boost > 0 ? 2.45 : 1),
    mix = 1 - Math.exp(-dt * 18);
  r.vx += (dx * speed - r.vx) * mix;
  r.vz += (dz * speed - r.vz) * mix;
  slide(r, r.vx * dt, r.vz * dt, 0.42);
  if (len > 0.1) r.face = Math.atan2(dx, dz);
  r.vy -= 15 * dt;
  r.y = Math.max(0, r.y + r.vy * dt);
  if (!r.y && r.vy < 0) r.vy = 0;
}
