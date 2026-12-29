import { observatory, target03, advance03 } from './observatory.js';
import { forest, target19, advance19 } from './forest.js';
export { forest };
import { underground, target12, advance12 } from './underground.js';
export { underground };
import { sites } from './sector.js';
import { dist } from '../math.js';

export const chapter = [
  { id: 'signal', name: 'Пробуждение', goal: 'Выйди на связь у терминала в литейном цехе.' },
  { id: 'power', name: 'Резервное питание', goal: 'Включи насосную и доставь резервный заряд к реактору.' },
  { id: 'frontier', name: 'Последний рубеж', goal: 'Удержи поле пять волн и останови Стража станции.' },
];
export const chapters = [
  { sector: '07', title: 'Последний сигнал', missions: chapter, reward: 120 },
  { sector: '12', title: 'Под поверхностью', missions: underground, reward: 180 },
  { sector: '19', title: 'Зона тишины', missions: forest, reward: 240 },
  { sector: '03', title: 'Граница облаков', missions: observatory, reward: 320 },
];
const all = new Map();
chapters.forEach(({ missions, sector, reward }, number) =>
  missions.forEach((m, index) => all.set(m.id, { ...m, sector, index, number, reward })),
);
export const mission = (mode) => all.get(mode);
export function available(p, mode) {
  const m = mission(mode);
  if (!m) return false;
  const previous = chapters[m.number - 1];
  return (
    (!previous || p.progress['chapter' + previous.sector] === previous.missions.length) &&
    m.index <= (p.progress['chapter' + m.sector] ?? 0)
  );
}
export function objective(r) {
  if (r.sector === '03') return target03(r);
  if (r.sector === '19') return target19(r);
  if (r.sector === '12') return target12(r);
  if (r.mode === 'signal') return sites[0];
  if (r.mode === 'power') return r.reserve ? { x: 0, z: 0, name: 'Реактор' } : sites[1];
}
export function advanceStory(r) {
  if (r.sector === '03') return advance03(r);
  if (r.sector === '19') return advance19(r);
  if (r.sector === '12') return advance12(r);
  const target = objective(r);
  if (!target) return false;
  if (dist(r, target) < (r.reserve ? 3 : 1.55)) {
    if (r.mode === 'power' && !r.reserve) {
      r.reserve = true;
      r.notice = 'Питание подключено · вернись к реактору';
    } else {
      r.phase = 'done';
      r.result = true;
    }
  }
  return true;
}
export function finishStory(p, r) {
  const m = mission(r.mode);
  if (!m || !available(p, r.mode) || r.phase !== 'done' || !r.result) return 0;
  const key = 'chapter' + m.sector;
  if ((p.progress[key] ?? 0) !== m.index) return 0;
  p.progress[key] = m.index + 1;
  return p.progress[key] === chapters[m.number].missions.length ? m.reward : 0;
}
