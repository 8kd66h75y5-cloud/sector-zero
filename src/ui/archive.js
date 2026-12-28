import { variants } from '../game/data.js';

// Only types actually present in Sector 07. The legacy boss is a separate entry.
const records = {
  walker: ['Ходок', 'Движется к реактору. Перехвати на открытой площадке.'],
  runner: ['Бегун', 'Быстро сокращает дистанцию. Следи за флангами.'],
  heavy: ['Громила', 'Медленный, но прочный. Не дай ему добраться до реактора.'],
  boss: ['Титан', 'Босс каждой пятой волны. Особенно опасен у реактора.'],
};
export function archive(profile, selected, button) {
  const studied = profile.progress.archive ?? {};
  const ids = Object.keys(records);
  const known = ids.filter((id) => Object.hasOwn(studied, id));
  const active = ids.includes(selected) ? selected : known[0] ?? ids[0];
  const unlocked = known.includes(active);
  const list = ids.map((id, i) => button('record', id,
    `<b>${known.includes(id) ? records[id][0] : 'Неизвестный'}</b><small>07 / 0${i + 1}</small>`,
    active === id, false, 'wide part')).join('');
  const [name, note] = records[active];
  const stats = variants[active];
  const detail = unlocked
    ? `<h3>${name}</h3><p>${note}</p>
       <div class="reading">Нейтрализовано<b>${studied[active]}</b></div>
       <div class="reading">Базовая прочность<b>${stats.hp}</b></div>
       <div class="reading">Скорость<b>${stats.speed}</b></div>`
    : '<h3>Не изучен</h3><p>Заверши операцию после встречи с этим типом резонанта.</p>';
  return {
    key: unlocked ? active : null,
    left: `<div class="kicker">Архив · ${known.length} / ${ids.length}</div>${list}`,
    right: `<div class="kicker">Сектор 07 · ${unlocked ? 'Изучен' : 'Нет данных'}</div>${detail}`,
  };
}
