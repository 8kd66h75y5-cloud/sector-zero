import { endings } from '../game/nexus.js';
import { challenges, unlocked } from '../progression/challenges.js';
import { contents, routes as expeditionRoutes, expeditionId } from '../game/expedition.js';
import { chapters, mission, available } from '../game/campaign.js';
import { skills, mutations } from '../progression/evolution.js';
import { createHQ, inHQ } from './progression.js';
import { profileLevel } from '../profile.js';
import { roster, level, selectUnit, build, appearance } from '../progression/catalog.js';
import { $ } from './dom.js';
import { operators, modules } from '../game/data.js';

export function createMenu(profile) {
  let page = 'home',
    tab = 'operator',
    selection = 0,
    orbit = 0;
  const hq = createHQ(profile, () => {
    orbit = 0;
  });
  let looks;
  function refresh() {
    looks = Object.fromEntries(
      operators.map((o) => [o.id, appearance(profile, o.id, profile.units.operator[o.id])]),
    );
    looks.drone = appearance(profile, profile.droneId, profile.units.drone[profile.droneId]);
    $('rank').textContent = profileLevel(profile);
    $('credits').textContent = profile.credits;
    for (const [kind, name, badge] of [
      ['operator', 'heroName', 'heroLevel'],
      ['drone', 'partner', 'partnerLevel'],
    ]) {
      const id = profile[kind + 'Id'];
      if (!$(name)) continue; // Older preview shells only have heroName.
      $(name).textContent = roster[kind].find((item) => item.id === id).name;
      if ($(badge)) $(badge).textContent = 'Ур. ' + level(profile.units[kind][id].xp);
    }
  }
  function historyUnit(snapshot) {
    if (!Array.isArray(snapshot?.unlockedSkillIds)) return 'нет данных';
    const learned = skills.filter((skill) => snapshot.unlockedSkillIds.includes(skill.id));
    const mutation = mutations[snapshot.id];
    const path = mutation?.paths?.[snapshot.mutationPath]?.name;
    return (
      (learned.map((skill) => skill.name).join(', ') || 'без навыков') +
      (mutation
        ? ' · ' + mutation.name + ' · ' + Number(snapshot.mutationRank) + (path ? ' · ' + path : '')
        : '')
    );
  }
  function historyRow(row) {
    const trial = challenges[row.bonus?.challenge?.id]?.name;
    const completed = trial ? `<br>Испытание · ${trial}` : '';
    if (row.mode === 'expedition') {
      const loot = row.bonus?.collected;
      return `<div class="history"><b>Экспедиция ${expeditionRoutes[row.sector]?.sites ? row.sector : '07'} · ${row.win ? 'Возвращение' : 'Прервана'}</b><br>${Number(row.time)} сек. · +${Number(row.reward)} CR · +${Number(row.xp)} XP<br>Металлолом ${Number(loot?.scrap ?? 0)} · Схемы ${Number(loot?.circuits ?? 0)} · Полимер ${Number(loot?.polymer ?? 0)} · Кристаллы ${Number(loot?.crystal ?? 0)}${completed}</div>`;
    }
    const op = operators.find((x) => x.id === row.operator?.id);
    const drone = profile.droneIds.find((x) => x === row.drone?.id);
    const bonus = row.bonus?.first ? ' · Полевой' : row.bonus?.scrap ? ' · +10 металлолома' : '';
    const details =
      op && drone
        ? `<br>${op.name} · ${drone.toUpperCase()} · +${row.xp ?? 0} XP · +${row.reward ?? 0} CR${bonus}
          <details><summary>Развитие отряда</summary>
          <p>${mission(row.mode)?.name ?? (row.mode === 'mission' ? 'Миссия' : row.mode === 'endless' ? 'Выживание' : 'Режим неизвестен')} · завершено волн ${Number.isSafeInteger(row.clearedWave) ? row.clearedWave : '—'}</p>
          ${Object.hasOwn(endings, row.ending) ? '<p>Финал · ' + endings[row.ending].name + '</p>' : ''}
          <p>${op.name} · ${historyUnit(row.operator)}</p>
          <p>${drone.toUpperCase()} · ${historyUnit(row.drone)}</p></details>`
        : '';
    return `<div class="history"><b>${row.win ? 'ЭВАКУАЦИЯ' : 'ОПЕРАЦИЯ ЗАВЕРШЕНА'}</b><br>Волна ${row.wave ?? 0} · ${row.kills ?? 0} очищено · ${row.time ?? 0} сек.${completed}${details}</div>`;
  }
  function head(s) {
    return '<div class="screenhead"><h2>' + s + '</h2><button data-page="home">‹ Меню</button></div>';
  }
  function go(p) {
    page = p;
    $('sub').classList.toggle('personal', ['profile', 'settings'].includes(p));
    $('sub').scrollTop = 0;
    const workshop = inHQ(p);
    $('menu').classList.toggle('headquarters', workshop);
    if (workshop) hq.open(p);
    selection = tab === 'operator' ? profile.operator : profile.module;
    orbit = 0;
    $('home').classList.toggle('hidden', p !== 'home');
    $('sub').classList.toggle('hidden', p === 'home');
    renderMenu();
  }
  function renderMenu() {
    if (page === 'home') return;
    if (inHQ(page)) return hq.render();
    let h = '';
    if (page === 'play') {
      h =
        head('ВЫБОР ОПЕРАЦИИ') +
        '<div class="modegrid">' +
        chapters
          .map(({ sector, title, missions }, n) =>
            available(profile, missions[0].id)
              ? `<div class="panel mode" data-no="${sector}"><div class="eyebrow">${title.toUpperCase()}</div>${missions.map((m, i) => `<button data-start="${m.id}" ${available(profile, m.id) ? '' : 'disabled'}>${n + 1}.${i + 1} · ${m.name} ${profile.progress['chapter' + sector] > i ? '✓' : ''}</button>`).join('')}</div>`
              : '',
          )
          .join('') +
        (profile.progress.chapter00 === 3
          ? `<div class="panel mode"><div class="eyebrow">Свободное исследование</div>${chapters.map((c) => `<button data-start="free-${c.sector}">${c.sector} · ${c.title}</button>`).join('')}</div>`
          : '') +
        `<div class="panel mode"><div class="eyebrow">ИСПЫТАНИЯ</div><h3>${challenges[profile.progress.challenges?.active]?.name ?? 'Постоянные задачи'}</h3><p>${unlocked(profile) ? 'Одна задача на выбор · Без срока' : 'Доступ после первой завершённой операции'}</p><button data-page="trials">Открыть испытания</button></div>` +
        `<div class="panel mode" data-no="07"><div class="eyebrow">ЭКСПЕДИЦИЯ · 07</div><h3>ПРОМЫШЛЕННЫЙ СЕКТОР</h3><p>Без волн и таймера. Посети ориентир, забери хотя бы один тайник и вернись на старт за грузом, 60 CR и 100 XP.</p><details><summary>Четыре тайника</summary>${expeditionRoutes['07'].sites.map((site, i) => `<p>${site.name} · ${contents(i)}</p>`).join('')}</details><button data-action="brief">Инструктаж</button><button class="primary" data-start="expedition">Начать экспедицию ↗</button></div>` +
        `<div class="panel mode"><div class="eyebrow">ЭКСПЕДИЦИИ · ДРУГИЕ СЕКТОРА</div>
        <p>Ориентир → тайники → возврат на старт. Доставка · 60 CR и 100 XP.</p>
        ${chapters
          .slice(1)
          .map(({ sector, title }, i) => {
            const id = expeditionId(sector),
              route = expeditionRoutes[sector];
            if (!available(profile, id)) return `<button disabled>${sector} · Пройди главу ${i + 1}</button>`;
            return `<details><summary>${sector} · Тайники и маршрут</summary><p>Ориентир · ${route.terminal.name}</p>${route.sites.map((s, n) => `<p>${s.name} · ${contents(n)}</p>`).join('')}</details><button data-start="${id}">${sector} · ${title} ↗</button>`;
          })
          .join('')}</div>` +
        '<div class="panel mode" data-no="01"><div class="eyebrow">ОСНОВНАЯ МИССИЯ</div><h3>ПОСЛЕДНИЙ РЕАКТОР</h3><p>Пять волн. Защити станцию, собирай энергию и выбирай улучшения между волнами.</p><button class="primary" data-start="mission">НАЧАТЬ ОПЕРАЦИЮ ↗</button></div><div class="panel mode" data-no="∞"><div class="eyebrow">ВЫЖИВАНИЕ</div><h3>БЕСКОНЕЧНЫЙ СЕКТОР</h3><p>Неограниченные волны, новые аномалии и развитие снаряжения в каждом заходе.</p><button class="primary" data-start="endless">НАЧАТЬ ВЫЖИВАНИЕ ↗</button></div></div>';
    }
    if (page === 'gear') {
      let items = tab === 'operator' ? operators : modules,
        g = items[selection] || items[0],
        stats = tab === 'operator' ? build(profile, tab, g.id).stats : null,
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
            Math.ceil(stats.hp) +
            '</b></div><div class="statline"><span>Мобильность</span><b>' +
            stats.speed.toFixed(1) +
            '</b></div>'
          : '<div class="statline"><span>Сила</span><b>' +
            g.power +
            '</b></div><div class="statline"><span>Темп</span><b>' +
            Math.round((1 / g.rate) * 60) +
            '</b></div>') +
        '<button class="primary" data-equip="1" ' +
        (active || (tab === 'operator' && !profile.unlocked.includes(g.id)) ? 'disabled' : '') +
        '>' +
        (active
          ? 'ЭКИПИРОВАНО'
          : tab === 'operator' && !profile.unlocked.includes(g.id)
            ? 'ЗАКРЫТО'
            : 'ВЫБРАТЬ') +
        '</button></div></div>';
    }
    if (page === 'profile') {
      const rank = profileLevel(profile);
      const points = rank === 100 ? 100 : profile.xp % 100;
      const team = ['operator', 'drone']
        .map((kind) => {
          const id = profile[kind + 'Id'];
          const unit = profile.units[kind][id];
          const name = roster[kind].find((item) => item.id === id).name;
          return `<div class="record"><b>${name}</b><span>Ур. ${level(unit.xp)} · ${unit.xp} XP</span></div>`;
        })
        .join('');
      h =
        head('Профиль') +
        `<div class="dossier">
        <section>
          <div class="eyebrow">Личное дело</div>
          <div class="record"><h3>Ранг ${rank}</h3>${profile.xp} XP</div>
          <progress aria-label="Опыт ранга" max="100" value="${points}"></progress>
          <small>${rank === 100 ? 'Максимальный ранг' : 'До следующего ранга · ' + (100 - points) + ' XP'}</small>
          <div class="record">Операции <b>${profile.games}</b></div>
          <div class="record">Лучшая волна <b>${profile.best}</b></div>
          <div class="eyebrow">Активный отряд</div>${team}
          <div class="profileActions"><button data-page="hq">Сборка</button>
          <button data-page="rewards">Контейнеры</button><button data-page="tasks">Задания</button>
          <button data-page="archive">Архив</button><button data-page="shop">Магазин</button>
          <button data-page="skills">Навыки</button><button data-page="mutations">Мутации</button></div>
        </section>
        <section><div class="eyebrow">История операций</div>
          ${
            profile.history.length
              ? profile.history.slice(0, 15).map(historyRow).join('')
              : '<p>Здесь появятся результаты первой операции.</p><button class="primary" data-page="play">Выбрать операцию</button>'
          }
        </section></div>`;
    }
    if (page === 'settings') {
      const names = { low: 'Эко', auto: 'Авто', ultra: 'Ультра' };
      const toggle = (id, label) => `<div class="setting">${label}
        <button data-${id}="1" aria-pressed="${profile[id]}">${profile[id] ? 'Вкл' : 'Выкл'}</button></div>`;
      h =
        head('Настройки') +
        `<div class="dossier preferences">
        <section><div class="eyebrow">Изображение и звук</div>
          <div class="setting">Графика<button data-quality="1">${names[profile.quality]}</button></div>
          <p>Авто подстраивает разрешение, тени и детализацию под частоту кадров. Эко снижает нагрузку.</p>
          ${toggle('effects', 'Анимация деталей')}
          ${toggle('weather', 'Частицы погоды')}
          ${toggle('reducedEffects', 'Меньше эффектов')}
          <p>Погода скрыта в «Эко» и при уменьшенном движении.</p>
          ${toggle('sound', 'Звук')}
          ${Object.entries({ master: 'Общий', music: 'Музыка', ambience: 'Окружение', sfx: 'Эффекты' })
            .map(
              ([key, title]) =>
                `<label class="volume">${title}<input type="range" min="0" max="100" step="1" value="${profile.volume[key]}" data-volume="${key}" aria-label="${title}"><output>${profile.volume[key]}%</output></label>`,
            )
            .join('')}
        </section>
        <section><div class="eyebrow">Управление</div>
          <h3>На телефоне</h3><p>Левый стик — движение. Проведи справа для поворота камеры. Удерживай «Импульс» рядом с заражёнными.</p>
          <p>В ангаре поворачивай модель свайпом и меняй масштаб двумя пальцами.</p>
          <h3>Клавиатура</h3><p>WASD · движение, мышь · камера, F · импульс, пробел · прыжок, Shift · рывок, E · способность оператора.</p>
          <a href="../../legacy-03.html">Открыть архив предыдущей версии</a>
        </section></div>`;
    }
    $('sub').innerHTML = h;
  }

  function getPreview() {
    let oi = page === 'gear' && tab === 'operator' ? selection : profile.operator,
      mi = page === 'gear' && tab === 'module' ? selection : profile.module,
      op = operators[oi] || operators[0],
      mod = modules[mi] || modules[0],
      showMod = page === 'gear' && tab === 'module';

    return {
      op,
      mod,
      showMod,
      home: page === 'home',
      orbit,
      zoom: 1,
      operatorLook: looks[op.id],
      droneLook: looks.drone,
      ...(inHQ(page) ? hq.preview() : {}),
    };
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
    if (tab === 'operator') return selectUnit(profile, 'operator', operators[selection].id);
    profile.module = selection;
    profile.moduleId = modules[selection].id;
    return true;
  }
  function rotate(dx) {
    if (page === 'home' || page === 'gear' || inHQ(page)) orbit += dx;
  }
  return {
    magnify: hq.magnify,
    staticPanel: () => ['settings', 'profile'].includes(page) || (inHQ(page) && hq.staticPanel()),
    handleHQ: (action, value) => inHQ(page) && hq.handle(action, value),
    getPreview,
    go,
    refresh,
    renderMenu,
    selectTab,
    select,
    equip,
    rotate,
  };
}
