export const challenges = {
  explorer: {
    name: 'Исследователь',
    goal: 'В одной экспедиции любого открытого сектора собери три разных тайника и доставь груз в штаб.',
    mode: 'expedition',
  },
  craft: { name: 'Мастерская', goal: 'Создай деталь по изученному чертежу в мастерской.' },
  signal: {
    name: 'Стабильный сигнал',
    goal: 'Заверши задание станции 1.1 «Пробуждение» у терминала литейного цеха.',
    mode: 'signal',
  },
};
const ids = Object.keys(challenges);
export function validChallenges(s) {
  return (
    s === undefined ||
    (s !== null &&
      (s.active === null || ids.includes(s.active)) &&
      ids.every((id) => Number.isSafeInteger(s[id]) && s[id] >= 0))
  );
}
export function unlocked(p) {
  return !!(
    p.progress.challenges ||
    p.progress.chapter07 ||
    p.history.some((row) => row.win === true || row.clearedWave > 0)
  );
}
function state(p) {
  return (p.progress.challenges ??= { active: null, explorer: 0, craft: 0, signal: 0 });
}
export function selectChallenge(p, id) {
  if (!unlocked(p) || (id !== null && !ids.includes(id))) return false;
  const s = state(p);
  if (s.active === id) return false;
  s.active = id;
  return true;
}
export function prize(count) {
  return count ? { material: 'scrap', label: '1 металлолом' } : { material: 'crystal', label: '1 кристалл' };
}
export function award(p, id) {
  const s = p.progress.challenges;
  if (!s || s.active !== id) return;
  const result = { id, ...prize(s[id]) };
  p.materials[result.material]++;
  s[id]++;
  s.active = null;
  return result;
}
export function finishChallenge(p, r, win, bonus) {
  if (r.phase !== 'done' || r.free) return;
  state(p);
  if (!win || !r.result) return;
  const id = p.progress.challenges.active;
  if (!id || challenges[id].mode !== r.mode) return;
  if (id === 'explorer' && [1, 2, 4, 8].filter((bit) => bit & r.surveyed).length < 3) return;
  const result = award(p, id);
  bonus.challenge = result;
  bonus.collected[result.material]++;
}
