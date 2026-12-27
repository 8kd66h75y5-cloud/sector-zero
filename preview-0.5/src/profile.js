import { clamp } from './math.js';
import { operators, modules } from './game/data.js';
const KEY = 'sector-zero-reborn-preview-05';
const STABLE_KEY = 'sector-zero-reborn';
export function readProfile(storage) {
  let profile = {
    xp: 0,
    credits: 0,
    best: 0,
    games: 0,
    history: [],
    operator: 0,
    module: 0,
    quality: 'auto',
    sound: true,
  };
  try {
    Object.assign(profile, JSON.parse((storage ?? localStorage).getItem(KEY) ?? (storage ?? localStorage).getItem(STABLE_KEY) ?? '{}'));
  } catch (_) {}
  if (!Array.isArray(profile.history)) profile.history = [];
  profile.history = profile.history.filter((v) => v && typeof v === 'object');
  for (const k of ['xp', 'credits', 'best', 'games']) if (!Number.isFinite(profile[k])) profile[k] = 0;
  profile.operator = clamp(Number(profile.operator) || 0, 0, operators.length - 1) | 0;
  profile.module = clamp(Number(profile.module) || 0, 0, modules.length - 1) | 0;
  return profile;
}
export function saveProfile(profile, storage) {
  try {
    (storage ?? localStorage).setItem(KEY, JSON.stringify(profile));
  } catch {
    /* Safari may deny persistence. The current session can still use the in-memory profile. */
  }
}
