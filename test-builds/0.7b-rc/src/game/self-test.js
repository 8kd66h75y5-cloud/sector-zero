import { makeRun, beginWave, applyPerk } from './run.js';
import { step } from './simulation.js';
import { usePulse, stepBolts } from './combat.js';
export function selfTest() {
  let r = makeRun();
  beginWave(r);
  if (r.quota !== 7) throw Error('quota');
  let before = r.z;
  for (let i = 0; i < 20; i++) step(r, 0.03, { z: 1 }, () => 0.5);
  if (r.z <= before) throw Error('movement');
  r.enemies = [{ id: ++r.nextId, x: r.x, z: r.z + 3, kind: 'walker', hp: 2, maxhp: 2, slow: 0, hit: 0 }];
  r.fire = 0;
  if (!usePulse(r)) throw Error('pulse');
  for (let i = 0; i < 12; i++) stepBolts(r, 0.025);
  if (r.enemies.length || r.kills !== 1) throw Error('projectile');
  r.phase = 'upgrade';
  if (!applyPerk(r, 'power') || r.wave !== 2 || r.power !== 1) throw Error('upgrade');
  r.core = 0;
  step(r, 0.01, {}, () => 0.5);
  if (r.phase !== 'done') throw Error('result');
  return true;
}
