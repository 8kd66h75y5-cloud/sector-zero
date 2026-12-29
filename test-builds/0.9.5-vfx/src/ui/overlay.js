import { endings } from '../game/nexus.js';
import { challenges } from '../progression/challenges.js';
import { mission } from '../game/campaign.js';
import { $ } from './dom.js';
import { perks } from '../game/data.js';
let toastUntil = 0;
export function updateToast(now) {
  if (toastUntil && now > toastUntil) {
    $('toast').classList.add('hidden');
    toastUntil = 0;
  }
}
export function toast(s) {
  $('toast').textContent = s;
  $('toast').classList.remove('hidden');
  toastUntil = performance.now() + 2100;
}
export function dialog(title, body, buttons) {
  $('overlay').innerHTML =
    '<div class="dialog"><div class="eyebrow">SECTOR ZERO</div><h2>' +
    title +
    '</h2>' +
    body +
    '<div class="buttons">' +
    buttons
      .map(
        (b) =>
          '<button data-action="' +
          b[0] +
          '" class="' +
          (b[2] ? 'primary' : 'secondary') +
          '">' +
          b[1] +
          '</button>',
      )
      .join('') +
    '</div></div>';
  $('overlay').classList.remove('hidden');
}
export function closeDialog() {
  $('overlay').classList.add('hidden');
  $('overlay').innerHTML = '';
}
export function showUpgrades(run) {
  let opts = [...perks].sort(() => Math.random() - 0.5).slice(0, 3);
  dialog(
    'ВОЛНА ' + run.wave + ' ОЧИЩЕНА',
    '<p>Выбери одно улучшение до следующей волны.</p><div class="upgradegrid">' +
      opts
        .map(
          (p) =>
            '<button data-perk="' + p.id + '"><b>' + p.name + '</b><small>' + p.desc + '</small></button>',
        )
        .join('') +
      '</div>',
    [],
  );
}
export function showResult(run, win, { reward, xp, bonus }) {
  const expedition = run.mode === 'expedition';
  const seconds = Math.floor(run.time);
  const duration = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  const materials = bonus?.collected;
  const metric = (label, value) => `<div><small>${label}</small><b>${value}</b></div>`;
  dialog(
    expedition
      ? win
        ? 'Груз доставлен'
        : 'Экспедиция прервана'
      : run.ending
        ? endings[run.ending].name
        : win
          ? 'Эвакуация успешна'
          : 'Операция завершена',
    `<section class="summary">
      <div class="eyebrow">${expedition ? 'Экспедиция ' + run.sector : (mission(run.mode)?.name ?? (run.mode === 'mission' ? 'Последний реактор' : 'Выживание'))} · ${run.op.name} / ${run.droneLook?.id.toUpperCase() ?? '—'}</div>
      ${run.ending ? `<p>${endings[run.ending].text} Свободное исследование открыто.</p>` : ''}
      ${run.mode === 'symbiosis' && win ? '<p>Испытание пройдено · CHIMERA доступна в ангаре.</p>' : ''}
      ${bonus?.challenge ? `<p>Испытание «${challenges[bonus.challenge.id].name}» · ${bonus.challenge.label} в составе награды</p>` : ''}
      ${bonus?.chapterReward ? `<p>+${bonus.chapterReward} CR учтены · ${run.ending ? 'Сюжет завершён' : 'Глава ' + (mission(run.mode).number + 2) + ' открыта'} · Новая запись архива</p>` : ''}
      <div class="metrics">${expedition ? metric('Ориентир', run.stage ? '✓' : '—') + metric('Тайники', run.surveyed.toString(2).split('1').length - 1 + '/4') : metric('Волна', run.wave) + metric('Очищено', run.kills)}${metric('Время', duration)}</div>
      <div class="earnings"><b>+${reward} CR</b><span>+${xp} XP · профиль, оператор и дрон</span></div>
      ${
        materials
          ? `<div class="loot">${metric('Металлолом', materials.scrap)}${metric('Схемы', materials.circuits)}
        ${metric('Полимер', materials.polymer)}${metric('Кристаллы', materials.crystal)}</div>`
          : ''
      }
      ${bonus?.boxes?.length ? '<p>Контейнеры · ' + bonus.boxes.join(', ') + '</p>' : ''}
      ${run.clearedWave >= 10 ? '<p>Открой новые контейнеры в профиле.</p>' : ''}
      ${bonus?.first ? '<p>Полевой контейнер · Scout pack и BASTION открыты. 100 CR учтены.</p>' : ''}
      ${bonus?.scrap ? '<p>Полевой контейнер · 10 металлолома учтены.</p>' : ''}
      ${bonus?.aurora ? '<p>Aurora · 300 CR учтены.</p>' : ''}
    </section>`,
    [
      ['retry', 'ЕЩЁ РАЗ', true],
      ['home', 'В МЕНЮ', false],
    ],
  );
}
export function showPause() {
  dialog('ПАУЗА', '<p>Операция приостановлена.</p>', [
    ['resume', 'ПРОДОЛЖИТЬ', true],
    ['finish', 'ЗАВЕРШИТЬ', false],
  ]);
}
export function showUnavailable() {
  dialog(
    '3D ЕЩЁ НЕ ЗАГРУЖЕН',
    '<p>Нужен WebGL и интернет для загрузки движка. Если загрузка не удалась, открой страницу в Safari.</p><p><a href="./legacy-03.html">Предыдущая версия игры</a></p>',
    [['close', 'НАЗАД', true]],
  );
}
