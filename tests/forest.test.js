import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRun, beginWave, recordResult } from '../src/game/run.js';
import { available } from '../src/game/campaign.js';
import { prepareRun } from '../src/game/support.js';
import { step } from '../src/game/simulation.js';
import { blocked } from '../src/game/physics.js';
import { entries } from '../src/game/sector.js';
import { routes, shields } from '../src/game/forest.js';
import { readProfile, saveProfile } from '../src/profile.js';
import { usePulse } from '../src/game/combat.js';

test('Sector 19 routes and switching back to the surface', () => {
  makeRun('horizon');
  assert.ok(blocked(29, 30));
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
test('Forest chapter order, archive, actual Keeper fight and single reward', () => {
  const data = new Map(),
    storage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) };
  let p = readProfile(storage),
    seed = 43;
  assert.ok(!available(p, 'horizon'));
  p.progress.chapter07 = p.progress.chapter12 = 3;
  assert.ok(!available(p, 'memory'));
  for (const [mode, reward] of [
    ['horizon', 0],
    ['memory', 0],
    ['circuit', 240],
    ['circuit', 0],
  ]) {
    assert.ok(available(p, mode));
    const r = makeRun(mode);
    prepareRun(r, p);
    beginWave(r);
    for (const { x, z } of routes[mode]) {
      r.x = x;
      r.z = z;
      step(r, 1 / 60, {});
    }
    if (mode === 'circuit') {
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
      assert.equal(r.encounters.crystal_keeper, 1);
    }
    assert.equal(r.result, true);
    assert.equal(recordResult(p, r, true).bonus.chapterReward ?? 0, reward);
    assert.ok(saveProfile(p, storage));
    p = readProfile(storage);
    assert.equal(p.history[0].sector, '19');
  }
  assert.equal(p.progress.chapter19, 3);
  assert.equal(p.progress.archive.crystal_keeper, 2);
  makeRun();
});
test('Conductor auras do not stack and expire', () => {
  const r = makeRun('circuit');
  const e = { x: 0, z: 7, kind: 'crystal_keeper', hp: 30 };
  r.enemies = [e, ...[2, 3].map((x) => ({ x, z: 7, kind: 'conductor', hp: 10 }))];
  shields(r, 0.1);
  assert.ok(e.guarded);
  usePulse(r);
  for (let i = 0; i < 15; i++) step(r, 1 / 60, {});
  assert.equal(e.hp, 28.5);
  shields(r, 4);
  assert.ok(!e.guarded);
  makeRun();
});
