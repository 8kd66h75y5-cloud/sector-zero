import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRun } from '../src/game/run.js';
import { blocked } from '../src/game/physics.js';
import { spawnEnemy, stepEnemy } from '../src/game/enemies.js';

function randomFrom(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function scenario(random, quota) {
  const r = makeRun();
  r.wave = 5;
  r.quota = quota;
  do {
    r.x = (random() - 0.5) * 53;
    r.z = (random() - 0.5) * 53;
  } while (blocked(r.x, r.z, 0.42) || Math.hypot(r.x, r.z) < 2.07);
  return r;
}

test('10,000 seeded solo routes reach attack distance within a minute', () => {
  const random = randomFrom(5);
  for (let i = 0; i < 10000; i++) {
    const r = scenario(random, 15);
    r.spawned = i % 15;
    assert.ok(spawnEnemy(r, random));
    for (let j = 0; j < 1800 && r.core === 100 && r.hp === 120; j++) stepEnemy(r, r.enemies[0], 1 / 30);
    assert.ok(r.core < 100 || r.hp < 120, 'solo route ' + i);
  }
});

test('each of 12 enemies reaches a target in 180 seeded crowds', () => {
  const random = randomFrom(1170);
  for (const fps of [20, 30, 60]) {
    for (let i = 0; i < 60; i++) {
      const r = scenario(random, 12);
      for (let n = 0; n < 12; n++) assert.ok(spawnEnemy(r, random));
      const hit = new Set();
      for (let j = 0; j < fps * 60 && hit.size < r.enemies.length; j++) {
        for (const e of r.enemies) {
          const before = r.hp + r.core;
          stepEnemy(r, e, 1 / fps);
          if (before > r.hp + r.core) hit.add(e);
        }
      }
      assert.equal(hit.size, 12, 'crowd ' + i + ' at ' + fps + ' Hz');
    }
  }
});
