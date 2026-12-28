import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { skills, mutations } from '../src/progression/evolution.js';

test('development guide matches the 30 documented skills and six independent paths', () => {
  const spec = readFileSync(new URL('../docs/game-design-progression-v1.1.md', import.meta.url), 'utf8');
  const documented = spec.split('\n').filter(line => /^\| [a-z]+\.[a-z0-9]+ \|/.test(line))
    .map(line => line.split('|').slice(1,5).map(value => value.trim()));
  assert.equal(documented.length,30);
  assert.deepEqual(skills.map(s => [s.id,s.name,s.level]),documented.map(([id,name,,level]) => [id,name,+level]));
  for (const kind of ['operator','drone']) {
    const nodes = skills.filter(n => n.kind === kind);
    const branches = new Set(nodes.map(n => n.branch));
    assert.equal(branches.size,3);
    for (const name of branches) {
      const chain = nodes.filter(n => n.branch === name);
      assert.equal(chain.length,5);
      chain.forEach((node,i) => assert.equal(node.previous,chain[i-1]?.id ?? null));
    }
  }
  assert.deepEqual(Object.keys(mutations), ['atlas','echo','chimera']);
  for (const mutation of Object.values(mutations)) {
    assert.equal(mutation.ranks.length,2);
    assert.deepEqual(Object.keys(mutation.paths),['A','B']);
    for (const entry of [...mutation.ranks,...Object.values(mutation.paths)])
      assert.ok(spec.includes(entry.name));
  }
});
