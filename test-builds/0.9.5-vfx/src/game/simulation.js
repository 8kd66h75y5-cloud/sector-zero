import { explore } from './expedition.js';
import { updateNexus } from './nexus.js';
import { localFields } from './observatory.js';
import { shields } from './forest.js';
import { selectMap } from './physics.js';
import { fields } from './underground.js';
import { advanceStory } from './campaign.js';
import { sites } from './sector.js';
import { attract, updateSupport } from './support.js';
import { clamp, dist } from '../math.js';
import { movePlayer } from './physics.js';
import { effect, usePulse, stepBolts } from './combat.js';
import { advanceArrivals } from './arrivals.js';
import { stepEnemy } from './enemies.js';
export function step(r, dt, input, random = Math.random) {
  if (r.phase !== 'combat') return;
  dt = clamp(dt, 0, 0.08);
  selectMap(r.sector);
  r.time += dt;
  if (r.sector === '03') localFields(r);
  if (r.sector === '19') shields(r, dt);
  if (r.sector === '12') fields(r, dt);
  r.fire = Math.max(0, r.fire - dt);
  r.boost = Math.max(0, r.boost - dt);
  r.boostWait = Math.max(0, r.boostWait - dt);
  r.hurt = Math.max(0, r.hurt - dt);
  r.energy = Math.min(r.maxenergy, r.energy + dt * (r.stats?.regen ?? 19) * r.regen * (r.pulsing ? 0.5 : 1));
  if (input.boost && r.boostWait <= 0 && r.energy >= 22 && (!r.stats || r.stamina >= r.stats.staminaCost)) {
    if (r.stats) r.stamina -= r.stats.staminaCost;
    r.boost = 0.28;
    r.boostWait = 1.5;
    r.energy -= 22;
    effect(r, r.x, r.z, 0.12, '#8de6ed', 'ring');
  }
  if (r.stats) updateSupport(r, dt, input.ability);

  movePlayer(r, dt, input);
  if (r.mode === 'expedition') {
    r.fx = r.fx.filter((f) => (f.life -= dt) > 0);
    return explore(r);
  }
  if (r.free) return;
  if (r.sector === '00') updateNexus(r);
  advanceArrivals(r, dt, random);
  if (input.fire) usePulse(r);
  stepBolts(r, dt);
  for (const e of r.enemies) stepEnemy(r, e, dt);
  for (let i = 0; r.sector === '07' && i < sites.length; i++) {
    const site = sites[i];
    if (r.surveyed & (1 << i) || dist(r, site) >= 1.55) continue;
    r.surveyed |= 1 << i;
    r.notice = site.name + ' · +2 заряда';
    r.cells.push({ id: ++r.nextId, x: site.x, z: site.z, life: 1, value: 2 });
  }
  for (const c of r.cells) {
    c.life -= dt;
    if (r.scan || (r.droneStats?.search > 1 && r.battery > 0)) attract(r, c, dt);
    if (dist(r, c) < 1.6) {
      c.life = 0;
      if (r.stats) r.cellsCollected += c.value;
      r.credits += c.value * 2;
      r.energy = Math.min(r.maxenergy, r.energy + 18 * c.value);
      if (r.core < 100) r.repaired = true;
      r.core = Math.min(100, r.core + (r.droneStats?.repair ?? 1) * (r.op.id === 'warden' ? 5 : 2) * c.value);
      effect(r, c.x, c.z, 0.45, '#ffe0a2', 'ring');
    }
  }
  r.cells = r.cells.filter((c) => c.life > 0);
  r.fx.forEach((f) => (f.life -= dt));
  r.fx = r.fx.filter((f) => f.life > 0);
  r.hp = clamp(r.hp, 0, r.maxhp);
  r.core = clamp(r.core, 0, 100);
  if (r.hp <= 0 || r.core <= 0) {
    r.phase = 'done';
    r.result = false;
    return;
  }
  if (advanceStory(r)) return;
  if (r.spawned >= r.quota && !r.enemies.length) {
    if (r.stats) r.clearedWave = r.wave;
    if ((r.mode === 'mission' || r.mode === 'frontier') && r.wave >= 5) {
      r.phase = 'done';
      r.result = true;
    } else {
      r.phase = 'upgrade';
      r.bolts = [];
      r.notice = 'ВОЛНА ОЧИЩЕНА';
    }
  }
}
