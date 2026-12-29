import { endings } from '../game/nexus.js';
import { researchNotes } from '../game/forest.js';
import { notes as recordings } from '../game/underground.js';
const sector = (id) =>
  ['mirage', 'zero', 'zero_core'].includes(id)
    ? '00'
    : ['pulsar', 'frost', 'orbital_resonance'].includes(id)
      ? '03'
      : ['crystal', 'conductor', 'crystal_keeper'].includes(id)
        ? '19'
        : ['rift', 'phantom', 'resonator'].includes(id)
          ? '12'
          : '07';
import { archiveCount } from '../progression/rewards.js';
import { variants } from '../game/data.js';

// The legacy boss remains a separate entry.
const records = {
  mirage: ['Мираж', 'Ложные силуэты не имеют коллизий и исчезают через три секунды.'],
  zero: ['Нулевой', 'Фиолетовое поле уменьшает урон на 40%. Янтарное состояние снимает защиту.'],
  zero_core: ['Ядро ZERO', 'Согласуй контуры и останови ядро, чтобы выбрать режим источника.'],
  pulsar: ['Пульсар', 'В пульсирующем круге восстановление энергии замедлено вдвое.'],
  frost: ['Мороз', 'В ледяном поле скорость движения снижается на четверть.'],
  orbital_resonance: ['Орбитальный резонанс', 'Расшифруй код купола и останови хранителя обсерватории.'],
  crystal: ['Кристалл', 'Четыре секунды из десяти поле вдвое снижает урон.'],
  conductor: [
    'Проводник',
    'Зелёное кольцо защищает других резонантов в радиусе 5 м. Снижение урона на 25% не суммируется.',
  ],
  crystal_keeper: ['Кристаллический хранитель', 'Защищает три контура лесной станции.'],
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
    left: `<div class="kicker">Архив · ${archiveCount(profile)} / ${ids.length + 2}</div>${list}${notes}${profile.campaign?.ending ? '<p>Нулевая точка · ' + endings[profile.campaign.ending].text + '</p>' : ''}${profile.progress.chapter03 === 3 ? '<p>Источник расположен в SECTOR ZERO. Проект не исчез: он продолжает работать.</p>' : ''}${researchNotes(
      profile.progress.chapter19,
    )
      .map((note) => '<p>' + note + '</p>')
      .join(
        '',
      )}${profile.progress.chapter12 ? recordings.map((t) => '<p>' + t + '</p>').join('') : ''}${profile.progress.chapter12 === 3 ? '<p>Аномалия реагирует на сигналы. В архиве обнаружены записи об операторах.</p>' : ''}${profile.progress.chapter07 === 3 ? '<p>Последний сигнал · Реактор передаёт неизвестный сигнал. Источник находится под городом.</p>' : ''}`,
    right: `<div class="kicker">Сектор ${sector(active)} · ${unlocked ? 'Изучен' : 'Нет данных'}</div>${detail}`,
  };
}
