import { operators, modules, perks } from './data.js';
export function makeRun(mode = 'mission', oi = 0, mi = 0) {
  let op = operators[oi] || operators[0];
  return {
    nextId: 0,
    mode,
    op,
    mod: modules[mi] || modules[0],
    x: 0,
    z: 5,
    y: 0,
    vy: 0,
    vx: 0,
    vz: 0,
    face: Math.PI,
    yaw: 0,
    pitch: 0,
    hp: op.hp,
    maxhp: op.hp,
    core: 100,
    energy: 100,
    maxenergy: op.id === 'nomad' ? 125 : 100,
    wave: 1,
    quota: 0,
    spawned: 0,
    cleared: 0,
    kills: 0,
    credits: 0,
    time: 0,
    phase: 'combat',
    delay: 0.4,
    fire: 0,
    boost: 0,
    boostWait: 0,
    power: 0,
    speed: 1,
    regen: 1,
    enemies: [],
    bolts: [],
    cells: [],
    fx: [],
    hurt: 0,
    notice: '',
    result: null,
  };
}
export function beginWave(r) {
  r.phase = 'combat';
  r.quota = 5 + Math.min(17, r.wave * 2);
  r.spawned = 0;
  r.cleared = 0;
  r.delay = 0.35;
  r.notice = 'ВОЛНА ' + r.wave;
}
export function applyPerk(r, id) {
  if (r.phase !== 'upgrade' || !perks.some((p) => p.id === id)) return false;
  if (id === 'power') r.power++;
  if (id === 'repair') {
    r.hp = Math.min(r.maxhp, r.hp + 30);
    r.core = Math.min(100, r.core + 30);
  }
  if (id === 'speed') r.speed *= 1.12;
  if (id === 'regen') r.regen *= 1.3;
  if (id === 'shield') {
    r.maxhp += 20;
    r.hp += 20;
  }
  r.wave++;
  beginWave(r);
  return true;
}
export function recordResult(profile, run, win) {
  let reward = run.credits + (win ? 60 : 0),
    xp = run.kills * 5 + Math.floor(run.time / 8) + (win ? 100 : 0);
  profile.xp += xp;
  profile.credits += reward;
  profile.games++;
  profile.best = Math.max(profile.best, run.wave);
  profile.history.unshift({ win, wave: run.wave, kills: run.kills, time: Math.floor(run.time) });
  profile.history = profile.history.slice(0, 40);
  return { xp, reward };
}
