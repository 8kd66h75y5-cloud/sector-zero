import { effect } from './combat.js';
import { cargo } from './expedition.js';
import { onOperation } from '../progression/rewards.js';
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
  r.battery = r.droneStats.energy;
  r.stamina = r.stats.stamina;
  r.abilityTime = r.abilityWait = 0;
  r.abilitySpeed = 1;
  r.repaired = false;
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
    const archive = (p.progress.archive ??= {});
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
  // Carry fractional gather gains across operations in hundredths of scrap.
  const metal = Math.round(r.cellsCollected * 200 * r.droneStats.gather) + (p.progress.metalRemainder ?? 0);
  p.progress.metalRemainder = metal % 100;
  const collected =
    r.mode === 'expedition'
      ? cargo(r.result && r.phase === 'done' && r.stage ? r.surveyed : 0)
      : {
          scrap: Math.floor(metal / 100),
          circuits: r.clearedWave * 2,
          polymer: r.cellsCollected,
          crystal: Math.floor(r.clearedWave / 5),
        };
  for (const [key, n] of Object.entries(collected)) p.materials[key] += n;
  collected.scrap += bonus.scrap + (bonus.aurora === false ? 30 : 0);
  bonus.collected = collected;
  bonus.boxes = onOperation(p, r, bonus);
  return bonus;
}

function activate(r) {
  const s = r.stats,
    id = r.op.id;
  if (r.abilityWait > 0 || r.energy < s.abilityCost) return;
  if (id === 'phoenix') {
    if (r.energy >= r.maxenergy) return;
    r.energy = Math.min(r.maxenergy + s.abilityCost, r.energy + s.abilityCost + 42 * s.abilityEffect);
  } else if (id === 'chimera') {
    if (r.hp >= r.maxhp) return;
    r.hp = Math.min(r.maxhp, r.hp + 32 * s.abilityEffect);
  } else if (id === 'warden') {
    r.abilityTime = s.abilityDuration;
    r.droneWait = 0;
    if (r.core < 100) r.repaired = true;
    r.core = Math.min(100, r.core + 18 * s.abilityEffect * r.droneStats.repair);
  } else if (id === 'spectre') {
    r.boost = 0.42 * s.abilityEffect;
  } else r.abilityTime = s.abilityDuration;
  r.abilityWait = s.cooldown;
  r.energy -= s.abilityCost;
  effect(r, r.x, r.z, 0.6, r.op.color, 'ring');
}

export function updateSupport(r, dt, ability) {
  const s = r.stats,
    d = r.droneStats;
  r.stamina = Math.min(s.stamina, r.stamina + s.staminaRegen * dt);
  r.abilityTime = Math.max(0, r.abilityTime - dt);
  r.abilityWait = Math.max(0, r.abilityWait - dt);
  if (ability) activate(r);
  const active = r.abilityTime > 0,
    id = r.op.id;
  r.abilitySpeed = active ? s.abilitySpeed : 1;
  r.damageScale = 100 / (100 + s.defense);
  if (active && (id === 'atlas' || id === 'vanguard'))
    r.damageScale *= 1 - s.abilityDefense * s.abilityEffect;
  const scan =
    active && (id === 'echo' || id === 'nomad') ? (s.abilityRadius * s.abilityEffect * s.vision) / 100 : 0;
  if (active && id === 'sentinel' && r.core < 100) {
    r.core = Math.min(100, r.core + dt * 5 * s.abilityEffect * d.repair);
    r.repaired = true;
  }
  const type = r.droneLook.id,
    scout = type === 'scout',
    medic = type === 'medic',
    harvest = type === 'harvester';
  const sync = active && id === 'warden' ? 1 + 0.4 * s.abilityEffect : 1;
  const power = d.support * sync;
  r.droneWait = Math.max(0, r.droneWait - dt);
  r.droneTime = Math.max(0, r.droneTime - dt);
  const drain =
    (Math.hypot(r.vx, r.vz) > 0.1 ? d.flightCost : 0) + (r.hurt > 0 ? 1200 / (d.defense * d.stability) : 0);
  r.battery = Math.min(d.energy, Math.max(0, r.battery + dt * (d.autonomy * 0.055 - drain)));
  const radius = (((d.radius * d.vision) / 100) * s.vision) / 100;
  if (!r.droneWait && r.battery >= d.droneCost) {
    r.droneWait = 0.25;
    const needed = medic
      ? r.hp < r.maxhp || r.core < 100
      : harvest
        ? r.cells.some((c) => dist(r, c) < radius * d.search * power)
        : scout || r.enemies.some((e) => dist(r, e) < radius);
    if (needed) {
      r.battery -= d.droneCost;
      r.droneTime = (3 * d.autonomy * d.energy * d.classEffect) / 10000;
      r.droneWait = 80000 / (d.speed * d.maneuver);
    }
  }
  if (r.droneTime > 0) {
    if (type === 'bastion') r.damageScale *= 1 - Math.min(0.6, (d.defense * power) / 450);
    if (medic) {
      const amount = dt * 4 * d.repair * power;
      r.hp = Math.min(r.maxhp, r.hp + amount);
      if (r.core < 100) r.repaired = true;
      r.core = Math.min(100, r.core + amount);
    }
    if (d.shield > 1) r.damageScale /= d.shield;
    if (d.slow > 1) for (const e of r.enemies) if (dist(r, e) < radius) e.slow = Math.max(e.slow, d.slow - 1);
  }
  r.link = sync;
  r.scan = Math.max(scan, (scout || harvest) && r.droneTime > 0 ? radius * d.search * power : 0);
  r.searchRadius = radius * d.search;
}

// A scan attracts cells in range. The existing pickup/repair logic still handles delivery.
export function attract(r, cell, dt) {
  const range = dist(r, cell);
  if (range < 1.6 || range > r.scan || travelFraction(cell, r, 0.12) < 1) return;
  const d = r.droneStats;
  const f = Math.min(
    1,
    (dt * (r.link ?? 1) * 0.022 * d.speed * d.support * (d.defense / 90) * (d.cargo / 75)) / range,
  );
  cell.x += (r.x - cell.x) * f;
  cell.z += (r.z - cell.z) * f;
}
