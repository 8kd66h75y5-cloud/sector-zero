import { dist } from '../math.js';
export const observatory = [
  { id: 'above', name: 'Выше тумана', goal: 'Восстанови три антенны на обзорной террасе.' },
  { id: 'chart', name: 'Карта разломов', goal: 'Соедини три сигнала в архивном зале.' },
  { id: 'zero', name: 'Частота ноль', goal: 'Повтори код купола и останови Орбитальный резонанс.' },
];
export const buildings = [
  [-18, -14, 2, 14, 5],
  [-10, -21, 14, 2, 5],
  [-3, -16, 2, 8, 5],
  [18, 13, 9, 6, 6],
  [-19, 15, 7, 5, 5],
  [23, -21, 5, 5, 5],
  ...[-1, 1].flatMap((a) =>
    [-1, 1].flatMap((b) => [
      [32 * a, 10 * b, 4, 8, 5],
      [9 * a, 31 * b, 8, 4, 4],
    ]),
  ),
].map(([x, z, w, d, h]) => ({ x, z, w, d, h }));
const point = (x, z, name) => ({ x, z, name });
export const routes = {
  above: [point(11, -8, 'Антенна I'), point(27, -5, 'Антенна II'), point(26, 18, 'Антенна III')],
  chart: [point(-14, -10, 'Архив I'), point(-14, -17, 'Архив II'), point(-7, -17, 'Архив III')],
  zero: [point(8, 0, '◆'), point(-8, 0, '▲'), point(0, -8, '●')],
};
export function target03(r) {
  return routes[r.mode][r.stage];
}
export function advance03(r) {
  const target = target03(r);
  if (r.mode === 'zero' && target) {
    const contact = routes.zero.find((p) => dist(r, p) < 1.6);
    if (contact && contact !== target && contact !== r.lastSignal)
      r.notice = 'Код купола · нужен ' + target.name;
    r.lastSignal = contact;
  }
  if (target && dist(r, target) < 1.6) {
    r.stage++;
    r.notice =
      r.mode === 'zero'
        ? r.stage === 3
          ? 'Источник · SECTOR ZERO'
          : 'Частота принята'
        : target.name + ' · связь есть';
  }
  if (!target03(r) && (r.mode !== 'zero' || r.encounters?.orbital_resonance > 0)) {
    r.phase = 'done';
    r.result = true;
  }
  return true;
}
export function localFields(r) {
  r.chilled = false;
  r.pulsing = false;
  for (const e of r.enemies) {
    if (e.kind === 'frost') e.radius = 4;
    else if (e.kind === 'pulsar') e.radius = 2.8 + 1.6 * Math.sin(r.time * 1.6 + e.offset);
    else continue;
    if (dist(e, r) > e.radius) continue;
    if (e.kind === 'frost') r.chilled = true;
    else r.pulsing = true;
  }
}
