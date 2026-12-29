import { dist } from '../math.js';
export const finale = [
  { id: 'return', name: 'Возвращение', goal: 'Запусти два шлюза и подойди к центральному терминалу.' },
  { id: 'symbiosis', name: 'Симбиоз', goal: 'Стабилизируй три контура CHIMERA.' },
  { id: 'dawn', name: 'Новый рассвет', goal: 'Согласуй контуры, останови Ядро ZERO и выбери режим.' },
];
export const endings = {
  isolate: {
    name: 'Изоляция',
    text: 'Источник переходит в безопасный режим. Станции постепенно возвращаются в сеть.',
  },
  restore: { name: 'Восстановление', text: 'Поле стабилизируется и помогает восстановить станции.' },
};
export const pylons = [];
for (const radius of [16, 31])
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * Math.PI) / 6;
    pylons.push({ x: Math.cos(a) * radius, z: Math.sin(a) * radius, w: 4, d: 4, h: 6 });
  }
const pin = (x, z, name) => ({ x, z, name });
export const routes = {
  return: [pin(-21, 0, 'Западный шлюз'), pin(0, -21, 'Северный шлюз'), pin(0, -4, 'Терминал')],
  symbiosis: [pin(-11, 0, 'ATLAS'), pin(11, 0, 'ECHO'), pin(0, 11, 'CHIMERA')],
  dawn: [pin(0, -9, 'Связь'), pin(9, 0, 'Поле'), pin(-9, 0, 'Источник')],
};
export function updateNexus(r) {
  for (const e of r.enemies) {
    const phase = (r.time + e.offset) % 8;
    e.echoes = e.kind === 'mirage' && phase < 3;
    e.barrier = e.kind === 'zero' && phase < 4;
  }
}
export function advance00(r) {
  const route = routes[r.mode],
    target = route[r.stage];
  if (target && dist(r, target) < 1.6) {
    r.stage++;
    r.notice = target.name + ' · синхронизация завершена';
  }
  if (r.stage === route.length) {
    if (r.mode === 'dawn') {
      if (r.encounters?.zero_core > 0) r.phase = 'choice';
    } else {
      r.phase = 'done';
      r.result = true;
    }
  }
  return true;
}
export function chooseEnding(r, id) {
  if (r?.phase !== 'choice' || r.mode !== 'dawn' || !Object.hasOwn(endings, id)) return false;
  r.ending = id;
  r.phase = 'done';
  r.result = true;
  return true;
}
