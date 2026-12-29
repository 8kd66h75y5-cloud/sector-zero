import test from 'node:test';
import assert from 'node:assert/strict';
import { readProfile, saveProfile } from '../src/profile.js';
import { makeRun, beginWave, recordResult } from '../src/game/run.js';
import { step } from '../src/game/simulation.js';
import { sites } from '../src/game/sector.js';
import { prepareRun } from '../src/game/support.js';
import { available, objective } from '../src/game/campaign.js';
import { blocked } from '../src/game/physics.js';
function start(p, mode = 'expedition') {
  const r = makeRun(mode);
  prepareRun(r, p);
  beginWave(r);
  return r;
}
function visit(r, { x, z }) {
  r.x = x;
  r.z = z;
  step(r, 1 / 60, {});
}
test('07 expedition requires landmark, resources and return, credits four caches once', () => {
  const data = new Map(),
    storage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) };
  const p = readProfile(storage),
    r = start(p);
  assert.ok(available(p, r.mode));
  const old = { ...p.materials },
    best = p.best;
  const home = { x: r.x, z: r.z };
  const tower = objective(r);
  assert.ok(!blocked(tower.x, tower.z, 0.5));
  visit(r, tower);
  visit(r, home);
  assert.equal(r.result, null);
  for (const site of sites) {
    visit(r, site);
    visit(r, site);
  }
  assert.equal(r.surveyed, 15);
  assert.deepEqual(p.materials, old);
  assert.equal(r.cellsCollected, 0);
  visit(r, home);
  assert.equal(r.result, true);
  const result = recordResult(p, r, true);
  assert.equal(recordResult(p, r, true), result);
  assert.deepEqual(result.bonus.collected, { scrap: 10, circuits: 6, polymer: 3, crystal: 0 });
  assert.equal(p.best, best);
  assert.equal(p.history.length, 1);
  assert.equal(p.history[0].surveyed, 15);
  assert.ok(saveProfile(p, storage));
  const next = readProfile(storage);
  assert.deepEqual(next.materials, p.materials);
  assert.equal(start(next).surveyed, 0);
  assert.equal(next.progress.chapter07 ?? 0, 0);
});
test('no waves, premature rewards or idle XP, survival keeps its energy caches', () => {
  const p = readProfile({ getItem: () => null }),
    r = start(p);
  const old = { ...p.materials };
  visit(r, sites[1]);
  visit(r, { x: 0, z: 5 });
  r.time = 10000;
  for (let i = 0; i < 120; i++) step(r, 1 / 60, {});
  assert.equal(r.enemies.length, 0);
  assert.equal(r.result, null);
  const result = recordResult(p, r, true);
  assert.equal(result.xp, 0);
  assert.equal(result.reward, 0);
  assert.deepEqual(p.materials, old);
  assert.equal(p.history[0].win, false);
  const other = start(p, 'endless');
  visit(other, sites[1]);
  assert.equal(other.cellsCollected, 2);
});

test('07 round trip via pump station with movement input at 60 Hz', () => {
  const p = readProfile({ getItem: () => null }),
    r = start(p);
  const points = [
    [4, 5],
    [4, -16],
    [0, -16],
    [0, -18],
    [23, -18],
    [23, -17],
    [20, -17],
    [20, -3],
    [4, -3],
    [4, 5],
    [0, 5],
  ];
  for (const [x, z] of points) {
    for (let i = 0; i < 600 && Math.hypot(r.x - x, r.z - z) > 0.22 && r.phase === 'combat'; i++)
      step(r, 1 / 60, { x: x - r.x, z: z - r.z });
    assert.ok(r.result || Math.hypot(r.x - x, r.z - z) <= 0.22, `blocked at ${r.x},${r.z}`);
  }
  assert.equal(r.result, true);
  assert.equal(r.surveyed, 2);
  const result = recordResult(p, r, true);
  assert.deepEqual([result.xp, result.reward, result.bonus.collected.circuits], [100, 60, 4]);
});
test('expedition preview seeds once and keeps campaign and production profiles intact', () => {
  const data = new Map(),
    storage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) };
  const live = readProfile(storage);
  live.credits = 21;
  saveProfile(live, storage);
  const prev = readProfile(storage, '0900');
  prev.credits = 41;
  saveProfile(prev, storage);
  const next = readProfile(storage, '09exp');
  assert.equal(next.credits, 41);
  next.credits = 83;
  saveProfile(next, storage);
  assert.equal(readProfile(storage, '09exp').credits, 83);
  assert.equal(readProfile(storage, '0900').credits, 41);
  assert.equal(readProfile(storage).credits, 21);
});
