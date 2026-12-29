import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRun, beginWave, recordResult } from '../src/game/run.js';
import { available } from '../src/game/campaign.js';
import { prepareRun } from '../src/game/support.js';
import { step } from '../src/game/simulation.js';
import { blocked } from '../src/game/physics.js';
import { entries } from '../src/game/sector.js';
import { routes, chooseEnding, updateNexus } from '../src/game/nexus.js';
import { readProfile, saveProfile } from '../src/profile.js';

test('Sector 00 routes and switching back to the surface', () => {
  makeRun('return');
  assert.ok(blocked(15.45, 4.14));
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
test('Final chapter order, archive, actual ZERO fight and single reward', () => {
  const data = new Map(),
    storage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) };
  let p = readProfile(storage),
    seed = 43;
  assert.ok(!available(p, 'return'));
  p.progress.chapter07 = p.progress.chapter12 = p.progress.chapter19 = p.progress.chapter03 = 3;
  assert.ok(!available(p, 'symbiosis'));
  for (const [mode, reward] of [
    ['return', 0],
    ['symbiosis', 0],
    ['dawn', 500],
    ['dawn', 0],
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
    if (mode === 'dawn') {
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
      assert.equal(r.encounters.zero_core, 1);
      assert.equal(r.phase, 'choice');
      assert.ok(!chooseEnding(r, 'invalid'));
      assert.ok(chooseEnding(r, reward ? 'isolate' : 'restore'));
      assert.ok(!chooseEnding(r, 'restore'));
    }
    assert.equal(r.result, true);
    assert.equal(recordResult(p, r, true).bonus.chapterReward ?? 0, reward);
    assert.ok(saveProfile(p, storage));
    p = readProfile(storage);
    assert.equal(p.history[0].sector, '00');
  }
  assert.equal(p.progress.chapter00, 3);
  assert.equal(p.progress.archive.zero_core, 2);
  assert.ok(p.unlocked.includes('chimera'));
  assert.equal(p.campaign.completedMissionIds.length, 15);
  assert.equal(p.campaign.ending, 'restore');
  assert.deepEqual(
    p.history.slice(0, 2).map((h) => h.ending),
    ['restore', 'isolate'],
  );
  for (const sector of ['07', '12', '19', '03', '00']) {
    const mode = 'free-' + sector;
    assert.ok(available(p, mode));
    const r = makeRun(mode);
    assert.equal(r.sector, sector);
    beginWave(r);
    for (let i = 0; i < 600; i++) step(r, 1 / 60, {});
    assert.equal(r.enemies.length, 0);
    assert.equal(r.result, null);
  }
  makeRun();
});
test('Nexus echoes and shield expire', () => {
  const enemies = [
    { kind: 'mirage', offset: 0 },
    { kind: 'zero', offset: 0 },
  ];
  for (const time of [0, 3, 4, 8]) {
    updateNexus({ time, enemies });
    assert.equal(enemies[0].echoes, time % 8 < 3);
    assert.equal(enemies[1].barrier, time % 8 < 4);
  }
});
