import { skills, mutations } from './evolution.js';
export { skills, mutations };
const skillById = new Map(skills.map((skill) => [skill.id, skill]));
function nonnegative(value) {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

export function level(xp) {
  return Math.min(30, 1 + Math.floor(nonnegative(xp) / 100));
}

export function points(unit) {
  return Math.max(0, Math.floor(level(unit.xp) / 2) - unit.unlockedSkillIds.length);
}

export function canLearn(unit, kind, id) {
  const skill = skillById.get(id);
  if (!skill || skill.kind !== kind || level(unit.xp) < skill.level || points(unit) === 0) return false;
  const learned = unit.unlockedSkillIds;
  return !learned.includes(id) && (!skill.previous || learned.includes(skill.previous));
}

export function learn(unit, kind, id) {
  if (!canLearn(unit, kind, id)) return false;
  unit.unlockedSkillIds.push(id);
  return true;
}

export function resetSkills(unit) {
  if (!unit.unlockedSkillIds.length) return false;
  unit.unlockedSkillIds = [];
  return true;
}

function maxRank(unit, operatorId) {
  if (typeof operatorId !== 'string' || !Object.hasOwn(mutations, operatorId)) return 0;
  return Math.min(3, Math.floor(level(unit.xp) / 5));
}

function isPath(path) {
  return path === 'A' || path === 'B';
}

export function mutate(unit, operatorId, path = null) {
  const rank = unit.mutationRank;
  if (!Number.isInteger(rank) || rank < 0 || rank > 3) return false;
  const next = Math.min(3, rank + 1);
  if (next > maxRank(unit, operatorId)) return false;
  if (next === 3 ? !isPath(path) || path === unit.mutationPath : path !== null) return false;
  unit.mutationRank = next;
  unit.mutationPath = path;
  return true;
}

export function sanitizeTalents(unit, kind, entityId) {
  unit.xp = nonnegative(unit.xp);
  const saved = new Set(Array.isArray(unit.unlockedSkillIds) ? unit.unlockedSkillIds : []);
  // Replay in prerequisite order even for unordered saves, then preserve the player's chosen order.
  unit.unlockedSkillIds = [];
  for (const { id } of skills) {
    if (saved.has(id)) learn(unit, kind, id);
  }
  const valid = new Set(unit.unlockedSkillIds);
  unit.unlockedSkillIds = [...saved].filter((id) => valid.has(id));
  const allowed = kind === 'operator' ? maxRank(unit, entityId) : 0;
  unit.mutationRank = Math.min(nonnegative(unit.mutationRank), allowed);
  if (unit.mutationRank === 3 && !isPath(unit.mutationPath)) unit.mutationRank = 2;
  if (unit.mutationRank < 3) unit.mutationPath = null;
  return unit;
}

export function talentEffects(unit, kind, entityId) {
  const { unlockedSkillIds, mutationRank, mutationPath } = sanitizeTalents({ ...unit }, kind, entityId);
  const upgrades = unlockedSkillIds.map((id) => skillById.get(id));
  if (mutationRank) {
    const mutation = mutations[entityId];
    upgrades.push(...mutation.ranks.slice(0, mutationRank));
    if (mutationRank === 3) upgrades.push(mutation.paths[mutationPath]);
  }
  return upgrades.map(({ percent }) => ({ percent }));
}

const energyCosts = new Set(['abilityCost', 'droneCost', 'flightCost']);

export function calculate(base, effects = []) {
  const stats = {};
  const limited = [];
  for (const [key, value] of Object.entries(base)) {
    let flat = 0;
    let percent = 0;
    for (const effect of effects) {
      flat += effect.flat?.[key] ?? 0;
      percent += effect.percent?.[key] ?? 0;
    }
    // Costs scale directly from the base. Apply caps after combining the whole build.
    const energyCost = energyCosts.has(key);
    const subtotal = energyCost || key === 'staminaCost' ? value : value + flat;
    const raw = percent ? (subtotal * (100 + percent)) / 100 : subtotal;
    const min = energyCost || key === 'cooldown' ? (value * 65) / 100 : 0;
    const max = key === 'speed' ? (value * 140) / 100 : Infinity;
    stats[key] = Math.max(0, min, Math.min(max, raw));
    if (stats[key] !== raw) limited.push(key);
  }
  return { stats, limited };
}
