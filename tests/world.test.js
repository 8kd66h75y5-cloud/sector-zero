import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRun, beginWave } from '../src/game/run.js';
import { step } from '../src/game/simulation.js';
import { blocked, travelFraction, slide } from '../src/game/physics.js';
import { spawnEnemy } from '../src/game/enemies.js';
import { variants } from '../src/game/data.js';

test('Sector 07 covers 84 units and keeps the camera and player inside it', () => {
  assert.ok(!blocked(0, 41));
  assert.ok(blocked(0, 41.7, 0.42));
  const p = { x: 0, z: 41 };
  slide(p, 0, 1, 0.42);
  assert.equal(p.z, 41);
  assert.ok(Math.abs(travelFraction(p, { x: 0, z: 51 }, 0.29) - 0.071) < 1e-8);
});
test('gate spawns are separated and never pop up in the open ahead', () => {
  for (let angle = 0; angle < 32; angle++) {
    const r = makeRun();
    r.yaw = (angle * Math.PI) / 16;
    r.wave = 5;
    r.quota = 12;
    for (let i = 0; i < 12; i++) {
      assert.ok(spawnEnemy(r, () => 0.5));
      const e = r.enemies[i],
        d = Math.hypot(e.x - r.x, e.z - r.z);
      assert.ok(Math.max(Math.abs(e.x), Math.abs(e.z)) >= 38);
      assert.ok(!blocked(e.x, e.z, variants[e.kind].scale * 0.5) && d >= 15);
      const front = -(e.x - r.x) * Math.sin(r.yaw) - (e.z - r.z) * Math.cos(r.yaw);
      if (front > d * 0.28) assert.ok(travelFraction(r, e, 0) < 1);
      for (const other of r.enemies.slice(0, i)) assert.ok(Math.hypot(e.x - other.x, e.z - other.z) > 1.65);
    }
  }
});
test('gate warning is rechecked when player moves before arrival', () => {
  const r = makeRun();
  beginWave(r);
  step(r, 1 / 60, {}, () => 0.5);
  assert.ok(r.incoming);
  const { x, z } = r.incoming;
  r.x = x;
  r.z = z;
  for (let i = 0; i < 85; i++) step(r, 1 / 60, {}, () => 0.5);
  assert.ok(r.enemies.length);
  assert.equal(r.spawned, r.enemies.length);
  assert.ok(r.enemies.every((e) => Math.hypot(x - e.x, z - e.z) > 10));
});
test('the station, survey caches and gate lanes are in one walkable component', async () => {
  const { sites, entries } = await import('../src/game/sector.js');
  const seen = new Set(),
    queue = [[0, 5]];
  for (const [x, z] of queue) {
    for (const [a, b] of [
      [x - 1, z],
      [x + 1, z],
      [x, z - 1],
      [x, z + 1],
    ]) {
      const key = a + ',' + b;
      if (seen.has(key) || blocked(a, b, 0.42) || Math.hypot(a, b) < 2.07) continue;
      seen.add(key);
      queue.push([a, b]);
    }
  }
  assert.equal(sites.length, 4);
  for (const { x, z } of [...entries, ...sites]) assert.ok(seen.has(x + ',' + z));
  const r = makeRun();
  beginWave(r);
  r.cellsCollected = 0;
  for (const [i, p] of sites.entries()) {
    r.x = p.x;
    r.z = p.z;
    step(r, 1 / 60, {});
    step(r, 1 / 60, {});
    assert.equal(r.surveyed, (1 << (i + 1)) - 1);
    assert.equal(r.credits, 4 * (i + 1));
  }
  beginWave(r);
  step(r, 1 / 60, {});
  assert.equal(r.credits, 16);
});
test('adaptive resolution resists spikes, backs off under load and recovers gradually', async () => {
  const { createBudget } = await import('../src/graphics/quality.js');
  const b = createBudget();
  const feed = (n, dt) => {
    for (let i = 0; i < n; i++) b.sample(dt);
  };
  feed(1, 0.24);
  feed(60, 0.016);
  assert.equal(b.level, 2);
  feed(180, 0.05);
  assert.equal(b.level, 0);
  feed(120, 0.016);
  assert.equal(b.level, 0);
  feed(1000, 0.016);
  assert.equal(b.level, 2);
});
test('every gate lane works for all four sizes at the fixed 60 Hz simulation rate', async () => {
  const { entries } = await import('../src/game/sector.js');
  const { stepEnemy } = await import('../src/game/enemies.js');
  for (const p of entries)
    for (const kind of Object.keys(variants)) {
      const r = makeRun();
      r.wave = 5;
      r.quota = 1;
      r.yaw = Math.atan2(p.x, p.z);
      assert.ok(spawnEnemy(r, () => 0, p));
      const e = r.enemies[0];
      e.kind = kind;
      for (let i = 0; i < 3600 && r.core === 100 && r.hp === r.maxhp; i++) {
        stepEnemy(r, e, 1 / 60);
        assert.ok(!blocked(e.x, e.z, variants[kind].scale * 0.36));
      }
      assert.ok(r.core < 100 || r.hp < r.maxhp, kind + ' at ' + p.x + ',' + p.z);
    }
});
test('a visible entrance directly ahead is rejected even when retrying, with no wave debit', async () => {
  const { entries } = await import('../src/game/sector.js');
  const r = makeRun();
  beginWave(r);
  r.x = 0;
  r.z = -10;
  const point = entries.find((p) => p.x === 0 && p.z === -40);
  assert.equal(
    spawnEnemy(r, () => 0, point),
    false,
  );
  assert.equal(r.spawned, 0);
  assert.equal(r.nextId, 0);
  r.yaw = Math.PI;
  assert.ok(spawnEnemy(r, () => 0, point));
  assert.equal(
    spawnEnemy(r, () => 0, point),
    false,
  );
  assert.equal(r.spawned, 1);
});
