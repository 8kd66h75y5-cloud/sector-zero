import test from 'node:test';
import assert from 'node:assert/strict';
import { available } from '../src/game/campaign.js';
import { sites } from '../src/game/sector.js';
import { makeRun, beginWave, recordResult, applyPerk } from '../src/game/run.js';
import { prepareRun } from '../src/game/support.js';
import { spawnEnemy } from '../src/game/arrivals.js';
import { step } from '../src/game/simulation.js';
import { readProfile, saveProfile } from '../src/profile.js';

test('Sector 07 objectives, sequential unlocks and one chapter payment across reloads', () => {
  const data = new Map(),
    storage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) };
  let p = readProfile(storage);
  function launch(mode) {
    assert.ok(available(p, mode));
    const r = makeRun(mode);
    prepareRun(r, p);
    beginWave(r);
    return r;
  }
  function settle(r) {
    assert.equal(r.result, true);
    const result = recordResult(p, r, true);
    assert.equal(recordResult(p, r, true), result);
    assert.ok(saveProfile(p, storage));
    p = readProfile(storage);
    return result.bonus.chapterReward;
  }
  function visit(r, point) {
    r.x = point.x;
    r.z = point.z;
    step(r, 1 / 60, {});
  }
  assert.ok(!available(p, 'power'));
  const first = launch('signal');
  visit(first, sites[1]);
  assert.equal(first.result, null);
  visit(first, sites[0]);
  settle(first);
  assert.ok(!available(p, 'frontier'));
  const second = launch('power');
  visit(second, { x: 0, z: 2.5 });
  assert.equal(second.result, null);
  visit(second, sites[1]);
  assert.equal(second.reserve, true);
  visit(second, { x: 0, z: 2.5 });
  settle(second);
  for (const expected of [120, undefined]) {
    const r = launch('frontier');
    for (let wave = 1; wave <= 5; wave++) {
      r.spawned = wave === 5 ? r.quota - 1 : 1;
      assert.ok(spawnEnemy(r, () => 0.5));
      assert.equal(r.enemies[0].kind, wave === 5 ? 'station_guardian' : 'crawler');
      r.spawned = r.quota;
      r.enemies = [];
      step(r, 1 / 60, {});
      if (wave < 5) assert.ok(applyPerk(r, 'power'));
    }
    assert.equal(settle(r), expected);
    assert.equal(p.progress.chapter07, 3);
  }
});
test('A complete fixed-step frontier run clears the guardian and five crawlers', () => {
  const p = readProfile({ getItem: () => null });
  let seed = 7;
  const r = makeRun('frontier');
  prepareRun(r, p);
  beginWave(r);
  for (let i = 0; i < 60 * 600 && r.phase !== 'done'; i++) {
    step(
      r,
      1 / 60,
      { fire: true, ability: true },
      () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
    );
    if (r.phase === 'upgrade') applyPerk(r, 'power');
  }
  assert.equal(r.result, true);
  assert.equal(r.clearedWave, 5);
  assert.equal(r.encounters.crawler, 5);
  assert.equal(r.encounters.station_guardian, 1);
});
