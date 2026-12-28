import { travelFraction } from './physics.js';
import { dist } from '../math.js';
import { build, addPart, appearance } from '../progression/catalog.js';

export function prepareRun(r, p) {
  const id = r.op.id,
    drone = p.droneId;
  r.operatorLook = appearance(p, id, p.units.operator[id]);
  r.droneLook = appearance(p, drone, p.units.drone[drone]);
  r.stats = build(p, 'operator', id).stats;
  r.droneStats = build(p, 'drone', drone).stats;
  r.hp = r.maxhp = r.stats.hp;
  r.cellsCollected = 0;
  r.energy = r.maxenergy = r.stats.energy;
  r.damageScale = 100 / (100 + r.stats.defense);
  r.droneTime = r.droneWait = r.scan = 0;
  r.encounters = {};
  r.clearedWave = 0;
}

export function completeProgress(p, r, xp) {
  const operator = r.operatorLook,
    drone = r.droneLook;
  p.units.operator[operator.id].xp += xp;
  p.units.drone[drone.id].xp += xp;
  for (const [kind, count] of Object.entries(r.encounters)) {
    const archive = p.progress.archive ??= {};
    archive[kind] = (archive[kind] ?? 0) + count;
  }
  const bonus = { credits: 0, scrap: 0, first: false };
  // Legacy best is a reached wave. Only a clear recorded by this simulation counts.
  if (r.clearedWave >= 5) {
    if (p.progress.fieldRewards === 0) {
      bonus.first = true;
      bonus.credits = 100;
      addPart(p, 'scout-pack');
      p.droneIds.push('bastion');
    } else {
      bonus.scrap = 10;
      p.materials.scrap += bonus.scrap;
    }
    p.progress.fieldRewards++;
  }
  if (r.clearedWave >= 15) {
    bonus.aurora = addPart(p, 'aurora');
    if (bonus.aurora) bonus.credits += 300;
    else p.materials.scrap += 30;
  }
  const collected = {
    scrap: r.cellsCollected * 2,
    circuits: r.clearedWave * 2,
    polymer: r.cellsCollected,
    crystal: Math.floor(r.clearedWave / 5),
  };
  for (const [key, n] of Object.entries(collected)) p.materials[key] += n;
  collected.scrap += bonus.scrap + (bonus.aurora === false ? 30 : 0);
  bonus.collected = collected;
  return bonus;
}

export function updateSupport(r, dt) {
  const d = r.droneStats,
    scout = r.droneLook.id === 'scout';
  r.droneWait = Math.max(0, r.droneWait - dt);
  r.droneTime = Math.max(0, r.droneTime - dt);
  const radius = (((7 * d.vision) / 100) * r.stats.vision) / 100;
  if (!r.droneWait) {
    r.droneWait = 0.25;
    if (scout || r.enemies.some((e) => dist(r, e) < radius)) {
      r.droneTime = (3 * d.autonomy * d.energy) / 10000;
      r.droneWait = (8 * 100) / d.speed;
    }
  }
  r.damageScale = 100 / (100 + r.stats.defense);
  if (!scout && r.droneTime > 0) r.damageScale *= 1 - Math.min(0.6, d.defense / 450);
  r.scan = scout && r.droneTime > 0 ? radius : 0;
}

// A scan attracts cells in range. The existing pickup/repair logic still handles delivery.
export function attract(r, cell, dt) {
  const range = dist(r, cell);
  if (range < 1.6 || range > r.scan || travelFraction(cell, r, 0.12) < 1) return;
  const d = r.droneStats;
  const f = Math.min(1, (dt * 0.022 * d.speed * (d.defense / 90) * (d.cargo / 75)) / range);
  cell.x += (r.x - cell.x) * f;
  cell.z += (r.z - cell.z) * f;
}
