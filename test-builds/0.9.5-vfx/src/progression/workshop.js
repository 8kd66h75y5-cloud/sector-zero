import { award } from './challenges.js';
import { technologies, recipes, resources } from './technology.js';
import { addPart, ownsPart } from './catalog.js';

export function wallet(p) {
  return resources.map((k) => (k === 'credits' ? p.credits : p.materials[k]));
}
function recycleBlock(p, item, recipe) {
  if (
    !recipe.recycle ||
    (item.itemId === 'vanguard-mk3' && p.progress.ledger.tactical.opened) ||
    (item.itemId === 'scout-pack' && p.progress.fieldRewards)
  )
    return 'Уникальная награда';
  if (item.locked) return 'Снимите замок с предмета';
  for (const units of Object.values(p.units)) {
    for (const [id, u] of Object.entries(units)) {
      if (Object.values(u.loadout).includes(item.itemId)) return 'Установлено · ' + id.toUpperCase();
    }
  }
  // A starter part cannot be removed until the player has a permanent way to replace it.
  if (!p.blueprints.includes(item.itemId)) return 'Сначала изучите чертёж для восстановления';
  return '';
}
export function quote(p, action, id) {
  const q = { id, action, revision: p.workshop.revision, cost: null, refund: null, error: '' };
  const deny = (error) => ({ ...q, error });
  if (action === 'research') {
    const t = technologies.find((x) => x.id === id);
    if (!t) return deny('Нет технологии');
    if (p.technologies.includes(id)) return deny('Изучено');
    if (t.previous && !p.technologies.includes(t.previous))
      return deny('Сначала изучите «' + technologies.find((x) => x.id === t.previous).name + '»');
    q.cost = t.cost;
  } else {
    if (typeof id !== 'string' || !Object.hasOwn(recipes, id)) return deny('Нет рецепта');
    const recipe = recipes[id],
      item = p.inventory.find((x) => x.itemId === id);
    if (action === 'craft') {
      if (!recipe.craft) return deny('Награда за 15-ю волну');
      if (ownsPart(p, id)) return deny('В инвентаре');
      if (!p.blueprints.includes(id)) return deny('Требуется чертёж');
      q.cost = recipe.craft;
    } else if (!item) return deny('Нет в инвентаре');
    else if (action === 'upgrade') {
      if (item.upgradeRank >= 3) return deny('Максимальный ранг');
      q.cost = recipe.upgrade.map((n) => n * (item.upgradeRank + 1));
    } else if (action === 'recycle') {
      q.refund = recipe.recycle;
      q.error = recycleBlock(p, item, recipe);
    } else if (action !== 'lock') return deny('Неизвестное действие');
  }
  const balance = wallet(p);
  if (q.cost?.some((n, i) => n > balance[i])) return deny('Недостаточно ресурсов');
  return q;
}

// Re-quote from the current save and stage all changes before committing the transaction.
export function execute(p, request, confirmed = false) {
  if (!request || request.revision !== p.workshop.revision || request.error) return false;
  const { id, action } = request;
  const q = quote(p, action, id);
  if (q.error || (action === 'recycle' && confirmed !== true)) return false;
  const next = {
    inventory: p.inventory.slice(),
    materials: { ...p.materials },
    workshop: { ...p.workshop, revision: p.workshop.revision + 1 },
  };
  const balance = wallet(p).map((n, i) => n - (q.cost?.[i] ?? 0) + (q.refund?.[i] ?? 0));
  if (balance.some((n) => !Number.isSafeInteger(n) || n < 0)) return false;
  resources.forEach((key, i) => {
    if (key === 'credits') next.credits = balance[i];
    else next.materials[key] = balance[i];
  });
  if (action === 'research') {
    const t = technologies.find((x) => x.id === id);
    next.technologies = [...p.technologies, id];
    if (t.blueprint) next.blueprints = [...p.blueprints, t.blueprint];
  } else if (action === 'craft') {
    if (!addPart(next, id)) return false;
  } else {
    const i = next.inventory.findIndex((x) => x.itemId === id);
    const item = next.inventory[i];
    if (action === 'recycle') next.inventory.splice(i, 1);
    if (action === 'upgrade') next.inventory[i] = { ...item, upgradeRank: item.upgradeRank + 1 };
    if (action === 'lock') next.inventory[i] = { ...item, locked: !item.locked };
  }
  if (['craft', 'upgrade', 'recycle'].includes(action)) next.workshop[action]++;
  Object.assign(p, next);
  if (action === 'craft') award(p, 'craft');
  return true;
}
