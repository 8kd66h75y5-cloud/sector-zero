import test from 'node:test';
import assert from 'node:assert/strict';
import { profileLevel, readProfile, saveProfile } from '../src/profile.js';
import {
  level,
  purchase,
  equipPart,
  selectUnit,
  build,
  parts,
  checkLoadout,
} from '../src/progression/catalog.js';
import { prepareRun } from '../src/game/support.js';
import { makeRun, beginWave, recordResult } from '../src/game/run.js';
import { step } from '../src/game/simulation.js';

const key = 'sector-zero-reborn';
function memory(raw) {
  const values = new Map([[key, raw]]);
  return { getItem: (k) => values.get(k), setItem: (k, v) => values.set(k, v) };
}
test('legacy backup is exact, migration idempotent and stale writers cannot overwrite another tab', () => {
  const raw = ' {"operator":3, "module":2,"xp":900,"credits":233,"futureFlag":42}';
  const storage = memory(raw);
  const a = readProfile(storage),
    stale = readProfile(storage);
  assert.equal(a.operatorId, 'nomad');
  assert.equal(a.moduleId, 'frost');
  assert.equal(a.units.operator.nomad.xp, 0);
  assert.equal(saveProfile(a, storage), true);
  assert.equal(storage.getItem(key + '.backup-v05'), raw);
  const b = readProfile(storage);
  assert.deepEqual(b, a);
  assert.equal(saveProfile(stale, storage), false);
  assert.equal(saveProfile(b, storage), true);
  assert.equal(storage.getItem(key + '.backup-v05'), raw);
});
test('bad data, unsupported versions, or failed backup leave original untouched', () => {
  for (const raw of [
    '{',
    '[1]',
    'null',
    '{"history":"bad"}',
    '{"schemaVersion":20}',
    '{"schemaVersion":1}',
  ]) {
    const s = memory(raw);
    assert.equal(saveProfile(readProfile(s), s), false);
    assert.equal(s.getItem(key), raw);
  }
  const s = memory('{"xp":42}');
  s.setItem = () => {
    throw Error('quota');
  };
  const p = readProfile(s);
  assert.equal(p.xp, 42);
  assert.equal(saveProfile(p, s), false);
  assert.equal(s.getItem(key), '{"xp":42}');
});
test('nested corruption cannot silently erase XP or reopen a claimed reward', () => {
  for (const corrupt of [
    (p) => (p.units.operator.vanguard.xp = '1800'),
    (p) => (p.units.operator = {}),
    (p) => (p.units.operator.warden.loadout.helmet = { toString: 0 }),
    (p) => (p.units.drone.scout.loadout.frame = 'bastion-frame'),
    (p) => p.inventory.push(p.inventory[0]),
    (p) => (p.progress.fieldRewards = -1),
    (p) => (p.progress = {}),
  ]) {
    const p = readProfile(memory());
    corrupt(p);
    const raw = JSON.stringify(p),
      s = memory(raw);
    assert.equal(saveProfile(readProfile(s), s), false);
    assert.equal(s.getItem(key), raw);
  }
});
test('preview imports only once, without touching live data or live backup', () => {
  const live = '{"operator":2,"module":3,"xp":503}';
  const s = memory(live);
  const a = readProfile(s, true);
  assert.equal(a.operatorId, 'warden');
  assert.equal(a.moduleId, 'echo');
  assert.equal(a.xp, 503);
  a.xp++;
  assert.ok(saveProfile(a, s));
  assert.equal(s.getItem(key), live);
  assert.equal(s.getItem(key + '.backup-v05'), undefined);
  s.setItem(key, '{"xp":12}');
  assert.equal(readProfile(s, true).xp, 504);
  assert.equal(readProfile(s).xp, 12);
});
test('purchases, locked classes, wrong slots, overload and individual builds', () => {
  const s = memory(),
    p = readProfile(s);
  assert.equal(purchase(p, 'energy-pack'), false);
  p.credits = 500;
  assert.ok(purchase(p, 'energy-pack'));
  assert.equal(purchase(p, 'energy-pack'), false);
  assert.equal(p.credits, 500 - parts['energy-pack'].price);
  assert.ok(equipPart(p, 'operator', 'vanguard', 'pack', 'energy-pack'));
  assert.equal(equipPart(p, 'operator', 'vanguard', 'helmet', 'energy-pack'), false);
  assert.equal(equipPart(p, 'operator', 'vanguard', 'pack', 'scout-pack'), false);
  assert.equal(selectUnit(p, 'drone', 'bastion'), false);
  assert.ok(selectUnit(p, 'operator', 'spectre'));
  assert.deepEqual(p.units.operator.spectre.loadout, {});
  assert.equal(p.units.operator.vanguard.loadout.pack, 'energy-pack');
  assert.ok(checkLoadout('drone', 'scout', { frame: 'bastion-frame' }).error);
  assert.ok(checkLoadout('drone', 'bastion', { frame: 'bastion-frame', rotor: 'turbine' }).error);
  assert.ok(saveProfile(p, s));
  assert.deepEqual(readProfile(s), p);
  assert.ok(equipPart(p, 'operator', 'vanguard', 'pack', null));
});
test('preview stats match deployment, history and XP use only the selected pair', () => {
  const s = memory(),
    p = readProfile(s);
  assert.ok(equipPart(p, 'operator', 'vanguard', 'helmet', 'field-mk2'));
  assert.ok(equipPart(p, 'drone', 'scout', 'rotor', 'rotor-r2'));
  const r = makeRun();
  prepareRun(r, p);
  assert.deepEqual(r.stats, build(p, 'operator', 'vanguard').stats);
  assert.equal(r.stats.defense, 12);
  assert.equal(r.droneStats.speed, 145.6);
  beginWave(r);
  Object.assign(r, { wave: 5, spawned: r.quota, kills: 1 });
  step(r, 1 / 60, {});
  assert.equal(r.result, true);
  const first = recordResult(p, r, true);
  assert.equal(first.reward, 160);
  assert.deepEqual(recordResult(p, r, true), first);
  assert.equal(p.credits, 160);
  assert.equal(p.games, 1);
  assert.equal(p.units.operator.vanguard.xp, 105);
  assert.equal(p.units.drone.scout.xp, 105);
  assert.equal(p.units.operator.spectre.xp, 0);
  assert.equal(p.units.drone.bastion.xp, 0);
  assert.equal(level(p.units.operator.vanguard.xp), 2);
  assert.equal(level(4000), 30);
  equipPart(p, 'operator', 'vanguard', 'helmet', null);
  assert.equal(p.history[0].operator.loadout.helmet, 'field-mk2');
  assert.ok(saveProfile(p, s));
  const b = readProfile(s);
  assert.ok(selectUnit(b, 'drone', 'bastion'));
  const next = makeRun('endless');
  prepareRun(next, b);
  beginWave(next);
  Object.assign(next, { wave: 5, spawned: next.quota });
  step(next, 1 / 60, {});
  assert.equal(next.phase, 'upgrade');
  recordResult(b, next, false);
  assert.equal(b.credits, 160);
  assert.equal(b.materials.scrap, 10);
  assert.equal(b.inventory.filter((i) => i.itemId === 'scout-pack').length, 1);
  assert.deepEqual(b.units.drone.bastion.loadout, {});
  assert.equal(b.units.drone.scout.loadout.rotor, 'rotor-r2');
});
test('reaching wave 5 or a legacy best score does not prove a clear', () => {
  const p = readProfile(memory('{"best":10}'));
  const r = makeRun();
  prepareRun(r, p);
  r.wave = 5;
  beginWave(r);
  recordResult(p, r, false);
  assert.equal(p.progress.fieldRewards, 0);
  assert.equal(p.droneIds.includes('bastion'), false);
});
test('drone classes pull cells or mitigate damage, with speed and defense applied on fixed ticks', () => {
  const p = readProfile(memory());
  const deploy = (drone) => {
    if (drone === 'bastion') p.droneIds.push(drone);
    selectUnit(p, 'drone', drone);
    const r = makeRun();
    prepareRun(r, p);
    beginWave(r);
    r.enemies = [{ kind: 'walker', id: 1, x: 0, z: 5.1, hp: 3, slow: 0, walk: 0, hit: 0 }];
    r.cells = [{ x: 3, z: 5, value: 1, life: 20 }];
    step(r, 1 / 60, {});
    return r;
  };
  const scout = deploy('scout');
  equipPart(p, 'drone', 'scout', 'rotor', 'rotor-r2');
  const fast = deploy('scout');
  const bastion = deploy('bastion');
  assert.ok(fast.cells[0].x < scout.cells[0].x && scout.cells[0].x < bastion.cells[0].x);
  assert.ok(bastion.hp > scout.hp && scout.scan > bastion.scan);
});

test('all legacy operator/module combinations survive migration and keep the original pulse emitter', () => {
  const operators = ['vanguard', 'spectre', 'warden', 'nomad'];
  const emitters = ['ion', 'nova', 'frost', 'echo'];
  for (let operator = 0; operator < 4; operator++)
    for (let module = 0; module < 4; module++) {
      const s = memory(JSON.stringify({ operator, module, xp: 15000 }));
      const p = readProfile(s);
      assert.ok(saveProfile(p, s));
      const b = readProfile(s);
      const r = makeRun('mission', b.operator, b.module);
      prepareRun(r, b);
      assert.deepEqual([r.op.id, r.mod.id, r.droneLook.id], [operators[operator], emitters[module], 'scout']);
    }
});

test('preview retains imported XP in memory if the storage quota is exhausted', () => {
  const s = memory('{"xp":235}');
  s.setItem = () => {
    throw Error('quota');
  };
  const p = readProfile(s, true);
  assert.equal(p.xp, 235);
  assert.equal(saveProfile(p, s), false);
  assert.equal(s.getItem(key), '{"xp":235}');
});

test('long play clamps levels and history while preserving each credited operation once', () => {
  const p = readProfile(memory());
  for (let i = 0; i < 100; i++) {
    const r = makeRun();
    prepareRun(r, p);
    beginWave(r);
    r.wave = 5;
    r.spawned = r.quota;
    step(r, 1 / 60, {});
    recordResult(p, r, true);
    recordResult(p, r, true);
  }
  assert.equal(p.games, 100);
  assert.equal(p.credits, 6100);
  assert.equal(p.history.length, 40);
  assert.equal(p.progress.fieldRewards, 100);
  assert.equal(p.materials.scrap, 990);
  assert.equal(level(p.units.operator.vanguard.xp), 30);
  assert.equal(profileLevel(p), 100);
  assert.equal(p.inventory.length, 3);
});
