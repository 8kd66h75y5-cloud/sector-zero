import test from 'node:test';
import assert from 'node:assert/strict';
import { createClock, STEP } from '../src/clock.js';
import { makeRun, beginWave, recordResult } from '../src/game/run.js';
import { step } from '../src/game/simulation.js';
import { readProfile, saveProfile } from '../src/profile.js';

function replay(fps) {
  const clock = createClock(),
    r = makeRun('mission', 1, 2);
  beginWave(r);
  let seed = 907,
    ticks = 0;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let frame = 0; frame < fps * 12; frame++) {
    clock.advance(1 / fps, (dt) => {
      assert.equal(dt, 1 / 60);
      const i = ticks++;
      step(
        r,
        dt,
        { x: i < 120 ? 1 : 0, z: i >= 120 && i < 180 ? -1 : 0, fire: true, jump: i === 40, boost: i === 98 },
        random,
      );
    });
  }
  assert.equal(ticks, 720);
  return r;
}

test('Sector 07 replay preserves movement and checks combat after the gate relocation at 60 Hz', () => {
  // Movement and kill totals are unchanged. The new wave reaches pulse range later.
  const r = replay(60);
  assert.ok(Math.abs(r.x - 15.670416666666657) < 1e-8);
  assert.ok(Math.abs(r.z + 1.5) < 1e-8);
  assert.ok(Math.abs(r.energy - 100) < 1e-8);
  assert.deepEqual(
    [r.hp, r.core, r.spawned, r.kills, r.credits, r.enemies.length, r.bolts.length, r.phase],
    [90, 100, 7, 1, 3, 6, 0, 'combat'],
  );
});

test('the entire simulated run is independent of frame rate', () => {
  const expected = replay(60);
  for (const fps of [10, 24, 30, 59, 90, 120, 144]) assert.deepEqual(replay(fps), expected);
});

test('clock bounds long stalls and clears fractional time across pauses and wave changes', () => {
  const clock = createClock();
  let ticks = 0;
  const count = () => {
    ticks++;
  };
  clock.advance(15, count);
  assert.equal(ticks, 15);
  clock.advance(STEP / 2, count);
  clock.reset();
  clock.advance(STEP / 2, count);
  assert.equal(ticks, 15);
  clock.advance(0.1, () => {
    ticks++;
    return false;
  });
  clock.advance(0, count);
  assert.equal(ticks, 16);
});

test('0.4.1 profile survives loading, rewards and saving with the same key', () => {
  const old = {
    xp: 315,
    credits: 47,
    best: 7,
    games: 4,
    history: [{ wave: 7 }],
    operator: 3,
    module: 2,
    quality: 'low',
    sound: false,
    extra: 4,
  };
  const store = new Map([['sector-zero-reborn', JSON.stringify(old)]]);
  const storage = { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) };
  const p = readProfile(storage);
  const originalFields = (value) => Object.fromEntries(Object.keys(old).map((k) => [k, value[k]]));
  assert.deepEqual(originalFields(p), old);
  const r = makeRun('mission', p.operator, p.module);
  assert.equal(r.op.id, 'nomad');
  assert.equal(r.mod.id, 'frost');
  Object.assign(r, { kills: 7, wave: 5, time: 24.6, credits: 21 });
  assert.deepEqual(recordResult(p, r, true), { xp: 138, reward: 81 });
  saveProfile(p, storage);
  assert.deepEqual(originalFields(readProfile(storage)), {
    ...old,
    xp: 453,
    credits: 128,
    games: 5,
    history: [{ win: true, wave: 5, kills: 7, time: 24 }, ...old.history],
  });
});

test('unavailable storage and malformed profiles do not prevent play', () => {
  const unavailable = {
    getItem() {
      throw Error();
    },
    setItem() {
      throw Error();
    },
  };
  for (const storage of [unavailable, { getItem: () => '{' }]) {
    const p = readProfile(storage);
    assert.equal(p.xp, 0);
    assert.deepEqual(p.history, []);
    assert.doesNotThrow(() => saveProfile(p, unavailable));
  }
});
