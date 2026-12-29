import test from 'node:test';
import assert from 'node:assert/strict';
import { readProfile, saveProfile } from '../src/profile.js';
import { available, objective } from '../src/game/campaign.js';
import { makeRun, beginWave, recordResult } from '../src/game/run.js';
import { prepareRun } from '../src/game/support.js';
import { step } from '../src/game/simulation.js';
import { blocked } from '../src/game/physics.js';
import { selectChallenge } from '../src/progression/challenges.js';
import { routes } from '../src/game/expedition.js';

// Route on a one-metre grid, then use movement input and the actual collision solver.
function walkTo(r, goal, home) {
  const q = [{ x: Math.round(r.x), z: Math.round(r.z) }];
  const seen = new Set();
  for (const node of q) {
    const { x, z } = node;
    if (x === goal.x && z === goal.z) {
      const path = [];
      for (let n = node; n.parent; n = n.parent) path.push(n);
      for (const p of path.reverse()) {
        let frames = 0;
        while (!r.result && Math.hypot(p.x - r.x, p.z - r.z) > 0.12) {
          assert.ok(frames++ < 120, `blocked at ${r.x},${r.z}`);
          step(r, 1 / 60, { x: p.x - r.x, z: p.z - r.z });
        }
      }
      return;
    }
    for (const [a, b] of [
      [x + 1, z],
      [x - 1, z],
      [x, z + 1],
      [x, z - 1],
    ]) {
      const key = a + ',' + b;
      if (seen.has(key) || blocked(a, b, 0.6) || Math.hypot(a, b) < 2.3) continue;
      if (goal !== home && r.stage && Math.hypot(a - home.x, b - home.z) < 2) continue;
      seen.add(key);
      q.push({ x: a, z: b, parent: node });
    }
  }
  assert.fail('unreachable ' + goal.name);
}
const sectors = ['07', '12', '19', '03', '00'];
for (const [i, sector] of sectors.entries()) {
  if (!i) continue;
  test('expedition ' + sector + ' uses campaign access, reachable caches and independent delivery', () => {
    const data = new Map(),
      storage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) };
    const p = readProfile(storage),
      id = 'expedition-' + sector;
    for (const previous of sectors.slice(0, i)) {
      assert.equal(available(p, id), false);
      p.progress['chapter' + previous] = 3;
    }
    assert.equal(available(p, id), true);
    assert.equal(available(p, 'expedition-99'), false);
    assert.ok(selectChallenge(p, 'explorer'));
    const r = makeRun(id);
    prepareRun(r, p);
    beginWave(r);
    assert.equal(r.sector, sector);
    const { terminal, sites } = routes[sector];
    assert.equal(objective(r), terminal);
    const home = { x: r.x, z: r.z };
    const trip = [terminal, ...sites, home];
    assert.equal(new Set(trip.map((p) => [p.x, p.z].join())).size, 6);
    for (const point of trip) walkTo(r, point, home);
    assert.equal(r.surveyed, 15);
    assert.equal(r.result, true);
    assert.equal(r.enemies.length, 0);
    const result = recordResult(p, r, true);
    assert.deepEqual(result.bonus.collected, { scrap: 10, circuits: 6, polymer: 3, crystal: 1 });
    assert.equal(p.progress['chapter' + sector] ?? 0, 0);
    assert.equal(p.history[0].sector, sector);
    assert.equal(p.history[0].mode, 'expedition');
    assert.ok(saveProfile(p, storage));
    assert.equal(readProfile(storage).history[0].sector, sector);
  });
}
test('map preview inherits trial choice once and keeps source data isolated', () => {
  const data = new Map(),
    storage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) };
  const p = readProfile(storage, '09trial');
  p.progress.chapter07 = 3;
  assert.ok(selectChallenge(p, 'explorer'));
  assert.ok(saveProfile(p, storage));
  const copy = readProfile(storage, '09maps');
  assert.equal(copy.progress.challenges.active, 'explorer');
  assert.ok(available(copy, 'expedition-12'));
  assert.ok(selectChallenge(copy, null));
  assert.ok(saveProfile(copy, storage));
  assert.equal(readProfile(storage, '09trial').progress.challenges.active, 'explorer');
  assert.equal(readProfile(storage, '09maps').progress.challenges.active, null);
  assert.equal(readProfile(storage).progress.chapter07 ?? 0, 0);
});
