import { sites } from './sector.js';
import { dist } from '../math.js';

export const chapter = [
  { id: 'signal', name: 'Пробуждение', goal: 'Выйди на связь у терминала в литейном цехе.' },
  { id: 'power', name: 'Резервное питание', goal: 'Включи насосную и доставь резервный заряд к реактору.' },
  { id: 'frontier', name: 'Последний рубеж', goal: 'Удержи поле пять волн и останови Стража станции.' },
];
export const mission = (mode) => chapter.find((m) => m.id === mode);
export function available(p, mode) {
  const index = chapter.findIndex((m) => m.id === mode);
  return index >= 0 && index <= (p.progress.chapter07 ?? 0);
}
export function objective(r) {
  if (r.mode === 'signal') return sites[0];
  if (r.mode === 'power') return r.reserve ? { x: 0, z: 0, name: 'Реактор' } : sites[1];
}
export function advanceStory(r) {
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
  const index = chapter.findIndex((m) => m.id === r.mode);
  if (index < 0 || index !== (p.progress.chapter07 ?? 0) || r.phase !== 'done' || !r.result) return 0;
  p.progress.chapter07 = index + 1;
  return index === 2 ? 120 : 0;
}
