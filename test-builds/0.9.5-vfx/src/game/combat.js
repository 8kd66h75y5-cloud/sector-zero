import { dist } from '../math.js';
import { variants } from './data.js';
import { clearPath, blocked } from './physics.js';
export function effect(r, x, z, y, color, type = 'spark') {
  r.fx.push({
    id: ++r.nextId,
    x,
    z,
    y,
    color,
    type,
    life: type === 'ring' ? 0.45 : 0.38,
    max: type === 'ring' ? 0.45 : 0.38,
  });
  if (r.fx.length > 32) r.fx.shift();
}
export function usePulse(r) {
  const cost = r.mod.cost * (r.inField ? 1.25 : 1);
  if (r.fire > 0 || r.energy < cost || r.phase !== 'combat') return false;
  let near = r.enemies
    .filter((e) => dist(r, e) < 15 && clearPath(r, e))
    .sort((a, b) => dist(r, a) - dist(r, b))[0];
  if (!near) return false;
  let dx = near.x - r.x,
    dz = near.z - r.z,
    d = Math.hypot(dx, dz) || 1;
  r.face = Math.atan2(dx, dz);
  r.fire = r.mod.rate;
  r.energy -= cost;
  r.bolts.push({
    id: ++r.nextId,
    x: r.x,
    z: r.z,
    y: 1.35 + r.y,
    dx: dx / d,
    dz: dz / d,
    life: 0.85,
    color: r.mod.color,
  });
  effect(r, r.x, r.z, 1.3 + r.y, r.mod.color, 'ring');
  return true;
}
function damageEnemy(r, e, power) {
  if (e.hp <= 0) return;
  const multiplier = e.barrier ? 0.6 : e.kind === 'crystal' && e.fieldTime > 0 ? 0.5 : e.guarded ? 0.75 : 1;
  e.hp -= power * multiplier;
  e.hit = 0.16;
  if (r.mod.id === 'frost') e.slow = 1.5;
  if (e.hp <= 0) {
    r.cleared++;
    r.kills++;
    if (r.encounters) r.encounters[e.kind] = (r.encounters[e.kind] ?? 0) + 1;
    r.credits += variants[e.kind].value;
    effect(r, e.x, e.z, 0.9, '#b7e7c8', 'ring');
    r.cells.push({
      id: ++r.nextId,
      x: e.x,
      z: e.z,
      life: 20,
      value: ['boss', 'station_guardian'].includes(e.kind) ? 4 : 1,
    });
  }
}
export function stepBolts(r, dt) {
  for (const b of r.bolts) {
    b.life -= dt;
    if (b.life <= 0) continue;
    let n = Math.max(1, Math.ceil((dt * 19) / 0.35)),
      step = (dt * 19) / n;
    for (let i = 0; i < n; i++) {
      b.x += b.dx * step;
      b.z += b.dz * step;
      if (blocked(b.x, b.z, 0.04)) {
        b.life = 0;
        break;
      }
      let e = r.enemies.find((a) => a.hp > 0 && dist(a, b) < variants[a.kind].scale * 0.62);
      if (e) {
        damageEnemy(r, e, r.mod.power + r.power);
        effect(r, b.x, b.z, 0.85, b.color);
        if (r.mod.id === 'nova') {
          for (const other of r.enemies)
            if (other !== e && other.hp > 0 && dist(other, e) < 2.0) damageEnemy(r, other, 1 + r.power * 0.3);
        }
        b.life = 0;
        break;
      }
    }
  }
  r.bolts = r.bolts.filter((b) => b.life > 0);
  r.enemies = r.enemies.filter((e) => e.hp > 0);
}
