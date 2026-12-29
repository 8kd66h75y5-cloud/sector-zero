import { dist } from '../math.js';
export const forest = [
  { id: 'horizon', name: 'Зелёный горизонт', goal: 'Обследуй павильон и найди научный журнал.' },
  { id: 'memory', name: 'Осколки памяти', goal: 'Собери данные ATLAS, ECHO и CHIMERA.' },
  { id: 'circuit', name: 'Живой контур', goal: 'Включи три контура и останови Хранителя.' },
];
export const structures = [
  [-13, -16, 10, 5, 5],
  [13, 15, 8, 5, 5],
  [20, -10, 5, 9, 4],
  [-20, 12, 6, 6, 4],
  ...[-1, 1].flatMap((a) =>
    [-1, 1].flatMap((b) => [
      [a * 29, b * 30, 5, 5, 7],
      [a * 8, b * 28, 4, 4, 6],
      [a * 32, b * 8, 4, 4, 5],
    ]),
  ),
].map(([x, z, w, d, h]) => ({ x, z, w, d, h }));
const pin = (x, z, name) => ({ x, z, name });
export const routes = {
  horizon: [pin(-13, -12, 'Павильон'), pin(-24, -22, 'Научный журнал')],
  memory: [pin(14, -16, 'ATLAS'), pin(24, 12, 'ECHO'), pin(-12, 19, 'CHIMERA')],
  circuit: [pin(-8, 4, 'Контур I'), pin(0, -10, 'Контур II'), pin(9, 4, 'Контур III')],
};
export function target19(r) {
  return routes[r.mode][r.stage];
}
export function advance19(r) {
  const p = target19(r);
  if (p && dist(r, p) < 1.65) {
    r.stage++;
    r.notice = p.name + (r.mode === 'circuit' ? ' · стабилизирован' : ' · запись получена');
  }
  if (!target19(r) && (r.mode !== 'circuit' || r.encounters?.crystal_keeper > 0)) {
    r.phase = 'done';
    r.result = true;
  }
  return true;
}
export function shields(r, dt) {
  for (const e of r.enemies) {
    if (e.kind === 'crystal' || e.kind === 'conductor') {
      e.cycle = ((e.cycle ?? 0) + dt) % 10;
      e.fieldTime = Math.max(0, 4 - e.cycle);
    }
  }
  for (const e of r.enemies) {
    e.guarded = r.enemies.some((a) => a !== e && a.kind === 'conductor' && a.fieldTime > 0 && dist(e, a) < 5);
  }
}

export function researchNotes(completed = 0) {
  const notes = [];
  if (completed >= 1)
    notes.push(
      'Научный журнал · Три оператора сохранили сознание после резонанса. Их записи разнесены по полевым терминалам.',
    );
  if (completed >= 2)
    notes.push(
      'ATLAS · Кристаллический покров ослабляет воздействие поля.',
      'ECHO · Резонанс помогает обнаруживать ресурсы и препятствия.',
      'CHIMERA · Симбиоз позволяет преобразовать энергию в восстановление.',
    );
  if (completed >= 3)
    notes.push('ATLAS, ECHO и CHIMERA — не случайность. Они стали ключом к пониманию поля.');
  return notes;
}
