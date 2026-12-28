import test from 'node:test';
import assert from 'node:assert/strict';
import { readProfile, saveProfile, readOnly } from '../src/profile.js';
import { makeRun, recordResult, beginWave } from '../src/game/run.js';
import { prepareRun } from '../src/game/support.js';
import { step } from '../src/game/simulation.js';
import { selectUnit, build, equipPart } from '../src/progression/catalog.js';
import { learn, skills, resetSkills, mutate } from '../src/progression/talents.js';
import { rewardRows, claim } from '../src/progression/rewards.js';
import { quote, execute } from '../src/progression/workshop.js';

const key = 'sector-zero-reborn';
function memory() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
}
function deploy(p) {
  const run = makeRun('endless', p.operator, p.module);
  prepareRun(run, p);
  beginWave(run);
  return run;
}
function settle(p, n = 20) {
  const run = deploy(p);
  Object.assign(run, {
    time: 20,
    wave: n,
    clearedWave: n,
    cellsCollected: 10,
    repaired: true,
    encounters: { walker: 1, runner: 1, heavy: 1, boss: 1 },
    phase: 'done',
  });
  const first = recordResult(p, run, false);
  assert.equal(recordResult(p, run, false), first);
  return first;
}
test('0.8A profile migrates once, preserves equipped gear and backs up the source', () => {
  const s = memory(),
    p = readProfile(s);
  delete p.progress.ledger;
  for (const id of ['atlas', 'echo', 'chimera']) delete p.units.operator[id];
  for (const kind of Object.values(p.units))
    for (const unit of Object.values(kind)) {
      delete unit.unlockedSkillIds;
      delete unit.mutationRank;
      delete unit.mutationPath;
    }
  p.units.operator.vanguard.loadout.helmet = 'field-mk2';
  p.units.operator.vanguard.xp = 100;
  const raw = JSON.stringify(p);
  s.setItem(key, raw);
  const next = readProfile(s);
  assert.equal(next.units.operator.vanguard.loadout.helmet, 'field-mk2');
  assert.ok(learn(next.units.operator.vanguard, 'operator', 'energy.capacity'));
  assert.ok(saveProfile(next, s));
  assert.equal(s.getItem(key + '.backup-v08a'), raw);
  assert.deepEqual(readProfile(s), next);
  next.units.operator.vanguard.unlockedSkillIds = ['energy.mastery'];
  s.setItem(key, JSON.stringify(next));
  assert.ok(readOnly(readProfile(s)));
});
test('all 30 nodes affect deployment, with operator links carried to the drone', () => {
  const p = readProfile(memory());
  for (const kind of ['operator', 'drone']) {
    const u = p.units[kind][p[kind + 'Id']];
    u.xp = 2900;
    for (const node of skills.filter((s) => s.kind === kind)) {
      const recipient = node.id.startsWith('link.') ? 'drone' : kind;
      const before = build(p, recipient, p[recipient + 'Id']).stats;
      assert.ok(learn(u, kind, node.id));
      const r = deploy(p);
      for (const k in node.percent)
        assert.notEqual((recipient === 'drone' ? r.droneStats : r.stats)[k], before[k], node.id + ' ' + k);
    }
  }
  const r = deploy(p);
  r.core = 40;
  r.cells = [{ x: 0, z: 5, life: 5, value: 10 }];
  step(r, 1 / 60, { ability: true, boost: true });
  assert.ok(
    r.core > 60 && r.damageScale < 0.65 && r.battery < r.droneStats.energy && r.stamina < r.stats.stamina,
  );
  assert.ok(r.scan > 7);
  assert.equal(recordResult(p, r, false).bonus.collected.scrap, 22);
  resetSkills(p.units.operator.vanguard);
  assert.equal(p.history[0].operator.unlockedSkillIds.length, 15);
  assert.equal(deploy(p).operatorLook.unlockedSkillIds.length, 0);
});
test('six records, permanent claims and both specializations work in simulation', () => {
  const s = memory(),
    p = readProfile(s);
  settle(p);
  for (const id of ['atlas', 'echo', 'chimera']) {
    assert.ok(claim(p, 'unlock-' + id));
    assert.equal(claim(p, 'unlock-' + id), false);
    assert.ok(selectUnit(p, 'operator', id));
    const unit = p.units.operator[id];
    unit.xp = 1400;
    assert.ok(mutate(unit, id));
    assert.ok(mutate(unit, id));
    const runs = [];
    for (const path of ['A', 'B']) {
      assert.ok(mutate(unit, id, path));
      const r = deploy(p);
      r.hp = 10;
      step(r, 1 / 60, { ability: true });
      assert.ok(r.abilityWait > 0 && r.energy < r.maxenergy);
      recordResult(p, r, false);
      runs.push(r);
    }
    const [a, b] = runs;
    if (id === 'atlas') assert.ok(a.damageScale < b.damageScale && a.abilitySpeed < b.abilitySpeed);
    if (id === 'echo') assert.ok(a.scan > b.scan && a.abilityTime < b.abilityTime);
    if (id === 'chimera') assert.ok(a.hp > b.hp && a.energy < b.energy);
    assert.equal(p.history[1].operator.mutationPath, 'A');
  }
  assert.ok(saveProfile(p, s));
  assert.deepEqual(readProfile(s), p);
});
test('fixed queues survive reload and stale claim buttons cannot consume a second box', () => {
  const s = memory(),
    p = readProfile(s);
  settle(p);
  settle(p);
  assert.ok(saveProfile(p, s));
  const loaded = readProfile(s);
  const cr = loaded.credits,
    metal = loaded.materials.scrap;
  for (const id of ['tactical', 'anomaly']) {
    assert.ok(claim(loaded, id + '-0'));
    assert.equal(claim(loaded, id + '-0'), false);
    assert.ok(claim(loaded, id + '-1'));
  }
  assert.equal(loaded.credits, cr + 700);
  assert.equal(loaded.materials.scrap, metal + 70);
  assert.ok(equipPart(loaded, 'drone', 'scout', 'core', 'void'));
  assert.ok(equipPart(loaded, 'operator', 'vanguard', 'suit', 'vanguard-mk3'));
  assert.equal(deploy(loaded).droneStats.energy, 130);
  assert.ok(saveProfile(loaded, s));
  assert.deepEqual(readProfile(s), loaded);
});
test('daily and weekly claims are voluntary, unique and resist clock rollback', () => {
  const s = memory(),
    p = readProfile(s);
  for (let i = 0; i < 3; i++) settle(p, 5);
  const ready = rewardRows(p).filter((x) => ['daily', 'weekly'].includes(x.group));
  assert.equal(ready.length, 5);
  for (const row of ready) {
    assert.ok(claim(p, row.token));
    assert.equal(claim(p, row.token), false);
  }
  assert.ok(saveProfile(p, s));
  const q = readProfile(s);
  const future = new Date(Date.now() + 8 * 86400000);
  const next = rewardRows(q, future).find((x) => x.group === 'daily');
  assert.ok(claim(q, next.token, future));
  assert.equal(claim(q, ready[0].token), false);
  assert.equal(claim(q, next.token), false);
});

test('research, upgraded gear and learned traits combine in preview, deployment and reload', () => {
  const s = memory(), p = readProfile(s);
  p.credits = 200;
  Object.assign(p.materials, { scrap: 30, circuits: 20, polymer: 10 });
  const unit = p.units.operator.vanguard;
  unit.xp = 500;
  for (const id of ['endurance.reserve', 'endurance.recovery', 'endurance.guard'])
    assert.ok(learn(unit, 'operator', id));
  assert.ok(execute(p, quote(p, 'research', 'reinforce')));
  assert.ok(execute(p, quote(p, 'upgrade', 'field-mk2'), true));
  assert.ok(equipPart(p, 'operator', 'vanguard', 'helmet', 'field-mk2'));
  const preview = build(p, 'operator', 'vanguard').stats;
  assert.equal(preview.hp, 135);
  assert.equal(preview.defense, 14);
  assert.ok(saveProfile(p, s));
  const run = deploy(readProfile(s));
  assert.deepEqual(run.stats, preview);
  assert.equal(run.maxhp, 135);
  assert.equal(run.operatorLook.ranks.helmet, 1);
});
