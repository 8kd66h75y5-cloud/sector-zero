import test from 'node:test';
import assert from 'node:assert/strict';
import { readProfile, saveProfile } from '../src/profile.js';
import { makeRun, beginWave, recordResult } from '../src/game/run.js';
import { prepareRun } from '../src/game/support.js';
import { step } from '../src/game/simulation.js';
import { sites } from '../src/game/sector.js';
import { execute, quote } from '../src/progression/workshop.js';
import { technologies } from '../src/progression/technology.js';
import { selectChallenge, unlocked } from '../src/progression/challenges.js';
function setup() {
  const data = new Map(),
    storage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) };
  return { storage, p: readProfile(storage) };
}
function operation(p, mode, points) {
  const r = makeRun(mode);
  prepareRun(r, p);
  beginWave(r);
  for (const { x, z } of points) {
    r.x = x;
    r.z = z;
    step(r, 1 / 60, {});
  }
  return r;
}
function unlock(p) {
  recordResult(p, operation(p, 'signal', [sites[0]]), true);
}
test('challenge access, persisted selection, cancellation and repeated station reward', () => {
  const { p, storage } = setup();
  recordResult(p, operation(p, 'mission', []), false);
  assert.ok(!selectChallenge(p, 'signal'));
  unlock(p);
  assert.ok(unlocked(p));
  assert.ok(!selectChallenge(p, 'invalid'));
  assert.ok(selectChallenge(p, 'signal'));
  assert.ok(selectChallenge(p, null));
  assert.ok(selectChallenge(p, 'signal'));
  assert.ok(saveProfile(p, storage));
  const q = readProfile(storage);
  const r = operation(q, 'signal', [sites[0]]);
  const first = recordResult(q, r, true);
  assert.equal(first.bonus.challenge.id, 'signal');
  assert.equal(first.bonus.collected.crystal, 1);
  assert.ok(selectChallenge(q, 'signal'));
  assert.equal(recordResult(q, r, true), first);
  assert.equal(q.progress.challenges.active, 'signal');
  const repeat = recordResult(q, operation(q, 'signal', [sites[0]]), true);
  assert.equal(repeat.bonus.challenge.material, 'scrap');
  assert.equal(q.progress.challenges.signal, 2);
  assert.equal(q.materials.crystal, 1);
});
test('explorer needs three distinct sites and delivery in the same trip', () => {
  const { p } = setup();
  unlock(p);
  selectChallenge(p, 'explorer');
  const tower = { x: 0, z: -16 },
    home = { x: 0, z: 5 };
  for (const points of [
    [tower, sites[0], sites[0], sites[1], home],
    [tower, ...sites],
  ]) {
    const r = operation(p, 'expedition', points);
    recordResult(p, r, !!r.result);
    assert.equal(p.progress.challenges.active, 'explorer');
  }
  const r = operation(p, 'expedition', [tower, ...sites.slice(1), home]);
  recordResult(p, r, true);
  assert.equal(p.progress.challenges.explorer, 1);
  assert.equal(p.progress.challenges.active, null);
});
test('only an actual successful craft counts, stale quote cannot count twice', () => {
  const { p } = setup();
  unlock(p);
  selectChallenge(p, 'craft');
  assert.ok(!execute(p, quote(p, 'craft', 'trio')));
  p.credits = 50000;
  for (const k in p.materials) p.materials[k] = 5000;
  for (const t of technologies) assert.ok(execute(p, quote(p, 'research', t.id)));
  const q = quote(p, 'craft', 'trio'),
    before = p.materials.crystal;
  assert.ok(execute(p, q));
  assert.equal(p.materials.crystal, before - (q.cost[3] ?? 0) + 1);
  selectChallenge(p, 'craft');
  assert.ok(!execute(p, q));
  assert.equal(p.progress.challenges.craft, 1);
});
test('trial preview copies old expedition progress without changing either source profile', () => {
  const { p, storage } = setup();
  p.credits = 13;
  saveProfile(p, storage);
  const prev = readProfile(storage, '09exp');
  prev.credits = 79;
  prev.history = [{ win: true, wave: 1 }];
  assert.ok(saveProfile(prev, storage));
  const next = readProfile(storage, '09trial');
  assert.equal(next.credits, 79);
  assert.ok(selectChallenge(next, 'explorer'));
  assert.ok(saveProfile(next, storage));
  assert.equal(readProfile(storage, '09trial').progress.challenges.active, 'explorer');
  assert.equal(readProfile(storage, '09exp').progress.challenges, undefined);
  assert.equal(readProfile(storage).credits, 13);
});
