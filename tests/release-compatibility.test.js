import test from 'node:test';
import assert from 'node:assert/strict';
import * as previous from '../test-builds/0.7a/src/profile.js';
import * as current from '../test-builds/0.7b/src/profile.js';
import { quote, execute } from '../test-builds/0.7a/src/progression/workshop.js';
import { equipPart } from '../test-builds/0.7a/src/progression/catalog.js';
import { makeRun, recordResult } from '../test-builds/0.7b/src/game/run.js';
import { prepareRun } from '../test-builds/0.7b/src/game/support.js';

const key = 'sector-zero-reborn';
function memory() {
  const values = new Map();
  return { getItem: (k) => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) };
}

test('0.7A research, ranked gear and wallet deploy intact in 0.7B and survive a stale 0.7A writer', () => {
  const storage = memory();
  const a = previous.readProfile(storage);
  a.credits = 500;
  Object.assign(a.materials, { scrap: 80, circuits: 80 });
  for (const [action, id] of [
    ['research', 'battery'],
    ['craft', 'cell-a2'],
    ['upgrade', 'cell-a2'],
    ['lock', 'cell-a2'],
  ]) assert.ok(execute(a, quote(a, action, id)));
  assert.ok(equipPart(a, 'drone', 'scout', 'battery', 'cell-a2'));
  assert.ok(previous.saveProfile(a, storage));

  const b = current.readProfile(storage);
  assert.equal(current.readOnly(b), false);
  assert.deepEqual(b, a);
  const run = makeRun();
  prepareRun(run, b);
  assert.equal(run.droneStats.autonomy, 114);
  assert.equal(run.droneLook.ranks.battery, 1);
  run.clearedWave = 5;
  run.wave = 5;
  recordResult(b, run, true);
  recordResult(b, run, true);
  assert.equal(b.progress.fieldRewards, 1);
  assert.ok(current.saveProfile(b, storage));
  const result = storage.getItem(key);
  assert.equal(previous.saveProfile(a, storage), false);
  assert.equal(storage.getItem(key), result);
  assert.deepEqual(current.readProfile(storage), b);
});
