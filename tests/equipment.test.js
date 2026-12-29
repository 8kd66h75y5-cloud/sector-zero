import test from 'node:test';
import assert from 'node:assert/strict';
import { readProfile, saveProfile } from '../src/profile.js';
import { parts, slots, roster, selectUnit, equipPart, addPart } from '../src/progression/catalog.js';
import { claim } from '../src/progression/rewards.js';
import { makeRun } from '../src/game/run.js';
import { prepareRun, updateSupport } from '../src/game/support.js';

const storage = () => {
  const map = new Map();
  return { getItem: (k) => map.get(k), setItem: (k, v) => map.set(k, v) };
};
test('E: legacy profile retains engineer build and gains four individual records', () => {
  const store = storage(),
    p = readProfile(store);
  selectUnit(p, 'operator', 'warden');
  equipPart(p, 'operator', 'warden', 'helmet', 'field-mk2');
  for (const id of ['phoenix', 'sentinel']) delete p.units.operator[id];
  for (const id of ['medic', 'harvester']) delete p.units.drone[id];
  store.setItem('sector-zero-reborn', JSON.stringify(p));
  const q = readProfile(store);
  assert.equal(q.units.operator.warden.loadout.helmet, 'field-mk2');
  assert.equal(q.operatorId, 'warden');
  assert.equal(Object.keys(q.units.operator).length, 9);
  assert.equal(Object.keys(q.units.drone).length, 4);
  assert.ok(saveProfile(q, store));
});
test('E: deploy each item in its actual slot', () => {
  for (const kind of ['operator', 'drone']) {
    assert.equal(Object.keys(slots[kind]).length, 8);
    const options = Object.entries(parts).filter(([, v]) => v.slot in slots[kind]);
    assert.equal(options.length, kind === 'operator' ? 41 : 42);
    for (const [key, item] of options) {
      const p = readProfile(storage()),
        id = item.only ?? roster[kind][0].id;
      if (item.only) p.droneIds.push(id);
      selectUnit(p, kind, id);
      addPart(p, key);
      assert.ok(equipPart(p, kind, id, item.slot, key), key);
      const r = makeRun();
      prepareRun(r, p);
      assert.equal(r[kind + 'Look'].loadout[item.slot], key);
      for (const stats of [r.stats, r.droneStats]) assert.ok(Object.values(stats).every(Number.isFinite));
    }
  }
});
test('E: unlocks are single-use, new support abilities work', () => {
  const p = readProfile(storage());
  p.xp = 1100;
  p.games = 3;
  p.progress.resources = 100;
  p.progress.supportClaims = 3;
  for (const id of ['phoenix', 'sentinel', 'medic', 'harvester']) {
    assert.ok(claim(p, 'unlock-' + id));
    assert.ok(!claim(p, 'unlock-' + id));
  }
  function deploy(op, drone) {
    selectUnit(p, 'operator', op);
    selectUnit(p, 'drone', drone);
    const r = makeRun('mission', p.operator);
    prepareRun(r, p);
    r.core = 50;
    r.hp = 50;
    r.energy = 50;
    r.cells = [{ x: 1, z: 5 }];
    updateSupport(r, 1 / 60, true);
    return r;
  }
  const a = deploy('phoenix', 'medic');
  assert.ok(a.energy > 50 && a.hp > 50 && a.core > 50);
  const b = deploy('sentinel', 'harvester');
  assert.ok(b.core > 50 && b.scan > 0);
});
