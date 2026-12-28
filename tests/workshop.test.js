import test from 'node:test';
import assert from 'node:assert/strict';
import { readProfile, saveProfile, readOnly } from '../src/profile.js';
import { technologies, recipes } from '../src/progression/technology.js';
import { quote, execute, wallet } from '../src/progression/workshop.js';
import { build, equipPart, purchase, ownsPart } from '../src/progression/catalog.js';
import { makeRun, beginWave, recordResult } from '../src/game/run.js';
import { prepareRun } from '../src/game/support.js';
import { step } from '../src/game/simulation.js';
const key = 'sector-zero-reborn';
function memory(raw) {
  const data = new Map([[key, raw]]);
  return { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) };
}
function rich(s = memory()) {
  const p = readProfile(s);
  p.credits = 50000;
  for (const k in p.materials) p.materials[k] = 5000;
  return p;
}
function act(p, action, id, confirmed = false) {
  return execute(p, quote(p, action, id), confirmed);
}
function study(p) {
  for (const t of technologies) assert.ok(act(p, 'research', t.id), t.id);
}
test('three independent sequential paths, no skipped costs, no duplicate clicks', () => {
  const p = rich();
  assert.equal(technologies.length, 15);
  assert.equal(new Set(technologies.map((x) => x.id)).size, 15);
  for (const branch of ['engineering', 'energy', 'anomaly']) {
    const nodes = technologies.filter((t) => t.branch === branch);
    assert.equal(nodes.length, 5);
    for (const [i, t] of nodes.entries()) {
      if (i < 4) assert.equal(act(p, 'research', nodes[i + 1].id), false);
      const q = quote(p, 'research', t.id);
      assert.ok(execute(p, q));
      const after = JSON.stringify(p);
      assert.equal(execute(p, q), false);
      assert.equal(JSON.stringify(p), after);
    }
  }
  assert.equal(p.blueprints.length, 6);
  assert.equal(act(p, 'craft', 'aurora'), false);
});
test('recipe costs, upgrade ranks, stale confirmation and recycling protections', () => {
  const p = rich();
  assert.equal(act(p, 'craft', 'trio'), false);
  study(p);
  const before = p.credits;
  assert.ok(act(p, 'craft', 'trio'));
  assert.equal(p.credits, before - 110);
  assert.equal(act(p, 'craft', 'trio'), false);
  const old = quote(p, 'upgrade', 'trio');
  for (let rank = 1; rank <= 3; rank++) {
    const start = p.credits;
    assert.ok(act(p, 'upgrade', 'trio'));
    assert.equal(p.credits, start - 45 * rank);
    assert.equal(execute(p, old), false);
  }
  assert.equal(act(p, 'upgrade', 'trio'), false);
  assert.ok(equipPart(p, 'drone', 'scout', 'sensor', 'trio'));
  assert.equal(act(p, 'recycle', 'trio', true), false);
  assert.ok(equipPart(p, 'drone', 'scout', 'sensor', null));
  assert.ok(act(p, 'lock', 'trio'));
  assert.equal(act(p, 'recycle', 'trio', true), false);
  assert.ok(act(p, 'lock', 'trio'));
  assert.equal(act(p, 'recycle', 'trio'), false);
  const scrap = p.materials.scrap,
    cr = p.credits;
  assert.ok(act(p, 'recycle', 'trio', true));
  assert.equal(p.credits, cr);
  assert.equal(p.materials.scrap, scrap + 4);
  assert.equal(act(p, 'recycle', 'trio', true), false);
  assert.ok(act(p, 'craft', 'trio'));
  assert.equal(p.inventory.find((x) => x.itemId === 'trio').upgradeRank, 0);
});
test('insufficient funds do not partially debit, gear on any saved build is protected', () => {
  const p = rich();
  study(p);
  p.materials.polymer = 0;
  const before = JSON.stringify(p);
  assert.equal(act(p, 'craft', 'vanguard-mk3'), false);
  assert.equal(JSON.stringify(p), before);
  p.materials.polymer = 500;
  assert.ok(act(p, 'craft', 'vanguard-mk3'));
  assert.ok(equipPart(p, 'operator', 'nomad', 'suit', 'vanguard-mk3'));
  assert.equal(act(p, 'recycle', 'vanguard-mk3', true), false);
});
test('v1 saves preserve builds, balances, settings and history, with byte-exact backup', () => {
  const old = rich();
  old.schemaVersion = 1;
  for (const k of ['technologies', 'blueprints', 'workshop']) delete old[k];
  old.units.operator.nomad.loadout.helmet = 'field-mk2';
  old.units.operator.nomad.xp = 189;
  old.history = [{ wave: 2, kills: 5, time: 15 }];
  old.effects = false;
  const raw = JSON.stringify(old),
    s = memory(raw),
    p = readProfile(s);
  assert.equal(p.schemaVersion, 2);
  for (const key in old) if (key !== 'schemaVersion') assert.deepEqual(p[key], old[key]);
  for (const id of ['field-mk2', 'rotor-r2']) assert.equal(act(p, 'recycle', id, true), false);
  assert.ok(act(p, 'research', 'battery'));
  assert.ok(act(p, 'craft', 'cell-a2'));
  assert.ok(act(p, 'upgrade', 'cell-a2'));
  assert.ok(act(p, 'lock', 'cell-a2'));
  assert.ok(saveProfile(p, s));
  assert.deepEqual(readProfile(s), p);
  assert.equal(s.getItem(key + '.backup-v06a'), raw);
  for (const invalidate of [
    (x) => x.technologies.push('cruise'),
    (x) => x.blueprints.push('trio'),
    (x) => x.blueprints.pop(),
    (x) => (x.inventory[0].upgradeRank = 4),
    (x) => x.inventory.pop() && (x.units.drone.scout.loadout.battery = 'cell-a2'),
    (x) => (x.materials.scrap = -1),
    (x) => (x.workshop.craft = 1.5),
  ]) {
    const broken = JSON.parse(JSON.stringify(p));
    invalidate(broken);
    const bytes = JSON.stringify(broken),
      storage = memory(bytes),
      loaded = readProfile(storage);
    assert.ok(readOnly(loaded));
    assert.equal(saveProfile(loaded, storage), false);
    assert.equal(storage.getItem(key), bytes);
  }
});
test('all six craft cycles debit and refund exact materials, never CR or upgrades', () => {
  const p = rich();
  study(p);
  for (const [id, r] of Object.entries(recipes)) {
    if (!r.craft) continue;
    if (ownsPart(p, id)) assert.ok(act(p, 'recycle', id, true));
    assert.equal(purchase(p, id), false);
    const start = wallet(p);
    assert.ok(act(p, 'craft', id));
    assert.deepEqual(
      wallet(p),
      start.map((n, i) => n - r.craft[i]),
    );
    assert.equal(act(p, 'craft', id), false);
    for (let rank = 1; rank <= 3; rank++) {
      const before = wallet(p);
      assert.ok(act(p, 'upgrade', id));
      assert.deepEqual(
        wallet(p),
        before.map((n, i) => n - r.upgrade[i] * rank),
      );
    }
    const upgraded = wallet(p);
    assert.ok(act(p, 'recycle', id, true));
    assert.deepEqual(
      wallet(p),
      upgraded.map((n, i) => n + r.recycle[i]),
    );
    assert.ok(r.recycle.every((n, i) => n <= r.craft[i]));
    assert.ok(p.blueprints.includes(id));
  }
  assert.ok(saveProfile(p, memory()));
});
test('research and upgrades change deployed stats within limits and preserve tradeoffs', () => {
  const p = rich();
  study(p);
  for (let i = 0; i < 3; i++) assert.ok(act(p, 'upgrade', 'field-mk2'));
  assert.ok(equipPart(p, 'operator', 'vanguard', 'helmet', 'field-mk2'));
  for (const [slot, id] of [
    ['rotor', 'turbine'],
    ['frame', 'scout-frame'],
  ]) {
    assert.ok(purchase(p, id));
    assert.ok(equipPart(p, 'drone', 'scout', slot, id));
  }
  const run = makeRun();
  prepareRun(run, p);
  assert.equal(run.hp, 125);
  assert.equal(run.maxenergy, 108);
  assert.equal(run.stats.defense, 23);
  assert.ok(Math.abs(run.stats.speed - 5.1 * 0.97) < 1e-8);
  assert.equal(run.operatorLook.ranks.helmet, 3);
  assert.deepEqual(run.droneStats, build(p, 'drone', 'scout').stats);
  assert.equal(run.droneStats.speed, 182);
  assert.deepEqual(build(p, 'drone', 'scout').limited, ['speed']);
  assert.equal(run.droneStats.energy, 110);
});
test('cell deposits and clears fund research, wave 15 grants Aurora once, repeats are safe', () => {
  const p = readProfile(memory());
  function clear(wave, charge = 0) {
    const r = makeRun('endless');
    prepareRun(r, p);
    r.wave = wave;
    beginWave(r);
    r.spawned = r.quota;
    if (charge) r.cells.push({ x: r.x, z: r.z, value: charge, life: 5 });
    step(r, 1 / 60, {});
    const result = recordResult(p, r, false),
      after = JSON.stringify(p);
    assert.deepEqual(recordResult(p, r, false), result);
    assert.equal(JSON.stringify(p), after);
    return result.bonus;
  }
  assert.equal(act(p, 'research', 'battery'), false);
  clear(1, 5);
  assert.deepEqual(wallet(p), [10, 2, 5, 0, 10]);
  assert.ok(act(p, 'research', 'battery'));
  const failed = makeRun('endless');
  prepareRun(failed, p);
  failed.wave = 15;
  failed.clearedWave = 14;
  recordResult(p, failed, false);
  assert.equal(ownsPart(p, 'aurora'), false);
  assert.equal(clear(15).aurora, true);
  assert.equal(clear(15).collected.scrap, 40);
  assert.equal(act(p, 'recycle', 'aurora', true), false);
  assert.equal(act(p, 'recycle', 'scout-pack', true), false);
  assert.ok(saveProfile(p, memory()));
});
test('a crafted pack retains its rank on first clear and the reward core upgrades without a recipe', () => {
  const storage = memory(),
    p = rich(storage);
  study(p);
  assert.ok(act(p, 'craft', 'scout-pack'));
  assert.ok(act(p, 'upgrade', 'scout-pack'));
  const run = makeRun('endless');
  prepareRun(run, p);
  run.clearedWave = 15;
  const { bonus } = recordResult(p, run, false);
  assert.equal(bonus.credits, 400);
  assert.deepEqual(
    p.inventory.filter((x) => x.itemId === 'scout-pack'),
    [{ itemId: 'scout-pack', upgradeRank: 1, locked: false }],
  );
  assert.equal(act(p, 'recycle', 'scout-pack', true), false);
  const before = wallet(p);
  for (let rank = 1; rank <= 3; rank++) assert.ok(act(p, 'upgrade', 'aurora'));
  assert.deepEqual(
    wallet(p),
    before.map((n, i) => n - [120, 90, 0, 18, 900][i]),
  );
  assert.ok(equipPart(p, 'drone', 'scout', 'core', 'aurora'));
  assert.ok(saveProfile(p, storage));
  const restored = readProfile(storage);
  assert.equal(build(restored, 'drone', 'scout').stats.energy, 144);
  assert.equal(act(restored, 'recycle', 'aurora', true), false);
});
