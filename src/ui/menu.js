import { $ } from './dom.js';
import { operators, modules } from '../game/data.js';

export function createMenu(profile) {
  let page = 'home',
    tab = 'operator',
    selection = 0,
    orbit = 0;
  function refresh() {
    $('rank').textContent = 1 + Math.floor(profile.xp / 100);
    $('credits').textContent = profile.credits;
    $('heroName').textContent = operators[profile.operator].name;
  }
  function head(s) {
    return '<div class="screenhead"><h2>' + s + '</h2><button data-page="home">‹ В АНГАР</button></div>';
  }
  function go(p) {
    page = p;
    selection = tab === 'operator' ? profile.operator : profile.module;
    orbit = 0;
    $('home').classList.toggle('hidden', p !== 'home');
    $('sub').classList.toggle('hidden', p === 'home');
    renderMenu();
  }
  function renderMenu() {
    if (page === 'home') return;
    let h = '';
    if (page === 'play') {
      h =
        head('ВЫБОР ОПЕРАЦИИ') +
        '<div class="modegrid"><div class="panel mode" data-no="01"><div class="eyebrow">ОСНОВНАЯ МИССИЯ</div><h3>ПОСЛЕДНИЙ РЕАКТОР</h3><p>Пять волн. Защити станцию, собирай энергию и выбирай улучшения между волнами.</p><button class="primary" data-start="mission">НАЧАТЬ ОПЕРАЦИЮ ↗</button></div><div class="panel mode" data-no="∞"><div class="eyebrow">ВЫЖИВАНИЕ</div><h3>БЕСКОНЕЧНЫЙ СЕКТОР</h3><p>Неограниченные волны, новые аномалии и развитие снаряжения в каждом заходе.</p><button class="primary" data-start="endless">НАЧАТЬ ВЫЖИВАНИЕ ↗</button></div></div>';
    }
    if (page === 'gear') {
      let items = tab === 'operator' ? operators : modules,
        g = items[selection] || items[0],
        active = (tab === 'operator' ? profile.operator : profile.module) === selection;
      h =
        head('ЭКИПИРОВКА') +
        '<div class="tabs"><button data-tab="operator" class="' +
        (tab === 'operator' ? 'selected' : '') +
        '">ОПЕРАТОРЫ</button><button data-tab="module" class="' +
        (tab === 'module' ? 'selected' : '') +
        '">МОДУЛИ</button></div><div class="columns"><div class="panel list">' +
        items
          .map(
            (v, i) =>
              '<button data-select="' +
              i +
              '" class="' +
              (i === selection ? 'selected' : '') +
              '"><span class="swatch" style="--sw:' +
              v.color +
              '"></span><span><b>' +
              v.name +
              '</b><br><span class="muted">' +
              v.role +
              '</span></span></button>',
          )
          .join('') +
        '</div><div class="previewNote">СВАЙП — ПОВЕРНУТЬ МОДЕЛЬ</div><div class="panel detail"><div class="eyebrow">' +
        g.role +
        '</div><h3>' +
        g.name +
        '</h3><p>' +
        g.desc +
        '</p>' +
        (tab === 'operator'
          ? '<div class="statline"><span>Прочность</span><b>' +
            g.hp +
            '</b></div><div class="statline"><span>Мобильность</span><b>' +
            g.speed.toFixed(1) +
            '</b></div>'
          : '<div class="statline"><span>Сила</span><b>' +
            g.power +
            '</b></div><div class="statline"><span>Темп</span><b>' +
            Math.round((1 / g.rate) * 60) +
            '</b></div>') +
        '<button class="primary" data-equip="1" ' +
        (active ? 'disabled' : '') +
        '>' +
        (active ? 'ЭКИПИРОВАНО' : 'ВЫБРАТЬ') +
        '</button></div></div>';
    }
    if (page === 'profile') {
      h =
        head('ЛИЧНОЕ ДЕЛО') +
        '<div class="statsgrid"><div class="panel"><div class="eyebrow">ПРОГРЕСС АККАУНТА</div><h3>РАНГ ' +
        (1 + Math.floor(profile.xp / 100)) +
        '</h3><div class="statline">Опыт <b>' +
        profile.xp +
        ' XP</b></div><div class="statline">Кредиты <b>' +
        profile.credits +
        '</b></div><div class="statline">Лучшая волна <b>' +
        profile.best +
        '</b></div><div class="statline">Операции <b>' +
        profile.games +
        '</b></div></div><div class="panel"><div class="eyebrow">ИСТОРИЯ ОПЕРАЦИЙ</div>' +
        (profile.history.length
          ? profile.history
              .slice(0, 15)
              .map(
                (v) =>
                  '<div class="history"><b>' +
                  (v.win ? 'ЭВАКУАЦИЯ' : 'ОПЕРАЦИЯ ЗАВЕРШЕНА') +
                  '</b><br>Волна ' +
                  Number(v.wave || 0) +
                  ' · ' +
                  Number(v.kills || 0) +
                  ' очищено · ' +
                  Number(v.time || 0) +
                  ' сек.</div>',
              )
              .join('')
          : '<p>История пока пуста.</p>') +
        '</div></div>';
    }
    if (page === 'settings') {
      let names = { low: 'ЭКО', auto: 'БАЛАНС', ultra: 'УЛЬТРА' };
      h =
        head('НАСТРОЙКИ') +
        '<div class="panel" style="max-width:520px"><div class="setting">Графика<button data-quality="1">' +
        (names[profile.quality] || 'БАЛАНС') +
        '</button></div><div class="setting">Звук<button data-sound="1">' +
        (profile.sound ? 'ВКЛ' : 'ВЫКЛ') +
        '</button></div><p>Левый стик — движение. Свайп справа — камера. Удерживай «Импульс», когда заражённые рядом. Собирай энергоячейки для восстановления станции.</p><p class="muted">ПК: WASD, мышь, F — импульс, пробел — прыжок, Shift — рывок. Для телефона рекомендуем горизонтальный режим.</p><a href="./legacy-03.html">Открыть архив предыдущей версии</a></div>';
    }
    $('sub').innerHTML = h;
  }

  function getPreview() {
    let oi = page === 'gear' && tab === 'operator' ? selection : profile.operator,
      mi = page === 'gear' && tab === 'module' ? selection : profile.module,
      op = operators[oi] || operators[0],
      mod = modules[mi] || modules[0],
      showMod = page === 'gear' && tab === 'module';
    return { op, mod, showMod, home: page === 'home', orbit };
  }
  function selectTab(value) {
    tab = value;
    selection = tab === 'operator' ? profile.operator : profile.module;
    renderMenu();
  }
  function select(index) {
    selection = index;
    renderMenu();
  }
  function equip() {
    if (tab === 'operator') profile.operator = selection;
    else profile.module = selection;
  }
  function rotate(dx) {
    if (page === 'home' || page === 'gear') orbit += dx;
  }
  return { getPreview, go, refresh, renderMenu, selectTab, select, equip, rotate };
}
