import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRun, beginWave, recordResult } from '../src/game/run.js';
import { available } from '../src/game/campaign.js';
import { prepareRun } from '../src/game/support.js';
import { step } from '../src/game/simulation.js';
import { blocked } from '../src/game/physics.js';
import { entries } from '../src/game/sector.js';
import { panel, logs, lab, radio, node, terminals, fields } from '../src/game/underground.js';
import { readProfile, saveProfile } from '../src/profile.js';
import { usePulse } from '../src/game/combat.js';

test('Sector 12 routes and switching back to the surface', () => {
  makeRun('tunnels');
  assert.ok(blocked(11, 6));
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
  for (const { x, z } of [panel, ...logs, lab, radio, node, ...terminals, ...entries])
    assert.ok(seen.has([x, z].join()));
  makeRun();
  assert.ok(!blocked(11, 6));
});
test('Sector 12 unlocks, scanner, mismatched terminal and actual Resonator combat', () => {
  const data = new Map(),
    storage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) };
  let p = readProfile(storage),
    seed = 43;
  assert.ok(!available(p, 'tunnels'));
  p.progress.chapter07 = 3;
  function start(mode) {
    assert.ok(available(p, mode));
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
  function finish(r) {
    assert.equal(r.result, true);
    const result = recordResult(p, r, true);
    assert.equal(p.history[0].sector, '12');
    assert.ok(saveProfile(p, storage));
    p = readProfile(storage);
    return result.bonus.chapterReward;
  }
  let r = start('tunnels');
  visit(r, logs[0]);
  assert.equal(r.stage, 0);
  for (const point of [panel, ...logs]) visit(r, point);
  finish(r);
  r = start('transmitter');
  visit(r, radio);
  assert.equal(r.stage, 0);
  visit(r, lab);
  assert.equal(r.labRange, 0);
  visit(r, radio);
  assert.equal(r.stage, 1);
  for (let t = 0; t < 120; t++) step(r, 1 / 60, {});
  visit(r, radio);
  finish(r);
  for (const expected of [180, undefined]) {
    r = start('depth');
    visit(r, node);
    visit(r, terminals[0]);
    assert.equal(r.stage, 1);
    for (const i of [1, 0, 2]) visit(r, terminals[i]);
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
    assert.equal(r.encounters.resonator, 1);
    assert.equal(finish(r), expected);
  }
  assert.equal(p.progress.chapter12, 3);
  makeRun();
});
test('overlapping rifts affect pulse once and expire', () => {
  const r = makeRun('depth');
  r.enemies = [1, 2].map((x) => ({ x, z: 5, kind: 'rift' }));
  fields(r, 0.1);
  assert.ok(r.inField);
  usePulse(r);
  assert.equal(r.energy, 90);
  fields(r, 3.1);
  assert.ok(!r.inField);
  makeRun();
});
