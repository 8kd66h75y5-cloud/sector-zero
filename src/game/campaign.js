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
export const mission = (mode) => [...chapter, ...underground, ...forest].find((m) => m.id === mode);
export function available(p, mode) {
  const index19 = forest.findIndex((m) => m.id === mode);
  if (index19 >= 0) return p.progress.chapter12 === 3 && index19 <= (p.progress.chapter19 ?? 0);
  const sub = underground.findIndex((m) => m.id === mode);
  if (sub >= 0) return p.progress.chapter07 === 3 && sub <= (p.progress.chapter12 ?? 0);
  const index = chapter.findIndex((m) => m.id === mode);
  return index >= 0 && index <= (p.progress.chapter07 ?? 0);
}
export function objective(r) {
  if (r.sector === '19') return target19(r);
  if (r.sector === '12') return target12(r);
  if (r.mode === 'signal') return sites[0];
  if (r.mode === 'power') return r.reserve ? { x: 0, z: 0, name: 'Реактор' } : sites[1];
}
export function advanceStory(r) {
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
  if (r.sector === '19') {
    const i = forest.findIndex((m) => m.id === r.mode);
    if (!available(p, r.mode) || i !== (p.progress.chapter19 ?? 0) || r.phase !== 'done' || !r.result)
      return 0;
    p.progress.chapter19 = i + 1;
    return i === 2 ? 240 : 0;
  }
  if (r.sector === '12') {
    const i = underground.findIndex((m) => m.id === r.mode);
    if (!available(p, r.mode) || i !== (p.progress.chapter12 ?? 0) || r.phase !== 'done' || !r.result)
      return 0;
    p.progress.chapter12 = i + 1;
    return i === 2 ? 180 : 0;
  }
  const index = chapter.findIndex((m) => m.id === r.mode);
  if (index < 0 || index !== (p.progress.chapter07 ?? 0) || r.phase !== 'done' || !r.result) return 0;
  p.progress.chapter07 = index + 1;
  return index === 2 ? 120 : 0;
}
