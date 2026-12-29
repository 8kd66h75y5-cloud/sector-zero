import { level, calculate, talentEffects } from './talents.js';
import { technologies, recipes } from './technology.js';
import { operators } from '../game/data.js';

import { equipment } from './equipment.js';
export { level };
export const drones = [
  {
    id: 'scout',
    name: 'SCOUT',
    desc: 'Разведка. Сканирует карту и притягивает ячейки.',
    defense: 90,
    speed: 130,
    autonomy: 100,
    vision: 140,
    cargo: 75,
  },
  {
    id: 'bastion',
    name: 'BASTION',
    desc: 'Защита. Включает временный барьер при сближении с врагом. Пройди 5-ю волну.',
    defense: 150,
    speed: 75,
    autonomy: 105,
    vision: 85,
    cargo: 100,
  },
  {
    id: 'medic',
    name: 'MEDIC',
    desc: 'Лечит оператора и чинит реактор. Получи награду за ремонт трижды.',
    defense: 100,
    speed: 95,
    autonomy: 125,
    vision: 95,
    cargo: 85,
  },
  {
    id: 'harvester',
    name: 'HARVESTER',
    desc: 'Притягивает ресурсы. Собери 100 материалов.',
    defense: 115,
    speed: 90,
    autonomy: 120,
    vision: 105,
    cargo: 140,
  },
];
export const roster = { operator: operators, drone: drones };
export const slots = {
  operator: {
    helmet: 'Шлем',
    pack: 'Рюкзак',
    suit: 'Костюм',
    shoulders: 'Наплечники',
    gloves: 'Перчатки',
    boots: 'Ботинки',
    emblem: 'Эмблема',
    paint: 'Расцветка',
  },
  drone: {
    frame: 'Корпус',
    rotor: 'Роторы',
    battery: 'Батарея',
    sensor: 'Сенсор',
    core: 'Ядро',
    module: 'Модуль',
    stabilizer: 'Стабилизатор',
    panels: 'Панели',
  },
};
export const rarities = ['Обычный', 'Необычный', 'Редкий', 'Эпический', 'Легендарный', 'Мифический'];
// Each ID also selects the corresponding visual attachment. null price = craft or milestone.
export const parts = {
  ...equipment,
  'cell-a2': {
    slot: 'battery',
    name: 'Cell A2',
    rarity: 1,
    price: null,
    load: 12,
    percent: { autonomy: 12 },
  },
  trio: { slot: 'sensor', name: 'Trio', rarity: 1, price: null, load: 8, percent: { vision: 12 } },
  'vanguard-mk3': {
    slot: 'suit',
    name: 'Vanguard MK3',
    rarity: 3,
    price: null,
    load: 56,
    flat: { defense: 25 },
    percent: { speed: -4 },
  },
  void: {
    slot: 'core',
    name: 'Void Core',
    rarity: 5,
    price: null,
    load: 15,
    percent: { energy: 30, autonomy: -8 },
  },
  aurora: { slot: 'core', name: 'Aurora', rarity: 4, price: null, load: 8, percent: { energy: 25 } },
  'field-mk2': {
    slot: 'helmet',
    name: 'Field MK2',
    rarity: 1,
    price: 0,
    load: 25,
    flat: { defense: 12 },
    percent: { speed: -3 },
  },
  'scout-helm': { slot: 'helmet', name: 'Scout', rarity: 2, price: 90, load: 15, percent: { vision: 15 } },
  'scout-pack': { slot: 'pack', name: 'Scout pack', rarity: 0, price: null, load: 15, flat: { capacity: 6 } },
  'energy-pack': {
    slot: 'pack',
    name: 'Energy pack',
    rarity: 2,
    price: 110,
    load: 26,
    percent: { energy: 15 },
  },
  'scout-frame': {
    slot: 'frame',
    name: 'Scout Frame',
    rarity: 0,
    price: 40,
    load: 20,
    percent: { speed: 10, defense: -5 },
  },
  'bastion-frame': {
    slot: 'frame',
    name: 'Bastion Frame',
    rarity: 2,
    price: 100,
    load: 75,
    only: 'bastion',
    percent: { defense: 25, speed: -10 },
  },
  'rotor-r2': {
    slot: 'rotor',
    name: 'Rotor R2',
    rarity: 1,
    price: 0,
    load: 20,
    percent: { speed: 12, autonomy: -5 },
  },
  turbine: { slot: 'rotor', name: 'Turbine', rarity: 3, price: 150, load: 28, percent: { speed: 22 } },
};
export function ownsPart(p, itemId) {
  return p.inventory.some((x) => x.itemId === itemId);
}
export function addPart(p, itemId) {
  if (!Object.hasOwn(parts, itemId) || ownsPart(p, itemId)) return false;
  p.inventory.push({ itemId, upgradeRank: 0, locked: false });
  return true;
}
export function owns(p, kind, id) {
  return (kind === 'operator' ? p.unlocked : p.droneIds).includes(id);
}
export function selectUnit(p, kind, id) {
  const index = roster[kind].findIndex((x) => x.id === id);
  if (index < 0 || !owns(p, kind, id)) return false;
  p[kind + 'Id'] = id;
  if (kind === 'operator') p.operator = index;
  return true;
}
export function purchase(p, id) {
  const item = parts[id];
  if (!Number.isInteger(item?.price) || item.price <= 0 || p.credits < item.price || ownsPart(p, id))
    return false;
  p.credits -= item.price;
  addPart(p, id);
  return true;
}
export function checkLoadout(kind, id, loadout, p) {
  let load = 0,
    capacity = 100,
    error = '';
  for (const [slot, key] of Object.entries(loadout)) {
    const part = typeof key === 'string' ? parts[key] : null;
    if (!Object.hasOwn(slots[kind], slot) || part?.slot !== slot)
      return { load, capacity, error: 'Неверный слот' };
    if (part.only && part.only !== id) error = 'Только для ' + part.only.toUpperCase();
    load += part.load;
    capacity += partEffect(key, p ? rankOf(p, key) : 0).flat?.capacity || 0;
  }
  if (load > capacity) error = 'Перегрузка на ' + (load - capacity);
  return { load, capacity, error };
}
export function equipPart(p, kind, id, slot, key) {
  const unit = p.units[kind]?.[id];
  if (!unit || !owns(p, kind, id) || !Object.hasOwn(slots[kind], slot)) return false;
  const next = { ...unit.loadout };
  if (key === null) delete next[slot];
  else if (ownsPart(p, key) && parts[key]?.slot === slot) next[slot] = key;
  else return false;
  if (checkLoadout(kind, id, next, p).error) return false;
  unit.loadout = next;
  return true;
}

function baseStats(kind, u) {
  if (kind === 'drone') {
    const { defense, speed, autonomy, vision, cargo } = u;
    return {
      defense,
      speed,
      autonomy,
      vision,
      cargo,
      energy: 100,
      maneuver: 100,
      flightCost: 4,
      droneCost: 22,
      radius: 7,
      search: 1,
      repair: 1,
      support: 1,
      gather: 1,
      classEffect: 1,
      shield: 1,
      slow: 1,
      stability: 1,
    };
  }
  return {
    hp: u.hp,
    support: 1,
    gather: 1,
    repair: 1,
    speed: u.speed,
    defense: 0,
    vision: 100,
    energy: u.energy ?? 100,
    capacity: 100,
    stamina: u.stamina ?? 100,
    staminaRegen: 13,
    staminaCost: 32,
    regen: 19,
    abilityCost: 28,
    cooldown: 12,
    abilityEffect: 1,
    abilityDuration: 5,
    abilityRadius: 12,
    abilityDefense: u.id === 'atlas' ? 0.55 : 0.35,
    abilitySpeed: 1,
  };
}
export function rankOf(p, id) {
  return p.inventory.find((x) => x.itemId === id)?.upgradeRank ?? 0;
}
export function appearance(p, id, unit) {
  const loadout = { ...unit.loadout };
  const ranks = {};
  for (const [slot, key] of Object.entries(loadout)) ranks[slot] = rankOf(p, key);
  return {
    id,
    loadout,
    ranks,
    unlockedSkillIds: [...(unit.unlockedSkillIds ?? [])],
    mutationRank: unit.mutationRank ?? 0,
    mutationPath: unit.mutationPath ?? null,
  };
}
export function partEffect(id, rank = 0) {
  const item = parts[id],
    recipe = recipes[id];
  if (!rank || !recipe) return item;
  const type = item.flat?.[recipe.stat] !== undefined ? 'flat' : 'percent';
  return { ...item, [type]: { ...item[type], [recipe.stat]: item[type][recipe.stat] + recipe.step * rank } };
}
// Preview and deployment use one calculation. Never modify catalog values.
export function build(p, kind, id, unit = p.units[kind][id]) {
  const base = baseStats(
    kind,
    roster[kind].find((x) => x.id === id),
  );

  const effects = Object.values(unit.loadout).map((key) => partEffect(key, rankOf(p, key)));
  for (const t of technologies) if (t[kind] && p.technologies.includes(t.id)) effects.push(t[kind]);
  effects.push(...talentEffects(unit, kind, id));
  if (kind === 'drone') {
    const op = p.units.operator[p.operatorId];
    for (const { percent = {} } of [
      ...talentEffects(op, 'operator', p.operatorId),
      ...Object.values(op.loadout).map((k) => parts[k]),
    ]) {
      const link = {};
      for (const key of ['radius', 'search', 'repair', 'droneCost', 'support', 'gather'])
        if (percent[key]) link[key] = percent[key];
      effects.push({ percent: link });
    }
  }
  return { base, ...calculate(base, effects) };
}
