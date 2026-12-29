import { challenges, selectChallenge, unlocked, prize } from '../progression/challenges.js';
import { chapters, available } from '../game/campaign.js';
import { learn, resetSkills, mutate } from '../progression/talents.js';
import { rewardRows, claim } from '../progression/rewards.js';
import { skillTree, mutationPanel } from './evolution.js';
import { mutations } from '../progression/evolution.js';
import { archive } from './archive.js';
import { createWorkshop } from './workshop.js';
import { recipes } from '../progression/technology.js';
import { $ } from './dom.js';
import { clamp } from '../math.js';
import {
  level,
  appearance,
  rankOf,
  ownsPart,
  roster,
  slots,
  parts,
  build,
  selectUnit,
  checkLoadout,
  owns,
  equipPart,
  purchase,
  rarities,
} from '../progression/catalog.js';
const sections = {
  hq: 'Ангар',
  inventory: 'Инвентарь',
  shop: 'Магазин',
  techTree: 'Технологии',
  workshop: 'Мастерская',
  archive: 'Архив',
  campaign: 'Кампания',
  tasks: 'Задания',
  trials: 'Испытания',
  rewards: 'Награды',
  skills: 'Навыки',
  mutations: 'Мутации',
};
export const inHQ = (page) => Object.hasOwn(sections, page);
const names = {
  stamina: 'Выносливость',
  staminaCost: 'Расход рывка',
  staminaRegen: 'Восстановление сил',
  regen: 'Заряд в секунду',
  abilityCost: 'Расход способности',
  cooldown: 'Перезарядка',
  abilityEffect: 'Сила способности',
  abilityDuration: 'Длительность',
  abilityRadius: 'Радиус сканирования',
  abilityDefense: 'Поглощение',
  abilitySpeed: 'Множитель скорости',
  maneuver: 'Манёвренность',
  flightCost: 'Расход в полёте',
  droneCost: 'Расход поддержки',
  radius: 'Радиус поддержки',
  search: 'Поиск',
  repair: 'Ремонт',
  support: 'Поддержка',
  shield: 'Барьер',
  slow: 'Криополе',
  stability: 'Стабильность',
  gather: 'Сбор',
  classEffect: 'Способность класса',
  hp: 'Прочность',
  defense: 'Защита',
  energy: 'Энергия',
  speed: 'Скорость',
  vision: 'Обзор',
  capacity: 'Вместимость',
  autonomy: 'Автономность',
  cargo: 'Груз',
};
function button(action, value, label, selected = false, disabled = false, style = '') {
  return `<button data-hq="${action}" data-value="${value}" class="${style} ${selected ? 'on' : ''}" ${disabled ? 'disabled' : ''}>${label}</button>`;
}
const join = (items, html) => items.map(html).join('');
const fmt = (n) => Number(n.toFixed(3));
function rows(result, saved) {
  const { stats, base, limited } = result;
  const keys = Object.keys(stats);
  keys.sort(
    (a, b) =>
      Number(stats[b] !== saved[b]) - Number(stats[a] !== saved[a]) ||
      Number(stats[b] !== base[b]) - Number(stats[a] !== base[a]),
  );
  return join(keys, (k) => {
    const change = stats[k] !== saved[k],
      lowerBetter = ['droneCost', 'flightCost', 'abilityCost', 'staminaCost', 'cooldown'].includes(k),
      bonus = fmt(stats[k] - base[k]);
    return `<div class="reading ${change ? (stats[k] > saved[k] !== lowerBetter ? 'gain' : 'loss') : ''}"><span>${names[k]}${limited.includes(k) ? ' · лимит' : ''}</span>
      <b>${change ? fmt(saved[k]) + ' → ' : ''}${fmt(stats[k])}${bonus ? ' (' + (bonus > 0 ? '+' : '') + bonus + ')' : ''}</b></div>`;
  });
}

function trialList(p) {
  const ready = unlocked(p),
    state = p.progress.challenges;
  return `<section class="panel ledger"><h3>Постоянные испытания</h3>
 <p>${ready ? 'Выбери одно испытание. Без срока. После выполнения награда поступит автоматически.' : 'Заверши первую операцию, чтобы выбрать испытание.'}</p>
 ${Object.entries(challenges)
   .map(([id, t]) => {
     const active = state?.active === id,
       count = state?.[id] ?? 0;
     return `<article><b>${t.name} · ${active ? 'В работе' : count ? 'Пройдено ×' + count : ready ? 'Доступно' : 'Закрыто'}</b>
 <p>${t.goal}</p><p>Впервые · ${prize(0).label} / Повтор · ${prize(1).label}</p>
 ${button('trial', active ? '' : id, active ? 'Отменить' : state?.active ? 'Сменить задачу' : count ? 'Повторить' : 'Выбрать', active, !ready)}
 ${!active ? '' : t.mode ? `<button data-start="${t.mode}">Начать · ${prize(count).label}</button>` : button('section', 'workshop', 'К рецептам')}
 </article>`;
   })
   .join('')}</section>`;
}
function ledger(p, page) {
  const groups =
    page === 'tasks'
      ? { daily: 'Сегодня', weekly: 'На этой неделе', permanent: 'Постоянные' }
      : { box: 'Гарантированные контейнеры' };
  const rows = rewardRows(p);
  return `<section class="panel ledger"><div class="kicker">${p.credits} CR · ${p.materials.scrap} металлолома</div>
    <p>${
      page === 'tasks'
        ? 'Задания добровольные. Пропуски без штрафа. Новый день в полночь, неделя с понедельника.'
        : 'Учитываются пройденные волны. Полевой и реликтовый начисляются сразу. На пятой волне также открывается BASTION.'
    }</p>
    ${Object.entries(groups)
      .map(
        ([group, title]) => `<h3>${title}</h3>
      ${rows
        .filter((row) => row.group === group)
        .map(
          (row) => `<article><b>${row.name}</b>
      <p>${row.reward}</p>
      ${
        row.auto
          ? 'Начисляется автоматически'
          : button(
              'claim',
              row.token,
              row.claimed
                ? 'Получено'
                : row.ready
                  ? group === 'box'
                    ? 'Открыть · ' + row.pending
                    : 'Получить'
                  : group === 'box'
                    ? 'Нет в запасе'
                    : row.value + ' / ' + row.target,
              false,
              !row.ready,
              row.ready ? 'primary' : '',
            )
      }
      </article>`,
        )
        .join('')}`,
      )
      .join('')}
    ${button('section', page === 'tasks' ? 'rewards' : 'tasks', page === 'tasks' ? 'К контейнерам' : 'К заданиям')}</section>`;
}
const fitting = (page) => ['hq', 'inventory', 'shop'].includes(page);
function catalog(p, kind, page) {
  return Object.keys(parts).filter(
    (key) =>
      Object.hasOwn(slots[kind], parts[key].slot) &&
      (page === 'inventory' ? ownsPart(p, key) : parts[key].price > 0),
  );
}
function itemPanel(p, kind, id, unit, slot, key, locked, page, filter, pending) {
  const options = Object.keys(parts).filter((k) => parts[k].slot === slot);
  const stock = unit.loadout[slot] ?? '';
  const chosen = key ?? stock;
  const preview = { ...unit, loadout: { ...unit.loadout } };
  if (chosen) preview.loadout[slot] = chosen;
  else delete preview.loadout[slot];
  const item = parts[chosen],
    owned = !item || ownsPart(p, chosen);
  const { load, capacity, error } = checkLoadout(kind, id, preview.loadout, p);
  const label = (k) => (!k ? 'Базовая часть' : parts[k].name + (rankOf(p, k) ? ' +' + rankOf(p, k) : ''));
  const price = (k) =>
    !k || ownsPart(p, k)
      ? 'Инвентарь'
      : recipes[k]?.craft
        ? 'Мастерская'
        : parts[k].price === null
          ? 'Награда'
          : parts[k].price + ' CR';
  let left = `<div class="rail">${join(Object.keys(slots[kind]), (s) => button('slot', s, slots[kind][s], slot === s))}</div>
    ${join(['', ...options], (k) => button('part', k, `<b>${label(k)} ${stock === k ? '✓' : ''}</b><small>${price(k)}</small>`, chosen === k, false, 'part wide'))}
    <p>${roster[kind].find((x) => x.id === id).desc}</p>`;
  if (page !== 'hq') {
    const keys = catalog(p, kind, page);
    const categories = [...new Set(keys.map((k) => parts[k].slot))];
    const visible = keys.filter((k) => !filter || parts[k].slot === filter);
    left = `<div class="rail">${button('filter', '', 'Все', !filter)}
      ${join(categories, (s) => button('filter', s, slots[kind][s], filter === s))}</div>
      <div class="kicker count">${sections[page]} · ${visible.length}</div>
      ${
        join(visible, (k) =>
          button(
            'inspect',
            k,
            `<b>${label(k)}</b><small>${slots[kind][parts[k].slot]} · ${unit.loadout[parts[k].slot] === k ? 'Установлено' : price(k)}</small>`,
            chosen === k,
            false,
            'part wide r' + parts[k].rarity,
          ),
        ) || '<p>Здесь пока нет деталей.</p>'
      }`;
  }
  const buying = pending === chosen;
  const right = `<div class="kicker">${item ? '<span class="rarity r' + item.rarity + '">' + rarities[item.rarity] + '</span> · ' : ''}${p.credits} CR</div>
    <h3>${label(chosen)}</h3>
    <div class="fitStatus">${chosen === stock ? 'На модели' : 'Примерка'} · ${slots[kind][slot]}</div>
    ${chosen !== stock ? '<small>Сейчас · ' + label(stock) + '</small>' : ''}
    ${buying ? '<p>После покупки останется ' + (p.credits - item.price) + ' CR</p>' : ''}
    <div class="reading">Нагрузка <b>${load} / ${capacity}</b></div>
    ${error ? '<p class="danger">' + error + '</p>' : ''}
    <div class="rail actionsHQ">${
      owned
        ? button(
            'apply',
            chosen,
            chosen === stock ? 'Установлено' : chosen ? 'Применить' : 'Снять',
            false,
            locked || !!error || chosen === stock,
            'primary',
          )
        : recipes[chosen]?.craft
          ? button('manage', chosen, 'В мастерскую')
          : item.price === null
            ? button('section', 'rewards', 'К наградам')
            : button(
                page === 'shop' && !buying ? 'confirmBuy' : 'buy',
                chosen,
                (buying ? 'Подтвердить · ' : 'Купить · ') + item.price + ' CR',
                false,
                locked || !!error || p.credits < item.price,
                'primary',
              )
    }
    ${chosen && chosen === stock && page === 'inventory' ? button('remove', '', 'Снять') : ''}
    ${chosen !== stock ? button('cancel', '', buying ? 'Не покупать' : 'Отмена') : ''}</div>${owned && recipes[chosen] ? button('manage', chosen, 'В мастерскую', false, false, 'wide') : ''}`;
  return { left, right, preview };
}

export function createHQ(p, resetOrbit) {
  const lab = createWorkshop(p, button);
  let skill,
    choice = null;
  let record, page, kind, id, slot, part, zoom, look, filter, pending;
  function inspect(key) {
    part = key ?? null;
    if (part) slot = parts[part].slot;
  }
  function magnify(ratio) {
    if (look && Number.isFinite(ratio)) zoom = clamp(zoom * ratio, 0.7, 1.6);
  }
  function select(nextKind, nextId = p[nextKind + 'Id']) {
    choice = null;
    kind = nextKind;
    id = nextId;
    slot = Object.keys(slots[kind])[0];
    filter = '';
    pending = null;
    inspect(page === 'shop' || page === 'inventory' ? catalog(p, kind, page)[0] : null);
    zoom = 1;
    resetOrbit();
  }
  function open(next, keep = false) {
    page = next;
    lab.clear();
    if (page === 'mutations')
      select(
        'operator',
        Object.hasOwn(mutations, keep ? id : p.operatorId)
          ? keep
            ? id
            : p.operatorId
          : (Object.keys(mutations).find((key) => p.unlocked.includes(key)) ?? 'atlas'),
      );
    else if (!keep) select('operator');
    else select(kind, id);
  }
  function stage() {
    return `<div class="turntable" aria-label="Поворот модели свайпом, масштаб двумя пальцами"><div class="rail">
        ${button('zoom', -1, '−')}${button('zoom', 0, 'Сброс')}${button('zoom', 1, '+')}
      </div></div>`;
  }
  function body() {
    look = null;
    if (page === 'trials') return trialList(p);
    if (page === 'campaign')
      return `<section class="panel ledger">${chapters.map((c, n) => `<h3>${c.sector} · ${c.title}</h3><p>${p.progress['chapter' + c.sector] === 3 ? 'Получено' : 'Первое прохождение'} · ${c.reward} CR</p>${c.missions.map((m, i) => `<article><b>${n + 1}.${i + 1} ${m.name}</b><p>${m.goal}</p><button data-start="${m.id}" ${available(p, m.id) ? '' : 'disabled'}>${p.progress['chapter' + c.sector] > i ? 'Повторить' : available(p, m.id) ? 'Начать' : 'Пройди предыдущую миссию'}</button></article>`).join('')}`).join('')}</section>`;
    if (page === 'archive') {
      const entry = archive(p, record, button);
      look = { kind: 'archive', record: entry.key };
      return `<div class="workbench"><section class="panel">${entry.left}</section>
        ${entry.key ? stage() : '<div class="silhouette" aria-label="Неизвестный тип"></div>'}
        <aside class="panel">${entry.right}</aside></div>`;
    }
    if (page === 'tasks' || page === 'rewards') return ledger(p, page);
    if (!fitting(page) && page !== 'skills' && page !== 'mutations') return lab.body(page);
    const unit = p.units[kind][id],
      locked = !owns(p, kind, id),
      active = id === p[kind + 'Id'];
    const entity = roster[kind].find((x) => x.id === id);
    const options = roster[kind].filter((x) => page !== 'mutations' || Object.hasOwn(mutations, x.id));
    const toolbar = `<div class="rail toolbar">
      ${page === 'mutations' ? options.map((x) => button('mutation', x.id, x.name, id === x.id)).join('') : button('kind', 'operator', 'Оператор', kind === 'operator') + button('kind', 'drone', 'Дрон', kind === 'drone')}
      ${page === 'mutations' ? '' : `<select id="hqUnit" aria-label="Выбор персонажа">${join(options, (x) => `<option value="${x.id}" ${x.id === id ? 'selected' : ''}>${x.name}${owns(p, kind, x.id) ? '' : ' · закрыто'}</option>`)}</select>`}
      <span>Ур. ${level(unit.xp)} · ${unit.xp} XP</span>
      ${locked ? button('section', id === 'bastion' ? 'rewards' : 'tasks', 'Как открыть') : button('activate', id, active ? 'В отряде' : 'В отряд', false, active)}
    </div>`;
    if (page === 'skills') return toolbar + skillTree(unit, kind, skill, button, locked);
    if (page === 'mutations') {
      const panel = mutationPanel(unit, id, choice, locked, button);
      look = { kind, id, entity, appearance: appearance(p, id, panel.preview) };
      return (
        toolbar +
        `<div class="workbench"><section class="panel">${panel.left}</section>
        ${stage()}<aside class="panel">${panel.right}</aside></div>`
      );
    }
    const panel = itemPanel(p, kind, id, unit, slot, part, locked, page, filter, pending);
    look = { kind, id, entity, appearance: appearance(p, id, panel.preview) };
    const stats = build(p, kind, id, panel.preview);
    return (
      toolbar +
      `<div class="workbench"><section class="panel">${panel.left}</section>
      ${stage()}
      <aside class="panel">${panel.right}
        <div class="kicker">${kind === 'operator' ? 'Характеристики' : 'Поддержка · авто'}</div>
        ${rows(stats, build(p, kind, id).stats)}<p>В скобках — изменение от базы.</p>
      </aside></div>`
    );
  }
  function render(preserve = false) {
    const target = $('sub');
    const sectionsBefore = preserve
      ? [...target.querySelectorAll('.panel,.rail')].map((e) => [e.scrollLeft, e.scrollTop])
      : [];
    target.innerHTML =
      `<header class="hqNav"><button data-page="home">‹ Меню</button>
      <nav class="rail">${join(Object.entries(sections), ([key, text]) => button('section', key, text, page === key))}</nav><span class="crew">${roster.operator[p.operator].name} · ${p.droneId.toUpperCase()}</span></header>` +
      body();
    if (look) look.turntable = target.querySelector('.turntable');
    if (preserve)
      target.querySelectorAll('.panel,.rail').forEach((e, i) => {
        if (sectionsBefore[i]) [e.scrollLeft, e.scrollTop] = sectionsBefore[i];
      });
    const tree = target.querySelector('.techTree');
    const activeNode = tree?.querySelector('.path .on');
    if (activeNode) {
      const row = activeNode.getBoundingClientRect();
      const bounds = tree.getBoundingClientRect();
      const header = activeNode.parentElement.firstElementChild.offsetHeight;
      if (row.top < bounds.top + header || row.bottom > bounds.bottom)
        tree.scrollTop += row.top - bounds.top - header;
      if (row.left < bounds.left || row.right > bounds.right) tree.scrollLeft += row.left - bounds.left;
    }
    for (const rail of target.querySelectorAll('.rail')) {
      const selected = rail.querySelector('.on');
      if (selected && rail.scrollWidth > rail.clientWidth)
        rail.scrollLeft = selected.offsetLeft - (rail.clientWidth - selected.offsetWidth) / 2;
    }
  }
  function handle(action, value) {
    let write = false;
    const confirmed = pending !== null && pending === value;
    const cancellingBuy = action === 'cancel' && pending !== null;
    if (action !== 'zoom') pending = null;
    if (page === 'shop' || page === 'inventory') {
      const keys = catalog(p, kind, page);
      if (action === 'filter') {
        filter = value;
        inspect(keys.find((k) => !filter || parts[k].slot === filter));
      }
      if (action === 'inspect' && keys.includes(value)) inspect(value);
      if (action === 'confirmBuy' && page === 'shop' && part === value) pending = value;
    }
    if (action === 'section' && inHQ(value)) open(value, true);
    if (action === 'manage' || (action === 'recipe' && page === 'techTree')) {
      open('workshop', true);
      lab.choose(value, ownsPart(p, value) ? 'upgrade' : 'craft');
    } else if (action === 'study') {
      open('techTree', true);
      lab.handle('tech', value, page);
    } else if (page === 'techTree' || page === 'workshop') {
      write = lab.handle(action, value, page);
      render(!['section', 'mode'].includes(action));
      if (['recipe', 'tech', 'mode'].includes(action)) $('sub').querySelector('.workDetail').scrollTop = 0;
      return write;
    }
    if (action === 'trial' && page === 'trials') write = selectChallenge(p, value || null);
    if (action === 'skill' && page === 'skills') skill = value;
    if (action === 'claim' && ['tasks', 'rewards'].includes(page)) write = claim(p, value);
    if (page === 'skills' && owns(p, kind, id)) {
      if (action === 'learn') write = learn(p.units[kind][id], kind, value);
      if (action === 'resetSkills') write = resetSkills(p.units[kind][id]);
    }
    if (page === 'mutations') {
      if (action === 'mutation' && Object.hasOwn(mutations, value)) select('operator', value);
      if (action === 'stage') choice = Number(value);
      if (action === 'cancel') choice = null;
      if (
        action === 'mutate' &&
        owns(p, kind, id) &&
        Math.min(Number(value) + 1, 3) === Math.min(p.units.operator[id].mutationRank + 1, 3)
      ) {
        write = mutate(p.units.operator[id], id, value === '2' ? 'A' : value === '3' ? 'B' : null);
        choice = null;
      }
    }
    if (action === 'record' && page === 'archive') {
      record = value;
      resetOrbit();
      zoom = 1;
    }
    if (action === 'kind' && page !== 'mutations' && ['operator', 'drone'].includes(value)) select(value);
    if (action === 'unit' && page !== 'mutations' && roster[kind].some((x) => x.id === value))
      select(kind, value);
    if (action === 'slot' && Object.hasOwn(slots[kind], value)) {
      slot = value;
      part = null;
    }
    if (action === 'part' && (!value || parts[value]?.slot === slot)) part = value;
    if (action === 'cancel' && !cancellingBuy) part = null;
    if (action === 'remove' && page === 'inventory' && p.units[kind][id].loadout[slot]) part = '';
    if (action === 'zoom') {
      zoom = value === '0' ? 1 : clamp(zoom + Number(value) * 0.15, 0.7, 1.6);
      if (value === '0') resetOrbit();
      return false;
    }

    if (owns(p, kind, id)) {
      if (action === 'activate') write = selectUnit(p, kind, id);
      if (fitting(page) && part === value) {
        if (
          action === 'buy' &&
          (page === 'hq' || confirmed) &&
          !checkLoadout(kind, id, look.appearance.loadout, p).error
        )
          write = purchase(p, value);
        if (action === 'apply') write = equipPart(p, kind, id, slot, value || null);
      }
    }
    render(!['section', 'kind', 'unit', 'slot'].includes(action));
    if (['inspect', 'filter', 'part', 'cancel', 'confirmBuy'].includes(action)) {
      const detail = $('sub').querySelector('.workbench aside');
      if (detail) detail.scrollTop = 0;
    }
    if (['mutation', 'stage', 'skill'].includes(action)) $('sub').querySelector('aside.panel').scrollTop = 0;
    return write;
  }
  function preview() {
    if (!look) return {};
    if (look.kind === 'archive')
      return { workshop: 'archive', zoom, turntable: look.turntable, record: look.record };
    const { kind, entity, appearance } = look;
    return {
      zoom,
      turntable: look.turntable,
      workshop: kind,
      ...(kind === 'operator' ? { op: entity, operatorLook: appearance } : { droneLook: appearance }),
    };
  }
  return {
    open,
    render,
    handle,
    preview,
    magnify,
    staticPanel: () => !fitting(page) && page !== 'mutations' && !look?.record,
  };
}
