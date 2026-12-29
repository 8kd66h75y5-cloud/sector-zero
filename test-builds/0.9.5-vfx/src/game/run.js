import { expeditionSector } from './expedition.js';
import { finishChallenge } from '../progression/challenges.js';
import { selectMap } from './physics.js';

import { finishStory, mission, freeSector } from './campaign.js';
import { completeProgress } from './support.js';
import { operators, modules, perks } from './data.js';
export function makeRun(mode = 'mission', oi = 0, mi = 0) {
  const free = freeSector(mode);
  const expedition = expeditionSector(mode);
  const sector = expedition ?? free ?? mission(mode)?.sector ?? '07';
  selectMap(sector);
  let op = operators[oi] || operators[0];
  return {
    sector,
    free: !!free,
    stage: 0,
    fields: [],
    nextId: 0,
    mode: expedition ? 'expedition' : mode,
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
    maxenergy: op.energy ?? 100,
    wave: 1,
    quota: 0,
    spawned: 0,
    cleared: 0,
    kills: 0,
    credits: 0,
    time: 0,
    phase: 'combat',
    delay: 0.4,
    incoming: null,
    surveyed: 0,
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
  if (r.mode === 'expedition') return;
  r.quota = 5 + Math.min(17, r.wave * 2);
  r.spawned = 0;
  r.cleared = 0;
  r.delay = 0.35;
  r.incoming = null;
  r.notice = 'ВОЛНА ' + r.wave;
}
export function applyPerk(r, id) {
  if (r.phase !== 'upgrade' || !perks.some((p) => p.id === id)) return false;
  if (id === 'power') r.power++;
  if (id === 'repair') {
    r.hp = Math.min(r.maxhp, r.hp + 30);
    if (r.core < 100) r.repaired = true;
    r.core = Math.min(100, r.core + 30 * (r.droneStats?.repair ?? 1));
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
  if (run.recorded) return run.recorded;
  const expedition = run.mode === 'expedition';
  if (expedition) win = !!(win && run.phase === 'done' && run.result && run.stage && run.surveyed);
  let reward = run.credits + (win ? 60 : 0),
    xp = run.kills * 5 + (expedition ? 0 : Math.floor(run.time / 8)) + (win ? 100 : 0);
  const bonus = run.stats ? completeProgress(profile, run, xp) : null;
  if (bonus) reward += bonus.credits;
  if (win && bonus && !expedition) {
    const chapterReward = finishStory(profile, run);
    if (chapterReward) {
      bonus.chapterReward = chapterReward;
      reward += chapterReward;
    }
  }
  if (bonus) finishChallenge(profile, run, win, bonus);
  profile.xp += xp;
  profile.credits += reward;
  profile.games++;
  if (!expedition) profile.best = Math.max(profile.best, run.wave);
  profile.history.unshift({ win, wave: run.wave, kills: run.kills, time: Math.floor(run.time) });
  if (bonus)
    Object.assign(profile.history[0], {
      mode: run.mode,
      ...(expedition ? { surveyed: run.surveyed, landmark: !!run.stage } : {}),
      sector: run.sector,
      ending: run.ending ?? null,
      recordedAt: Date.now(),
      operator: run.operatorLook,
      drone: run.droneLook,
      moduleId: run.mod.id,
      clearedWave: run.clearedWave,
      xp,
      reward,
      bonus,
    });
  profile.history = profile.history.slice(0, 40);
  run.recorded = bonus ? { xp, reward, bonus } : { xp, reward };
  return run.recorded;
}
