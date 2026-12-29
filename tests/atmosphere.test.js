import test from 'node:test';
import assert from 'node:assert/strict';
import { localLight, lightPhase, weatherBudget } from '../src/graphics/atmosphere.js';
test('four continuous phases use active seconds and wrap every twenty minutes', () => {
  const r = { mode: 'endless', sector: '07' };
  for (const t of [0, 300, 600, 900, 1200]) {
    r.time = t;
    const phase = lightPhase(r);
    assert.equal(phase, (t / 300) % 4);
    assert.equal(lightPhase({ ...r, time: t + 1200 }), phase);
  }
  assert.ok(lightPhase({ ...r, time: 1199.9 }) > 3.99);
  for (const mode of ['signal', 'power', 'frontier']) {
    assert.equal(lightPhase({ ...r, mode, time: 0 }), lightPhase({ ...r, mode, time: 760 }));
  }
});
test('ambient weather respects adaptive tiers and accessibility settings', () => {
  assert.equal(weatherBudget('low', 2, true, false), 0);
  assert.equal(weatherBudget('auto', 0, true, false), 0);
  assert.equal(weatherBudget('ultra', 2, true, true), 0);
  assert.equal(weatherBudget('auto', 2, false, false), 0);
  assert.ok(weatherBudget('auto', 2, true, false) > weatherBudget('auto', 1, true, false));
  assert.ok(weatherBudget('auto', 2, true, false) <= 180);
  assert.ok(weatherBudget('ultra', 2, true, false) <= 350);
});
import { readProfile, saveProfile } from '../src/profile.js';
test('sky preview inherits audio preferences and stores weather separately', () => {
  const data = new Map(),
    storage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) };
  const p = readProfile(storage, '095audio');
  p.volume.music = 17;
  p.sound = false;
  saveProfile(p, storage);
  const sky = readProfile(storage, '095sky');
  assert.equal(sky.volume.music, 17);
  assert.equal(sky.sound, false);
  sky.weather = false;
  sky.reducedEffects = true;
  assert.ok(saveProfile(sky, storage));
  assert.equal(readProfile(storage, '095sky').weather, false);
  assert.equal(readProfile(storage, '095audio').weather, true);
  assert.equal(readProfile(storage).reducedEffects, false);
});
test('outdoor campaign lighting is mission-specific while indoor light tracks terminals', () => {
  for (const mode of ['horizon', 'memory', 'circuit', 'above', 'chart', 'zero']) {
    assert.equal(lightPhase({ mode, time: 0 }), lightPhase({ mode, time: 517 }));
  }
  assert.equal(localLight({ sector: '12', mode: 'tunnels', stage: 0 }), 0);
  assert.equal(localLight({ sector: '12', mode: 'tunnels', stage: 1 }), 1);
  assert.equal(localLight({ sector: '12', mode: 'expedition', stage: 0 }), 1);
  assert.equal(localLight({ sector: '00', mode: 'dawn', stage: 3 }), 1);
  assert.equal(localLight({ sector: '00', mode: 'dawn', stage: 0 }), 0);
});

test('weather shares the cosmetic budget with up to 32 simultaneous impacts', () => {
  for (let hits = 0; hits <= 32; hits++) {
    for (const [mode, cap] of [
      ['auto', 180],
      ['ultra', 350],
    ]) {
      const drops = weatherBudget(mode, 2, true, false, hits);
      assert.ok(drops >= 0 && drops + hits * 5 <= cap);
    }
  }
  assert.equal(weatherBudget('auto', 2, true, false, 8), 136);
});
