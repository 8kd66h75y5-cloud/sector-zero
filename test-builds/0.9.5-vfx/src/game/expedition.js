import { dist } from '../math.js';
import { sites } from './sector.js';

import { lab, radio, logs } from './underground.js';
import { routes as forest } from './forest.js';
import { routes as summit } from './observatory.js';
import { routes as nexus } from './nexus.js';
const terminal = { x: 0, z: -16, name: 'Связной терминал' };
export const routes = {
  '07': { terminal, sites },
  12: { terminal: lab, sites: [...logs, radio] },
  19: { terminal: forest.horizon[0], sites: [forest.horizon[1], ...forest.memory] },
  '03': { terminal: summit.above[0], sites: [...summit.above.slice(1), summit.chart[0], summit.chart[2]] },
  '00': { terminal: nexus.return[2], sites: [...nexus.return.slice(0, 2), ...nexus.symbiosis.slice(0, 2)] },
};
export const expeditionId = (sector) => (sector === '07' ? 'expedition' : 'expedition-' + sector);
const sectors = new Map(Object.keys(routes).map((s) => [expeditionId(s), s]));
export const expeditionSector = (id) => sectors.get(id);
const base = { x: 0, z: 5, name: 'Возврат в штаб' };
export const caches = [{ scrap: 6 }, { circuits: 4 }, { scrap: 4, circuits: 2 }, { polymer: 3 }];
const labels = { scrap: 'металлолом', circuits: 'схемы', polymer: 'полимер' };
export function contents(i) {
  return Object.entries(caches[i])
    .map(([k, n]) => labels[k] + ' ×' + n)
    .join(' · ');
}
export function cargo(mask) {
  const loot = { scrap: 0, circuits: 0, polymer: 0, crystal: 0 };
  caches.forEach((items, i) => {
    if (mask & (1 << i)) for (const [k, n] of Object.entries(items)) loot[k] += n;
  });
  return loot;
}
export function destination(r) {
  const { terminal, sites } = routes[r.sector];
  if (!r.stage) return terminal;
  if (r.surveyed) return base;
  return sites.reduce((a, b) => (dist(r, a) <= dist(r, b) ? a : b));
}
export function explore(r) {
  const { terminal, sites } = routes[r.sector];
  if (!r.stage && dist(r, terminal) < 1.55) {
    r.stage = 1;
    r.notice = 'Связь установлена';
  }
  for (let i = 0; i < sites.length; i++) {
    if (r.surveyed & (1 << i) || dist(r, sites[i]) >= 1.55) continue;
    r.surveyed |= 1 << i;
    r.notice = contents(i);
  }
  if (r.stage && r.surveyed && dist(r, base) < 1.55) {
    r.phase = 'done';
    r.result = true;
  }
}
