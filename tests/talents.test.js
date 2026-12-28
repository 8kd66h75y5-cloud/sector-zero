import test from 'node:test';
import assert from 'node:assert/strict';
import {
  level,
  points,
  skills,
  mutations,
  canLearn,
  learn,
  resetSkills,
  mutate,
  sanitizeTalents,
  talentEffects,
  calculate,
} from '../src/progression/talents.js';

function unit(xp = 0) {
  return { xp, unlockedSkillIds: [], mutationRank: 0, mutationPath: null, loadout: { helmet: 'field' } };
}

test('personal XP grants one point every second level, capped at 15', () => {
  for (let n = 1; n <= 30; n++) {
    const xp = (n - 1) * 100;
    assert.equal(level(xp), n);
    assert.equal(level(xp + 99), n);
    assert.equal(points(unit(xp)), Math.floor(n / 2));
  }
  assert.equal(level(-100), 1);
  assert.equal(level(NaN), 1);
  assert.equal(level(10000), 30);
  assert.equal(points(unit(10000)), 15);
});

test('six independent chains enforce prerequisites, class, level and single purchases', () => {
  const chains = [
    ['operator', 'endurance', 'reserve recovery guard economy survivor'],
    ['operator', 'energy', 'capacity flow efficiency focus mastery'],
    ['operator', 'link', 'signal survey repair relay unity'],
    ['drone', 'flight', 'rotor balance optic glide vector'],
    ['drone', 'power', 'cell regulator shield reserve2 endurance2'],
    ['drone', 'utility', 'module gather maintain zone specialist'],
  ];
  assert.equal(skills.length, 30);
  assert.equal(new Set(skills.map((s) => s.branch)).size, 6);
  for (const [kind, branch, names] of chains) {
    const current = unit();
    const ids = names.split(' ').map((name) => branch + '.' + name);
    ids.forEach((id, i) => {
      const skill = skills.find((s) => s.id === id);
      assert.equal(skill.kind, kind);
      assert.equal(skill.previous, ids[i - 1] ?? null);
      assert.equal(skill.level, (i + 1) * 2);
      if (i) assert.equal(learn(unit(2900), kind, id), false);
      current.xp = (skill.level - 1) * 100 - 1;
      assert.equal(canLearn(current, kind, id), false);
      current.xp++;
      assert.equal(learn(current, kind === 'operator' ? 'drone' : 'operator', id), false);
      assert.equal(learn(current, kind, id), true);
      assert.equal(learn(current, kind, id), false);
      assert.equal(points(current), 0);
    });
    assert.deepEqual(current.unlockedSkillIds, ids);
  }
});

test('a point can only be spent once, reset preserves XP, equipment and mutations', () => {
  const current = unit(100);
  assert.ok(learn(current, 'operator', 'link.signal'));
  assert.equal(learn(current, 'operator', 'energy.capacity'), false);
  current.xp = 2900;
  assert.equal(learn(current, 'operator', 'link.signal'), false);
  assert.equal(learn(current, 'operator', 'unknown'), false);
  assert.ok(mutate(current, 'atlas'));
  for (const skill of skills.filter((s) => s.kind === 'operator' && s.id !== 'link.signal')) {
    assert.ok(learn(current, 'operator', skill.id));
  }
  assert.equal(points(current), 0);
  const copy = structuredClone(current);
  assert.ok(resetSkills(current));
  assert.equal(points(current), 15);
  assert.deepEqual(current, { ...copy, unlockedSkillIds: [] });
  assert.equal(resetSkills(current), false);
  assert.equal(points(copy), 0);
});

test('all 15 nodes per tree combine on the correct stats without changing the saved build', () => {
  const expected = {
    operator: {
      stamina: 115,
      staminaRegen: 112,
      hp: 118,
      staminaCost: 90,
      energy: 110,
      regen: 110,
      abilityCost: 92,
      cooldown: 92,
      abilityEffect: 112,
      radius: 110,
      search: 110,
      repair: 108,
      droneCost: 92,
      support: 112,
    },
    drone: {
      speed: 118,
      maneuver: 115,
      vision: 110,
      flightCost: 92,
      autonomy: 122,
      droneCost: 92,
      defense: 110,
      energy: 110,
      support: 108,
      gather: 110,
      repair: 110,
      radius: 110,
      classEffect: 112,
    },
  };
  for (const [kind, stats] of Object.entries(expected)) {
    const current = unit(2900);
    for (const skill of skills.filter((s) => s.kind === kind)) assert.ok(learn(current, kind, skill.id));
    const before = structuredClone(current);
    const base = Object.fromEntries(Object.keys(stats).map((key) => [key, 100]));
    const effects = talentEffects(current, kind, kind === 'operator' ? 'atlas' : 'scout');
    assert.equal(effects.length, 15);
    assert.deepEqual(calculate(base, effects), { stats, limited: [] });
    assert.deepEqual(current, before);
  }
});

test('mutation ranks have independent gates, switching the final path is free and exclusive', () => {
  assert.deepEqual(Object.keys(mutations).sort(), ['atlas', 'chimera', 'echo']);
  for (const id of Object.keys(mutations)) {
    const current = unit();
    for (const [i, xp] of [400, 900, 1400].entries()) {
      const path = i === 2 ? 'A' : null;
      current.xp = xp - 1;
      assert.equal(mutate(current, id, path), false);
      current.xp++;
      assert.equal(mutate(current, id, path ? null : 'B'), false);
      assert.equal(mutate(current, id, 'C'), false);
      assert.equal(current.mutationRank, i);
      assert.equal(mutate(current, id, path), true);
      assert.equal(current.mutationRank, i + 1);
      assert.equal(current.mutationPath, path);
    }
    assert.equal(mutate(current, id, 'A'), false);
    assert.equal(mutate(current, id), false);
    assert.ok(mutate(current, id, 'B'));
    assert.deepEqual(current, { ...unit(1400), mutationRank: 3, mutationPath: 'B' });
    assert.equal(points(current), 7);
  }
  for (const id of ['vanguard', 'scout', 'constructor', '__proto__']) {
    const current = unit(2900);
    assert.equal(mutate(current, id), false);
    assert.deepEqual(current, unit(2900));
  }
});

test('reload validates membership, dependencies, points and ranks without awarding new progress', () => {
  const current = {
    ...unit(400),
    unlockedSkillIds: [
      'endurance.recovery',
      'endurance.reserve',
      'endurance.reserve',
      'energy.flow',
      'flight.rotor',
      'link.signal',
      'endurance.guard',
      'fake',
    ],
    mutationRank: 3,
    mutationPath: 'A',
  };
  sanitizeTalents(current, 'operator', 'echo');
  assert.deepEqual(new Set(current.unlockedSkillIds), new Set(['endurance.reserve', 'endurance.recovery']));
  assert.equal(current.mutationRank, 1);
  assert.equal(current.mutationPath, null);
  assert.equal(points(current), 0);
  const saved = structuredClone(current);
  sanitizeTalents(current, 'operator', 'echo');
  assert.deepEqual(current, saved);
  current.xp = 2900;
  current.mutationRank = 3;
  current.mutationPath = 'C';
  sanitizeTalents(current, 'operator', 'echo');
  assert.equal(current.mutationRank, 2);
  assert.equal(current.mutationPath, null);
  sanitizeTalents(current, 'operator', 'vanguard');
  assert.equal(current.mutationRank, 0);
  current.unlockedSkillIds = null;
  current.xp = -100;
  sanitizeTalents(current, 'drone', 'scout');
  assert.deepEqual(current, unit());
});

test('mutation effects keep both lower ranks, apply only the current path and leave regular stats alone', () => {
  const cases = [
    [
      'atlas',
      { abilityDuration: 110, abilityCost: 90, abilityDefense: 115, abilitySpeed: 95 },
      { abilityDuration: 130, abilityCost: 90, abilityDefense: 95, abilitySpeed: 100 },
    ],
    [
      'echo',
      { abilityRadius: 130, abilityDuration: 90, abilityCost: 90 },
      { abilityRadius: 105, abilityDuration: 120, abilityCost: 90 },
    ],
    ['chimera', { abilityEffect: 130, abilityCost: 100 }, { abilityEffect: 105, abilityCost: 75 }],
  ];
  for (const [id, a, b] of cases) {
    const current = unit(1400);
    const base = { speed: 80, defense: 120, ...Object.fromEntries(Object.keys(a).map((k) => [k, 100])) };
    assert.deepEqual(talentEffects(current, 'operator', id), []);
    mutate(current, id);
    mutate(current, id);
    for (const [path, expected] of [
      ['A', a],
      ['B', b],
    ]) {
      mutate(current, id, path);
      const { stats } = calculate(base, talentEffects(current, 'operator', id));
      assert.deepEqual(stats, { ...base, ...expected });
    }
    assert.deepEqual(talentEffects(current, 'operator', 'ghost'), []);
    assert.deepEqual(talentEffects(current, 'drone', id), []);
  }
});

test('aggregate flat, then additive percentages, then clamp once and report only affected stats', () => {
  const base = {
    hp: 100,
    speed: 80,
    abilityCost: 20,
    cooldown: 12,
    flightCost: 40,
    droneCost: 60,
    defense: 5,
  };
  const effects = [
    {
      flat: { hp: 20, speed: 10, abilityCost: 5, defense: -6 },
      percent: { hp: 10, speed: 25, abilityCost: -25 },
    },
    { percent: { hp: 15, speed: 10, abilityCost: -15, cooldown: -40, flightCost: -55, droneCost: -35 } },
  ];
  const result = calculate(base, effects);
  assert.deepEqual(result.stats, {
    hp: 150,
    speed: 112,
    abilityCost: 13,
    cooldown: 7.8,
    flightCost: 26,
    droneCost: 39,
    defense: 0,
  });
  assert.deepEqual(result.limited, ['speed', 'abilityCost', 'cooldown', 'flightCost', 'defense']);
  assert.deepEqual(calculate(base, [...effects].reverse()), result);
  assert.deepEqual(calculate(base, []), { stats: base, limited: [] });
});
