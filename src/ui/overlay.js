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
    '<div class="dialog"><div class="eyebrow">SECTOR ZERO / REBORN</div><h2>' +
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
  dialog(
    win ? 'ЭВАКУАЦИЯ УСПЕШНА' : 'ОПЕРАЦИЯ ЗАВЕРШЕНА',
    '<p>Волна ' +
      run.wave +
      ' · очищено ' +
      run.kills +
      '<br>+' +
      reward +
      ' CR · +' +
      xp +
      ' XP профилю, оператору и дрону' +
      (bonus?.collected
        ? `<br>Металл +${bonus.collected.scrap} · Схемы +${bonus.collected.circuits} · Полимер +${bonus.collected.polymer} · Кристаллы +${bonus.collected.crystal}`
        : '') +
      (bonus?.aurora ? '<br>Aurora · 300 CR учтены' : '') +
      (bonus?.first
        ? '<br>Полевой · Scout pack и 100 CR уже учтены. Доступен BASTION.'
        : bonus?.scrap
          ? '<br>Полевой · 10 металлолома учтены'
          : '') +
      '</p>',
    [
      ['retry', 'ЕЩЁ РАЗ', true],
      ['home', 'В АНГАР', false],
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
