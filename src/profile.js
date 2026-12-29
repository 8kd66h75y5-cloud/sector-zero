import { levels } from './audio.js';
import { validChallenges } from './progression/challenges.js';
import { campaignState } from './game/campaign.js';
import { endings } from './game/nexus.js';
import { validLedger, initialLedger } from './progression/rewards.js';
import { sanitizeTalents } from './progression/talents.js';
import { validResearch, recipes } from './progression/technology.js';
import { operators, modules, variants } from './game/data.js';
import { parts, roster, checkLoadout, addPart, ownsPart } from './progression/catalog.js';

const KEY = 'sector-zero-reborn';
const PREVIEW = KEY + '-preview-07b';
const VERSION = 2;
function withWorkshop(p) {
  return {
    ...p,
    schemaVersion: VERSION,
    technologies: [],
    blueprints: [],
    workshop: { revision: 0, craft: 0, upgrade: 0, recycle: 0 },
  };
}
const sources = new WeakMap();
// Historical indices are a wire format, independent of future catalog order.
const legacyOperators = ['vanguard', 'spectre', 'warden', 'nomad'];
const legacyModules = ['ion', 'nova', 'frost', 'echo'];
const isRecord = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const counter = (x) => Number.isSafeInteger(x) && x >= 0;
export const profileLevel = (p) => Math.min(100, 1 + Math.floor(p.xp / 100));

function migrate(saved) {
  const p = {
    xp: 0,
    credits: 0,
    best: 0,
    games: 0,
    history: [],
    quality: 'auto',
    sound: true,
    ...saved,
    schemaVersion: VERSION,
    units: {},
    effects: true,
    unlocked: [...legacyOperators],
    droneIds: ['scout'],
    operatorId: legacyOperators[saved.operator ?? 0],
    moduleId: legacyModules[saved.module ?? 0],
    droneId: 'scout',
    inventory: [],
    materials: { scrap: 0, circuits: 0, polymer: 0, crystal: 0 },
    progress: { fieldRewards: 0 },
  };
  for (const [id, item] of Object.entries(parts)) if (item.price === 0) addPart(p, id);
  for (const [kind, entities] of Object.entries(roster)) {
    p.units[kind] = {};
    for (const { id } of entities) p.units[kind][id] = { xp: 0, loadout: {} };
  }
  return withWorkshop(p);
}

function addProgress(p) {
  for (const [kind, entities] of Object.entries(roster)) {
    for (const { id } of entities) {
      const units = p.units[kind];
      if (kind === 'operator' && !legacyOperators.includes(id)) units[id] ??= { xp: 0, loadout: {} };
      const u = units[id];
      u.unlockedSkillIds ??= [];
      u.mutationRank ??= 0;
      if (u.mutationPath === undefined) u.mutationPath = null;
    }
  }
  p.progress.ledger = initialLedger(p);
  return p;
}
function validUnit(u, kind, id) {
  if (!Array.isArray(u.unlockedSkillIds)) return false;
  const normalized = sanitizeTalents({ ...u }, kind, id);
  return (
    normalized.mutationRank === u.mutationRank &&
    normalized.mutationPath === u.mutationPath &&
    normalized.unlockedSkillIds.length === u.unlockedSkillIds.length
  );
}

function valid(p, old = false) {
  if (
    !validResearch(p) ||
    !['revision', 'craft', 'upgrade', 'recycle'].every((k) => counter(p.workshop?.[k]))
  )
    return false;
  if (!isRecord(p) || p.schemaVersion !== VERSION) return false;
  if (!['credits', 'xp', 'games', 'best'].every((k) => counter(p[k]))) return false;
  if (
    !Array.isArray(p.history) ||
    !p.history.every(
      (row) =>
        isRecord(row) &&
        ['wave', 'kills', 'time', 'reward', 'xp'].every((k) => !(k in row) || Number.isFinite(row[k])),
    )
  )
    return false;
  if (
    !['auto', 'low', 'ultra'].includes(p.quality) ||
    typeof p.sound !== 'boolean' ||
    typeof p.effects !== 'boolean'
  )
    return false;
  if (!['scrap', 'circuits', 'polymer', 'crystal'].every((k) => counter(p.materials?.[k]))) return false;
  if (!counter(p.progress?.fieldRewards) || !Array.isArray(p.inventory)) return false;
  if (!counter(p.progress.chapter07 ?? 0) || p.progress.chapter07 > 3) return false;
  if (
    !counter(p.progress.chapter12 ?? 0) ||
    p.progress.chapter12 > 3 ||
    (p.progress.chapter12 && p.progress.chapter07 !== 3)
  )
    return false;
  if (
    !counter(p.progress.chapter19 ?? 0) ||
    p.progress.chapter19 > 3 ||
    (p.progress.chapter19 && p.progress.chapter12 !== 3)
  )
    return false;
  if (
    !counter(p.progress.chapter03 ?? 0) ||
    p.progress.chapter03 > 3 ||
    (p.progress.chapter03 && p.progress.chapter19 !== 3)
  )
    return false;
  if (!validChallenges(p.progress.challenges)) return false;
  const final = p.progress.chapter00 ?? 0;
  if (!counter(final) || final > 3 || (final && p.progress.chapter03 !== 3)) return false;
  if (final === 3 ? !Object.hasOwn(endings, p.campaign?.ending) : p.campaign?.ending != null) return false;
  const remainder = p.progress.metalRemainder ?? 0;
  if (!counter(remainder) || remainder >= 100) return false;
  if (!counter(p.progress.supportClaims ?? 0) || !counter(p.progress.resources ?? 0)) return false;
  const ledger = p.progress.ledger;
  if (
    !validLedger(ledger) ||
    (ledger.tactical.opened && !ownsPart(p, 'vanguard-mk3')) ||
    ledger.anomaly.opened > 0 !== ownsPart(p, 'void')
  )
    return false;
  const archive = p.progress.archive;
  if (
    archive !== undefined &&
    (!isRecord(archive) ||
      Object.entries(archive).some(([id, n]) => !Object.hasOwn(variants, id) || !counter(n)))
  )
    return false;
  const ids = new Set();
  for (const item of p.inventory) {
    if (typeof item?.itemId !== 'string' || !Object.hasOwn(parts, item.itemId) || ids.has(item.itemId))
      return false;
    if (
      !counter(item.upgradeRank) ||
      item.upgradeRank > (!old && Object.hasOwn(recipes, item.itemId) ? 3 : 0) ||
      typeof item.locked !== 'boolean'
    )
      return false;
    const recipe = recipes[item.itemId];
    if (old && recipe && parts[item.itemId].price !== 0 && item.itemId !== 'scout-pack') return false;
    if (
      recipe?.craft &&
      parts[item.itemId].price !== 0 &&
      item.itemId !== 'scout-pack' &&
      !(item.itemId === 'vanguard-mk3' && ledger.tactical.opened) &&
      !p.blueprints.includes(item.itemId)
    )
      return false;
    ids.add(item.itemId);
  }
  if (
    Object.entries(parts).some(
      ([id, item]) => item.price === 0 && !ids.has(id) && (old || !p.blueprints.includes(id)),
    )
  )
    return false;
  if (!modules.some((m) => m.id === p.moduleId)) return false;
  for (const [kind, entities] of Object.entries(roster)) {
    const owned = kind === 'operator' ? p.unlocked : p.droneIds;
    if (
      !Array.isArray(owned) ||
      new Set(owned).size !== owned.length ||
      !owned.includes(p[kind + 'Id']) ||
      !owned.every((id) => entities.some((e) => e.id === id))
    )
      return false;
    const units = p.units?.[kind];
    if (!isRecord(units)) return false;
    for (const { id } of entities) {
      const u = units[id];
      if (
        !counter(u?.xp) ||
        !validUnit(u, kind, id) ||
        !isRecord(u.loadout) ||
        checkLoadout(kind, id, u.loadout, p).error
      )
        return false;
      if (!Object.values(u.loadout).every((key) => ids.has(key))) return false;
    }
  }
  if (!legacyOperators.every((id) => p.unlocked.includes(id)) || !p.droneIds.includes('scout')) return false;
  const earned = p.progress.fieldRewards > 0;
  if (earned !== p.droneIds.includes('bastion')) return false;
  if (earned && !ownsPart(p, 'scout-pack')) return false;
  if (!earned && ownsPart(p, 'aurora')) return false;
  if (!earned && ownsPart(p, 'scout-pack') && !p.blueprints.includes('scout-pack')) return false;
  return true;
}

export function readProfile(storage, preview = false) {
  const key = ['09exp', '09trial', '09maps', '095audio'].includes(preview)
    ? KEY + '-preview-' + preview
    : preview === '0900'
      ? KEY + '-preview-0900'
      : preview === '0903'
        ? KEY + '-preview-0903'
        : preview === '0919'
          ? KEY + '-preview-0919'
          : preview === '0912'
            ? KEY + '-preview-0912'
            : preview === '09'
              ? KEY + '-preview-09'
              : preview === '08b'
                ? KEY + '-preview-08b'
                : preview === '06b'
                  ? KEY + '-preview-06b'
                  : preview === '08a'
                    ? KEY + '-preview-08a'
                    : preview === '07a'
                      ? KEY + '-preview-07a'
                      : preview
                        ? PREVIEW
                        : KEY;
  let raw = null,
    profile,
    legacy = false,
    previous = false,
    upgrading = false,
    blocked = false;
  try {
    const store = storage ?? localStorage;
    raw = store.getItem(key) ?? null;
    const seed =
      preview && raw === null
        ? ((preview === '095audio' ? store.getItem(KEY + '-preview-09maps') : null) ??
          (['09maps', '095audio'].includes(preview) ? store.getItem(KEY + '-preview-09trial') : null) ??
          (['095audio', '09maps', '09trial'].includes(preview)
            ? store.getItem(KEY + '-preview-09exp')
            : null) ??
          (['095audio', '09maps', '09exp', '09trial'].includes(preview)
            ? store.getItem(KEY + '-preview-0900')
            : null) ??
          (['095audio', '09maps', '09trial', '09exp', '0900'].includes(preview)
            ? ['0903', '0919', '0912', '09']
                .map((id) => store.getItem(KEY + '-preview-' + id))
                .find((v) => v != null)
            : preview === '0903'
              ? ['0919', '0912', '09']
                  .map((id) => store.getItem(KEY + '-preview-' + id))
                  .find((v) => v != null)
              : preview === '0919'
                ? (store.getItem(KEY + '-preview-0912') ?? store.getItem(KEY + '-preview-09'))
                : preview === '0912'
                  ? store.getItem(KEY + '-preview-09')
                  : null) ??
          store.getItem(KEY) ??
          null)
        : raw;
    const saved = seed === null ? {} : JSON.parse(seed);
    if (!isRecord(saved)) throw Error('profile');
    legacy = saved.schemaVersion === undefined;
    if (
      legacy &&
      ['units', 'inventory', 'progress', 'materials', 'droneId', 'operatorId'].some((k) => k in saved)
    )
      throw Error('schema');
    previous = saved.schemaVersion === 1;
    if ((legacy || previous) && ['workshop', 'technologies', 'blueprints'].some((k) => k in saved))
      throw Error('schema');
    profile = legacy ? migrate(saved) : previous ? withWorkshop(saved) : saved;
    upgrading = !Object.hasOwn(profile.progress, 'ledger');
    if (upgrading) addProgress(profile);
    for (const [kind, ids] of Object.entries({
      operator: ['phoenix', 'sentinel'],
      drone: ['medic', 'harvester'],
    })) {
      for (const id of ids)
        profile.units[kind][id] ??= {
          xp: 0,
          loadout: {},
          mutationRank: 0,
          mutationPath: null,
          unlockedSkillIds: [],
        };
    }
    if (!valid(profile, previous)) throw Error('schema');
    profile.volume = levels(profile.volume);
    profile.campaign = campaignState(profile);
    // Keep an isolated copy even if the first preview visit ends without a game.
    if (preview && raw === null) {
      try {
        raw = JSON.stringify(profile);
        store.setItem(key, raw);
      } catch {
        // A full store must not prevent playing the imported profile in memory.
        blocked = true;
      }
    }
  } catch {
    blocked = true;
    profile = addProgress(migrate({}));
    profile.volume = levels();
  }
  profile.operator = operators.findIndex((x) => x.id === profile.operatorId);
  profile.module = modules.findIndex((x) => x.id === profile.moduleId);
  sources.set(profile, {
    key,
    raw,
    blocked,
    backup:
      raw !== null && !preview && (legacy || previous || upgrading)
        ? legacy
          ? '.backup-v05'
          : previous
            ? '.backup-v06a'
            : '.backup-v08a'
        : null,
  });
  return profile;
}
export function readOnly(profile) {
  return sources.get(profile)?.blocked === true;
}
export function saveProfile(profile, storage) {
  const source = sources.get(profile);
  if (!source || source.blocked) return false;
  try {
    const store = storage ?? localStorage;
    if ((store.getItem(source.key) ?? null) !== source.raw || !valid(profile)) {
      source.blocked = true;
      return false;
    }
    const next = JSON.stringify(profile);
    if (source.backup) {
      const backup = source.key + source.backup;
      if (store.getItem(backup) == null) store.setItem(backup, source.raw);
      if (store.getItem(backup) !== source.raw) return false;
    }
    store.setItem(source.key, next);
    source.raw = next;
    source.backup = null;
    return true;
  } catch {
    return false;
  }
}
