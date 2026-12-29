import { addPart, ownsPart } from './catalog.js';

export const boxes = [
  ['field', 'Полевой', 5, 'scout-pack', 'Scout pack', 100, 10],
  ['tactical', 'Тактический', 10, 'vanguard-mk3', 'Vanguard MK3', 200, 20],
  ['relic', 'Реликтовый', 15, 'aurora', 'Aurora Core', 300, 30],
  ['anomaly', 'Аномальный', 20, 'void', 'Void Core', 500, 50],
];
const periods = { daily: ['login', 'operation', 'materials', 'repair'], weekly: ['operations'] };
const calendarDay = (now) => Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
function refresh(state, now) {
  const day = Math.max(calendarDay(now), state.daily?.key ?? 0);
  for (const [group, key] of [
    ['daily', day],
    ['weekly', Math.floor((day + 3) / 7)],
  ]) {
    if (state[group]?.key !== key)
      state[group] = { key, claimed: [], completed: 0, materials: 0, repaired: false };
  }
  return state;
}
export function initialLedger(p, now = new Date()) {
  const best = Math.max(
    0,
    ...p.history.map((row) => (Number.isSafeInteger(row?.clearedWave) ? row.clearedWave : 0)),
  );
  return refresh(
    {
      best,
      tactical: { earned: 0, opened: 0 },
      anomaly: { earned: 0, opened: 0 },
      reactor: false,
      cell: false,
    },
    now,
  );
}
const count = (n) => Number.isSafeInteger(n) && n >= 0;
export function validLedger(s) {
  if (!count(s?.best) || typeof s.cell !== 'boolean' || typeof s.reactor !== 'boolean') return false;
  for (const id of ['tactical', 'anomaly']) {
    const b = s[id];
    if (
      !count(b?.earned) ||
      !count(b.opened) ||
      b.opened > b.earned ||
      (b.earned && s.best < (id === 'tactical' ? 10 : 20))
    )
      return false;
  }
  for (const [name, ids] of Object.entries(periods)) {
    const q = s[name];
    if (
      !count(q?.key) ||
      !count(q.completed) ||
      q.completed > (name === 'daily' ? 1 : 3) ||
      q.materials > 20 ||
      !count(q.materials) ||
      typeof q.repaired !== 'boolean' ||
      !Array.isArray(q.claimed) ||
      !q.claimed.every((x) => ids.includes(x)) ||
      new Set(q.claimed).size !== q.claimed.length
    )
      return false;
  }
  return true;
}
export function onOperation(p, r, bonus, now = new Date()) {
  const state = refresh(p.progress.ledger, now);
  const { daily, weekly } = state;
  if (r.phase === 'done') {
    daily.completed = 1;
    weekly.completed = Math.min(3, weekly.completed + 1);
  }
  daily.repaired ||= r.repaired === true;
  p.progress.resources =
    (p.progress.resources ?? 0) + Object.values(bonus.collected).reduce((a, b) => a + b, 0);
  daily.materials = Math.min(20, daily.materials + Object.values(bonus.collected).reduce((a, b) => a + b, 0));
  state.best = Math.max(state.best, r.clearedWave);
  state.reactor ||= r.time > 0;
  state.cell ||= r.cellsCollected > 0;
  const earned = [];
  for (const [id, name, wave] of boxes)
    if (r.clearedWave >= wave) {
      if (state[id]) state[id].earned++;
      earned.push(name);
    }
  return earned;
}
export function archiveCount(p) {
  const s = p.progress.ledger;
  return Object.keys(p.progress.archive ?? {}).length + Number(s.reactor) + Number(s.cell);
}
function offers(p, now) {
  const state = refresh(p.progress.ledger, now);
  const { daily, weekly } = state;
  const rows = [];
  function quest(group, id, name, value, target, cr, metal = 0, xp = 0) {
    const q = state[group],
      claimed = q.claimed.includes(id);
    rows.push({
      group,
      name,
      value,
      target,
      claimed,
      ready: !claimed && value >= target,
      token: group + '-' + id + '-' + q.key,
      reward: cr + ' CR' + (metal ? ' + ' + metal + ' металлолома' : '') + (xp ? ' + ' + xp + ' XP' : ''),
      grant() {
        q.claimed.push(id);
        if (id === 'repair') p.progress.supportClaims = (p.progress.supportClaims ?? 0) + 1;
        p.credits += cr;
        p.materials.scrap += metal;
        p.xp += xp;
      },
    });
  }
  quest('daily', 'login', 'Вход в игру', 1, 1, 20);
  quest('daily', 'operation', 'Завершить операцию', daily.completed, 1, 60);
  quest('daily', 'materials', 'Собрать материалы', daily.materials, 20, 30, 5);
  quest('daily', 'repair', 'Отремонтировать реактор', Number(daily.repaired), 1, 40);
  quest('weekly', 'operations', 'Завершить операции', weekly.completed, 3, 250, 0, 50);
  for (const [id, name, count, target, owned] of [
    ['phoenix', 'Уровень профиля', 1 + Math.floor(p.xp / 100), 12, p.unlocked],
    ['sentinel', 'Завершить операции', p.games, 3, p.unlocked],
    ['medic', 'Получить награду за ремонт', p.progress.supportClaims ?? 0, 3, p.droneIds],
    ['harvester', 'Собрать материалы', p.progress.resources ?? 0, 100, p.droneIds],
  ]) {
    const claimed = owned.includes(id);
    rows.push({
      group: 'permanent',
      token: 'unlock-' + id,
      name,
      value: Math.min(count, target),
      target,
      claimed,
      ready: !claimed && count >= target,
      reward: id.toUpperCase(),
      grant() {
        owned.push(id);
      },
    });
  }
  for (const [id, target] of [
    ['atlas', 10],
    ['echo', 6],
    ['chimera', 20],
  ]) {
    const value = Math.min(target, id === 'echo' ? archiveCount(p) : state.best);
    const claimed = p.unlocked.includes(id);
    rows.push({
      group: 'permanent',
      token: 'unlock-' + id,
      name: id === 'echo' ? 'Записи архива' : 'Пройти волну ' + target,
      value,
      target,
      claimed,
      ready: !claimed && value >= target,
      reward: 'Оператор ' + id.toUpperCase(),
      grant() {
        p.unlocked.push(id);
      },
    });
  }
  for (const [id, name, wave, item, label, credits, repeat] of boxes) {
    const box = state[id];
    const pending = box ? box.earned - box.opened : 0;
    const first = box ? box.opened === 0 : id === 'field' ? !p.progress.fieldRewards : !ownsPart(p, item);
    rows.push({
      group: 'box',
      name: name + ' · волна ' + wave,
      auto: !box,
      pending,
      token: id + '-' + (box?.opened ?? 0),
      ready: pending > 0,
      reward: (first ? label + ' + ' + credits + ' CR · повторно ' : '') + repeat + ' металлолома',
      grant() {
        box.opened++;
        if (first) {
          addPart(p, item);
          p.credits += credits;
        } else p.materials.scrap += repeat;
      },
    });
  }
  return rows;
}
export function rewardRows(p, now = new Date()) {
  return offers(p, now).map(({ grant, ...row }) => row);
}
export function claim(p, token, now = new Date()) {
  const row = offers(p, now).find((x) => x.token === token);
  if (!row?.ready) return false;
  row.grant();
  return true;
}
