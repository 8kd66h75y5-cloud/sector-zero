import { notes as recordings } from '../game/underground.js';
const sector = (id) => (['rift', 'phantom', 'resonator'].includes(id) ? '12' : '07');
import { archiveCount } from '../progression/rewards.js';
import { variants } from '../game/data.js';

// Only types actually present in Sector 07. The legacy boss is a separate entry.
const records = {
  phantom: ['Фантом', 'Периодически становится полупрозрачным. Следи за глазами.'],
  rift: ['Разлом', 'Внутри круга импульс расходует на 25% больше энергии в течение трёх секунд.'],
  resonator: ['Резонатор', 'Хранитель подземного узла. Сопоставь частоты на терминалах.'],
  crawler: ['Ползун', 'Техник в охристой каске. Держится низко у земли.'],
  station_guardian: ['Страж станции', 'Охраняет источник сигнала на пятой волне рубежа.'],
  walker: ['Ходок', 'Движется к реактору. Перехвати на открытой площадке.'],
  runner: ['Бегун', 'Быстро сокращает дистанцию. Следи за флангами.'],
  heavy: ['Громила', 'Медленный, но прочный. Не дай ему добраться до реактора.'],
  boss: ['Титан', 'Босс каждой пятой волны. Особенно опасен у реактора.'],
};
export function archive(profile, selected, button) {
  const studied = profile.progress.archive ?? {};
  const ids = Object.keys(records);
  const known = ids.filter((id) => Object.hasOwn(studied, id));
  const active = ids.includes(selected) ? selected : (known[0] ?? ids[0]);
  const unlocked = known.includes(active);
  const list = ids
    .map((id, i) =>
      button(
        'record',
        id,
        `<b>${known.includes(id) ? records[id][0] : 'Неизвестный'}</b><small>${sector(id)} / 0${i + 1}</small>`,
        active === id,
        false,
        'wide part',
      ),
    )
    .join('');
  const [name, note] = records[active];
  const stats = variants[active];
  const detail = unlocked
    ? `<h3>${name}</h3><p>${note}</p>
       <div class="reading">Нейтрализовано<b>${studied[active]}</b></div>
       <div class="reading">Базовая прочность<b>${stats.hp}</b></div>
       <div class="reading">Скорость<b>${stats.speed}</b></div>`
    : '<h3>Не изучен</h3><p>Заверши операцию после встречи с этим типом резонанта.</p>';
  const field = profile.progress.ledger;
  const notes =
    '<div class="kicker">Наблюдения</div>' +
    (field.reactor
      ? '<p>Реактор · защищай станцию до конца волны.</p>'
      : '<p>Запись закрыта · начать операцию</p>') +
    (field.cell
      ? '<p>Энергоячейка · восстанавливает заряд и реактор.</p>'
      : '<p>Запись закрыта · подобрать ячейку</p>');
  return {
    key: unlocked ? active : null,
    left: `<div class="kicker">Архив · ${archiveCount(profile)} / ${ids.length + 2}</div>${list}${notes}${profile.progress.chapter12 ? recordings.map((t) => '<p>' + t + '</p>').join('') : ''}${profile.progress.chapter12 === 3 ? '<p>Аномалия реагирует на сигналы. В архиве обнаружены записи об операторах.</p>' : ''}${profile.progress.chapter07 === 3 ? '<p>Последний сигнал · Реактор передаёт неизвестный сигнал. Источник находится под городом.</p>' : ''}`,
    right: `<div class="kicker">Сектор ${sector(active)} · ${unlocked ? 'Изучен' : 'Нет данных'}</div>${detail}`,
  };
}
