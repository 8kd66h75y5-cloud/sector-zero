import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRun, beginWave, recordResult } from '../src/game/run.js';
import { available } from '../src/game/campaign.js';
import { prepareRun } from '../src/game/support.js';
import { step } from '../src/game/simulation.js';
import { blocked } from '../src/game/physics.js';
import { entries } from '../src/game/sector.js';
import { routes } from '../src/game/observatory.js';
import { readProfile, saveProfile } from '../src/profile.js';

test('Sector 03 routes and switching back to the surface', () => {
  makeRun('above');
  assert.ok(blocked(18, 13));
  const q = [[0, 5]],
    seen = new Set();
  for (const [x, z] of q) {
    for (const [a, b] of [
      [x + 1, z],
      [x - 1, z],
      [x, z + 1],
      [x, z - 1],
    ]) {
      const k = [a, b].join();
      if (seen.has(k) || blocked(a, b, 0.42) || Math.hypot(a, b) < 2.07) continue;
      seen.add(k);
      q.push([a, b]);
    }
  }
  for (const { x, z } of [...Object.values(routes).flat(), ...entries]) assert.ok(seen.has([x, z].join()));
  makeRun();
  assert.equal(makeRun().sector, '07');
});
test('Observatory chapter order, archive, actual Orbital fight and single reward', () => {
  const data = new Map(),
    storage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) };
  let p = readProfile(storage),
    seed = 43;
  assert.ok(!available(p, 'above'));
  p.progress.chapter07 = p.progress.chapter12 = p.progress.chapter19 = 3;
  assert.ok(!available(p, 'chart'));
  for (const [mode, reward] of [
    ['above', 0],
    ['chart', 0],
    ['zero', 320],
    ['zero', 0],
  ]) {
    assert.ok(available(p, mode));
    const r = makeRun(mode);
    prepareRun(r, p);
    beginWave(r);
    if (mode === 'zero') {
      r.x = -8;
      r.z = 0;
      step(r, 1 / 60, {});
      assert.equal(r.stage, 0);
      assert.match(r.notice, /◆/);
    }
    for (const { x, z } of routes[mode]) {
      r.x = x;
      r.z = z;
      step(r, 1 / 60, {});
    }
    if (mode === 'zero') {
      assert.equal(r.result, null);
      r.x = 0;
      r.z = 4;
      for (let i = 0; i < 120 * 60 && r.phase === 'combat'; i++)
        step(
          r,
          1 / 60,
          { fire: true, ability: true },
          () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
        );
      assert.equal(r.encounters.orbital_resonance, 1);
    }
    assert.equal(r.result, true);
    assert.equal(recordResult(p, r, true).bonus.chapterReward ?? 0, reward);
    assert.ok(saveProfile(p, storage));
    p = readProfile(storage);
    assert.equal(p.history[0].sector, '03');
  }
  assert.equal(p.progress.chapter03, 3);
  assert.equal(p.progress.archive.orbital_resonance, 2);
  makeRun();
});
test('Pulsar and Frost effects are bounded and clear outside their circles', () => {
  const r = makeRun('above');
  beginWave(r);
  r.energy = 0;
  const enemies = ['pulsar', 'frost', 'frost'].map((kind, i) => ({
    kind,
    x: i - 1,
    z: 7,
    offset: 0,
    walk: 0,
    hit: 0,
    slow: 0,
    hp: 5,
    id: i + 1,
  }));
  r.enemies = enemies;
  step(r, 1 / 60, { x: 1 });
  assert.ok(r.chilled && r.pulsing);
  assert.ok(Math.abs(r.energy - 19 / 120) < 1e-8);
  assert.ok(Math.abs(r.vx - r.op.speed * 0.75 * (1 - Math.exp(-0.3))) < 1e-8);
  r.z = 17;
  step(r, 1 / 60, {});
  assert.ok(!r.chilled && !r.pulsing);
  assert.ok(Math.abs(r.energy - 19 / 40) < 1e-8);
  makeRun();
});
