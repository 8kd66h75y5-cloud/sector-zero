export const soundscape = { '07': 'yard', 12: 'tunnel', 19: 'woods', '03': 'summit', '00': 'core' };
// Rotor speed and support cue for each drone class.
export const drone = {
  scout: [1.1, 'twoTone1'],
  bastion: [0.72, 'lowThreeTone'],
  medic: [0.93, 'highUp'],
  harvester: [0.81, 'metalLatch'],
};
// Shared recordings, distinct combinations of timbre and transposition.
export const signature = {
  walker: ['echo', 0.75],
  runner: ['phaseJump1', 1.25],
  heavy: ['lowDown', 0.65],
  crawler: ['metalClick', 0.6],
  station_guardian: ['lowThreeTone', 0.68],
  boss: ['echo', 0.48],
  phantom: ['echo', 1.31],
  rift: ['phaserUp2', 0.66],
  resonator: ['echo', 0.63],
  crystal: ['tone1', 1.16],
  conductor: ['twoTone1', 0.84],
  crystal_keeper: ['zap1', 0.58],
  pulsar: ['twoTone1', 1.33],
  frost: ['tone1', 0.68],
  orbital_resonance: ['echo', 0.9],
  mirage: ['echo', 1.55],
  zero: ['lowDown', 0.88],
  zero_core: ['lowThreeTone', 0.5],
};
export function surface(r) {
  if (r.sector === '19') return 2; // foliage
  if (r.sector === '03') return 4; // snow
  if (r.sector === '12') return 6; // tunnel
  if (r.sector === '00' || Math.hypot(r.x, r.z) < 3) return 8; // steel
  return 0;
}
export function eventTracker(r, play) {
  let x = r.x,
    z = r.z,
    walk = 0,
    foot = 0,
    nextCall = 0,
    fire = r.fire,
    stage = r.stage,
    cells = r.cellsCollected,
    mask = r.surveyed,
    kills = r.kills,
    hp = r.hp,
    core = r.core,
    ability = r.abilityWait,
    support = r.droneTime;
  return () => {
    const distance = Math.hypot(r.x - x, r.z - z);
    x = r.x;
    z = r.z;
    if (r.y <= 0.01 && distance < 1) walk += distance;
    if (walk >= 1.8) {
      walk = 0;
      foot ^= 1;
      const floor = surface(r);
      play('footstep0' + (floor + foot), 0.32, foot ? 1 : 0.95, foot ? 0.1 : -0.1);
      if (floor === 8) play('metalClick', 0.09, 0.86);
      if (floor === 6) play('footstep0' + (floor + foot), 0.075, 0.92, foot ? -0.22 : 0.22, false, 0.112);
    }
    if (r.fire > fire) play('pulse', 0.47, r.mod.id === 'nova' ? 0.71 : 1);
    if (r.stage > stage) play('twoTone1', 0.46, 0.8 + (r.stage % 4) * 0.13, 0, true);
    else if (r.cellsCollected > cells || r.surveyed !== mask) play('powerUp2', 0.32, 0.93);
    if (r.kills > kills) play('phaserUp2', 0.24, 0.74);
    else if (r.enemies.some((e) => e.hit > 0.13)) play('switch5', 0.2, 0.89);
    if (r.hp < hp) play('metalLatch', 0.33, 0.68);
    if (core > 30 && r.core <= 30) play('lowThreeTone', 0.44, 0.93, 0, true);
    if (ability > 0 && !r.abilityWait) play('tone1', 0.24, 1.08);
    if (r.abilityWait > ability) play('zap1', 0.25, 0.84);
    if (r.droneTime > support) play(drone[r.droneLook.id][1], 0.21, 1, 0.25);
    if (r.time >= nextCall) {
      nextCall = r.time + 1;
      let closest = 14,
        near;
      for (const e of r.enemies) {
        const d = Math.hypot(e.x - r.x, e.z - r.z);
        if (d < closest && signature[e.kind]) {
          closest = d;
          near = e;
        }
      }
      if (near) {
        const [name, rate] = signature[near.kind];
        const side = (near.x - r.x) * Math.cos(r.yaw) - (near.z - r.z) * Math.sin(r.yaw);
        play(name, 0.36 * (1 - closest / 15), rate, (0.56 * side) / Math.max(1, closest));
        nextCall = r.time + 3 + closest * 0.15;
      }
    }
    fire = r.fire;
    stage = r.stage;
    cells = r.cellsCollected;
    mask = r.surveyed;
    kills = r.kills;
    hp = r.hp;
    core = r.core;
    ability = r.abilityWait;
    support = r.droneTime;
  };
}
