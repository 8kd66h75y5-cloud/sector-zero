import { branches, technologies, recipes, resourceNames } from '../progression/technology.js';
import { prize } from '../progression/challenges.js';
import { wallet, quote, execute } from '../progression/workshop.js';
import { parts, slots, rankOf, build, partEffect, checkLoadout } from '../progression/catalog.js';

const modes = { craft: 'Создание', upgrade: 'Улучшение', recycle: 'Переработка' };
const verbs = { craft: 'Создать', upgrade: 'Улучшить', recycle: 'Переработать', research: 'Изучить' };
const labels = {
  speed: 'Скорость',
  energy: 'Энергия',
  defense: 'Защита',
  vision: 'Обзор',
  autonomy: 'Автономность',
  capacity: 'Вместимость',
};
const fmt = (n) => Number(n.toFixed(3));
function costLine(p, q) {
  const amounts = q.refund ?? q.cost;
  if (!amounts) return '';
  const have = wallet(p);
  return (
    '<div class="bill">' +
    amounts
      .map((n, i) =>
        n
          ? `<span class="${!q.refund && n > have[i] ? 'danger' : ''}">${resourceNames[i]} <b>${q.refund ? '+' : ''}${n}</b>${q.refund ? '' : ' / ' + have[i]}</span>`
          : '',
      )
      .join('') +
    '</div>'
  );
}
function effects(id, rank) {
  const effect = partEffect(id, rank);
  return ['flat', 'percent']
    .flatMap((type) =>
      Object.entries(effect[type] ?? {}).map(
        ([k, n]) => labels[k] + ' ' + (n > 0 ? '+' : '') + n + (type === 'percent' ? '%' : ''),
      ),
    )
    .join(' · ');
}
function comparison(p, id, rank) {
  const slot = parts[id].slot,
    kind = Object.hasOwn(slots.operator, slot) ? 'operator' : 'drone';
  const active = p[kind + 'Id'],
    unit = p.units[kind][active];
  const proposed = { loadout: { ...unit.loadout, [slot]: id } };
  const next = {
    ...p,
    inventory: [...p.inventory.filter((x) => x.itemId !== id), { itemId: id, upgradeRank: rank }],
  };
  const { load, capacity, error } = checkLoadout(kind, active, proposed.loadout, next);
  const before = build(p, kind, active).stats,
    after = build(next, kind, active, proposed);
  const keys = [
    recipes[id].stat,
    ...Object.keys(after.stats).filter((k) => k !== recipes[id].stat && after.stats[k] !== before[k]),
  ];
  return (
    `<div class="kicker">${active.toUpperCase()} · ${slots[kind][slot]} · ${load}/${capacity}</div>
 ${error ? '<p class="danger">' + error + '</p>' : ''}` +
    keys
      .map(
        (k) =>
          `<div class="reading">${labels[k]}<b>${fmt(before[k])} → ${fmt(after.stats[k])}${after.limited.includes(k) ? ' · лимит' : ''}</b></div>`,
      )
      .join('')
  );
}
export function createWorkshop(p, button) {
  let node = technologies[0].id,
    id = 'cell-a2',
    mode = 'craft',
    pending = null,
    notice = '';
  function clear() {
    pending = null;
    notice = '';
  }
  function choose(part, target) {
    clear();
    id = part;
    mode = target;
  }
  function command(q) {
    if (q.error) return `<p class="blocked">${q.error}</p>`;
    if (pending) {
      const recycle = pending.action === 'recycle';
      const warning = recycle
        ? '<p class="danger">Предмет будет разобран. Затраты на улучшения не возвращаются. Чертёж сохранится.</p>'
        : '';
      const label = recycle ? 'Подтвердить разбор' : 'Подтвердить +' + (rankOf(p, id) + 1);
      return (
        warning +
        button('cancelWork', '', 'Отмена') +
        button('confirmWork', pending.revision, label, false, false, 'primary')
      );
    }
    return button('work', q.action, verbs[q.action], false, false, 'primary');
  }
  function tree() {
    const columns = Object.entries(branches)
      .map(([key, title]) => {
        const nodes = technologies.filter((t) => t.branch === key);
        return (
          `<div class="path"><h4>${title}<small>${nodes.filter((t) => p.technologies.includes(t.id)).length} / ${nodes.length}</small></h4>` +
          nodes
            .map((t, i) => {
              const learned = p.technologies.includes(t.id),
                locked = t.previous && !p.technologies.includes(t.previous);
              return button(
                'tech',
                t.id,
                `<small>${i + 1} · ${learned ? 'Изучено' : locked ? 'Закрыто' : 'Открыто'}</small>${t.name}`,
                node === t.id,
                false,
                learned ? 'learned' : locked ? 'later' : '',
              );
            })
            .join('') +
          '</div>'
        );
      })
      .join('');
    const t = technologies.find((x) => x.id === node),
      q = quote(p, 'research', node);
    const known = p.technologies.includes(node);
    return `<section class="panel techTree">${columns}</section>
  <aside class="panel workDetail"><div class="kicker">${branches[t.branch]} · ${p.technologies.length}/15</div>
  <h3>${t.name}</h3>
  ${t.previous && !p.technologies.includes(t.previous) ? button('tech', t.previous, 'Требуется · ' + technologies.find((x) => x.id === t.previous).name) : ''}<p>${t.description}</p>
  ${t.blueprint ? '<p>' + effects(t.blueprint, 0) + '</p>' : ''}
  ${known ? '<p class="learned">✓ Изучено</p>' : costLine(p, { cost: t.cost }) + command(q)}
  ${known && t.blueprint ? button('recipe', t.blueprint, 'В мастерскую') : ''}
  <p>Изучайте узлы сверху вниз. Направления независимы.</p></aside>`;
  }
  function shop() {
    const list = Object.keys(recipes)
      .map((key) => {
        const item = p.inventory.find((x) => x.itemId === key);
        const status = item
          ? (item.locked ? 'Замок · ' : '') + '+' + item.upgradeRank
          : key === 'aurora'
            ? 'Волна 15'
            : p.blueprints.includes(key)
              ? 'Чертёж есть'
              : 'Нет чертежа';
        return button(
          'recipe',
          key,
          `<b>${parts[key].name}</b><small>${status}</small>`,
          key === id,
          false,
          'part wide',
        );
      })
      .join('');
    const item = p.inventory.find((x) => x.itemId === id),
      rank = rankOf(p, id),
      q = quote(p, mode, id);
    const target = mode === 'upgrade' && item ? Math.min(rank + 1, 3) : rank;
    const tech = technologies.find((t) => t.blueprint === id);
    const learn = tech && !p.blueprints.includes(id);
    const price = q.cost ?? (mode === 'craft' ? recipes[id].craft : null);
    return `<section class="panel recipeList">${list}</section>
  <aside class="panel workDetail">
  <div class="toolTitle"><h3>${parts[id].name} ${item ? '+' + rank : ''}</h3>
  ${item ? button('lock', id, item.locked ? 'Снять замок' : 'Закрепить') : ''}</div>
  ${item ? `<div class="upgradeSteps" aria-label="Ранг ${rank} из 3">${[1, 2, 3].map((n) => `<span class="${rank >= n ? 'filled' : ''}">+${n}</span>`).join('')}</div>` : ''}
  <p>${target > rank ? 'После улучшения до +' + target + ' · ' : ''}${effects(id, target)}</p>
  ${price || q.refund ? '<div class="kicker">' + (q.refund ? 'Возврат · без CR' : 'Затраты / в наличии') + '</div>' : ''}
  ${costLine(p, { ...q, cost: price })}
  ${mode === 'recycle' ? '' : comparison(p, id, target)}
  <div class="workCommand">${command(q)}
  ${learn ? button('study', tech.id, 'К чертежу') : ''}</div>
  ${notice ? '<p role="status" class="learned">' + notice + '</p>' : ''}
  </aside>`;
  }
  function body(page) {
    const research = page === 'techTree';
    return `<div class="rail resources">${wallet(p)
      .map((n, i) => `<span>${resourceNames[i]} <b>${n}</b></span>`)
      .join('')}</div>
    ${
      research
        ? ''
        : '<div class="rail modes">' +
          Object.entries(modes)
            .map(([k, label]) => button('mode', k, label, k === mode))
            .join('') +
          '</div>'
    }
    <div class="lab ${research ? 'study' : ''}">${research ? tree() : shop()}</div>`;
  }
  function handle(action, value, page) {
    const prior = pending;
    clear();
    if (action === 'tech') node = value;
    if (action === 'recipe') id = value;
    if (action === 'mode') mode = value;
    if (action === 'confirmWork') {
      if (!prior || prior.revision !== Number(value) || prior.id !== id) return false;
      const ok = execute(p, prior, true);
      if (ok) notice = prior.action === 'recycle' ? 'Деталь переработана' : 'Улучшено до +' + rankOf(p, id);
      return ok;
    }
    if (action === 'lock') return execute(p, quote(p, 'lock', id));
    if (action !== 'work') return false;
    const q = page === 'techTree' ? quote(p, 'research', node) : quote(p, mode, id);
    if (q.action !== value || q.error) return false;
    if (q.action === 'upgrade' || q.action === 'recycle') {
      pending = q;
      return false;
    }
    const trial =
      q.action === 'craft' && p.progress.challenges?.active === 'craft'
        ? prize(p.progress.challenges.craft)
        : null;
    const ok = execute(p, q);
    if (ok && q.action === 'craft')
      notice = 'Деталь в инвентаре' + (trial ? ' · Испытание пройдено · +' + trial.label : '');
    return ok;
  }
  return { body, handle, choose, clear };
}
