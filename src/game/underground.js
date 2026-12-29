import { dist } from '../math.js';
export const underground = [
  { id: 'tunnels', name: 'Тишина в тоннелях', goal: 'Включи свет и собери три архивные записи.' },
  { id: 'transmitter', name: 'Протокол ECHO', goal: 'Запусти сканер в лаборатории и найди передатчик.' },
  { id: 'depth', name: 'Глубина', goal: 'Подключи узел и повтори последовательность символов.' },
];
export const walls = [];
for (const i of [-1, 1])
  for (const j of [-1, 1]) {
    for (const [x, z, w, d] of [
      [11, 10, 3, 11],
      [23, 15, 12, 3],
      [29, 7, 3, 7],
      [9, 27, 13, 3],
      [27, 30, 3, 10],
      [36, 21, 4, 4],
    ])
      walls.push({ x: i * x, z: j * z, w, d, h: 5 });
  }
const point = (x, z, name) => ({ x, z, name });
export const panel = point(0, 12, 'Освещение'),
  lab = point(20, 6, 'Сканер'),
  radio = point(-20, -8, 'Передатчик'),
  node = point(0, -8, 'Узел');
export const logs = [point(-20, 7, 'Архив I'), point(-19, -20, 'Архив II'), point(18, -22, 'Архив III')];
export const terminals = [point(-7, 0, '▲'), point(7, 0, '●'), point(0, 8, '◆')];
export const sequence = [1, 0, 2];
export const notes = [
  'Сеть · Свет отключился одновременно на всех уровнях.',
  'Лаборатория · Передатчик продолжает принимать сигнал.',
  'Архив · В журнале ECHO сохранились голоса операторов.',
];
export function target12(r) {
  if (r.mode === 'tunnels') return r.stage ? logs[r.stage - 1] : panel;
  if (r.mode === 'transmitter') return !r.stage ? lab : r.labRange >= dist(lab, radio) ? radio : null;
  if (!r.stage) return node;
}
export function fields(r, dt) {
  if (r.mode === 'transmitter' && r.stage === 1) r.labRange = Math.min(60, r.labRange + dt * 24);
  for (const f of r.fields) f.life -= dt;
  r.fields = r.fields.filter((f) => f.life > 0);
  for (const e of r.enemies)
    if (e.kind === 'rift' && dist(e, r) < 7 && (e.cool = (e.cool ?? 0) - dt) <= 0) {
      r.fields.push({ x: e.x, z: e.z, life: 3 });
      e.cool = 7;
    }
  r.inField = r.fields.some((f) => dist(r, f) < 3);
}
export function advance12(r) {
  const near = (p) => dist(r, p) < 1.65;
  const target = target12(r);
  if (target && near(target)) {
    r.stage++;
    if (r.mode === 'transmitter' && r.stage === 1) {
      r.notice = 'Сканирование комплекса';
      r.labRange = 0;
    }
    if (r.mode === 'tunnels') r.notice = r.stage === 1 ? 'Освещение восстановлено' : notes[r.stage - 2];
    if (r.mode === 'depth') r.notice = 'Частота · ● ▲ ◆';
  } else if (r.mode === 'depth' && r.stage > 0 && r.stage < 4) {
    const i = terminals.findIndex(near);
    if (i >= 0 && i !== r.lastPad) {
      if (i === sequence[r.stage - 1]) {
        r.stage++;
        r.notice = 'Частота принята';
      } else r.notice = 'Несовпадение · нужен ' + terminals[sequence[r.stage - 1]].name;
    }
    r.lastPad = i;
  }
  if (r.stage === (r.mode === 'transmitter' ? 2 : 4) && (r.mode !== 'depth' || r.encounters?.resonator > 0)) {
    r.phase = 'done';
    r.result = true;
  }
  return true;
}
