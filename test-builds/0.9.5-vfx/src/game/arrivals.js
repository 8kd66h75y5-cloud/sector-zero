import { dist, TAU } from '../math.js';
import { variants } from './data.js';
import { entries, gates } from './sector.js';
import { blocked, travelFraction, obstacles } from './physics.js';
export const crowdLimit = 12;

function safe(r, point) {
  const d = dist(point, r);
  if (d < 15 || blocked(point.x, point.z, 1) || r.enemies.some((e) => dist(point, e) < 1.9)) return false;
  // The follow camera looks along -Z at yaw zero. Only tall walls can mask an entrance.
  const front = (r.x - point.x) * Math.sin(r.yaw) + (r.z - point.z) * Math.cos(r.yaw);
  return (
    front <= d * 0.25 ||
    travelFraction(
      r,
      point,
      0,
      false,
      obstacles.filter((o) => o.h >= 5),
    ) < 1
  );
}

function choose(r, random) {
  const start = Math.floor(random() * entries.length);
  // Visit every gate before trying a different lane at the same gate.
  for (let i = 0; i < entries.length; i++) {
    const p = entries[(start + 3 * (i % gates.length) + Math.floor(i / gates.length)) % entries.length];
    if (safe(r, p)) return p;
  }
  return null;
}
export function spawnEnemy(r, random = Math.random, point = choose(r, random)) {
  if (!point || !safe(r, point)) return false;
  const boss = r.wave % 5 === 0 && r.spawned === r.quota - 1;
  const q = random(),
    kind =
      r.sector === '00'
        ? r.mode === 'dawn' && !r.spawned
          ? 'zero_core'
          : r.spawned === 3
            ? 'zero'
            : 'mirage'
        : r.sector === '03'
          ? r.mode === 'zero' && !r.spawned
            ? 'orbital_resonance'
            : r.spawned % 2
              ? 'frost'
              : 'pulsar'
          : r.sector === '19'
            ? r.mode === 'circuit' && !r.spawned
              ? 'crystal_keeper'
              : r.spawned % 2
                ? 'conductor'
                : 'crystal'
            : r.sector === '12'
              ? r.mode === 'depth' && r.spawned === 0
                ? 'resonator'
                : r.spawned % 2
                  ? 'rift'
                  : 'phantom'
              : boss
                ? r.mode === 'frontier'
                  ? 'station_guardian'
                  : 'boss'
                : r.mode === 'frontier' && r.spawned === 1
                  ? 'crawler'
                  : r.wave >= 3 && q < 0.25
                    ? 'heavy'
                    : r.wave >= 2 && q < 0.62
                      ? 'runner'
                      : 'walker';
  const hp = variants[kind].hp + Math.floor((r.wave - 1) / 5);
  const { x, z } = point;
  r.enemies.push({
    id: ++r.nextId,
    x,
    z,
    kind,
    hp,
    maxhp: hp,
    slow: 0,
    hit: 0,
    face: Math.atan2(-x, -z),
    walk: 0,
    offset: random() * TAU,
  });
  if (r.encounters) r.encounters[kind] ??= 0;
  r.spawned++;
  return true;
}
export function advanceArrivals(r, dt, random) {
  r.delay -= dt;
  if (r.spawned >= r.quota || r.enemies.length >= crowdLimit) {
    r.incoming = null;
    return;
  }
  if (r.delay > 0.5) return;
  if (!r.incoming) {
    r.incoming = choose(r, random);
    r.delay = r.incoming ? Math.max(0.32, r.delay) : 0.65;
    return;
  }
  if (r.delay > 0) return;
  const added = spawnEnemy(r, random, r.incoming);
  r.incoming = null;
  r.delay = added ? Math.max(0.35, 1.05 - r.wave * 0.055) : 0.35;
}
