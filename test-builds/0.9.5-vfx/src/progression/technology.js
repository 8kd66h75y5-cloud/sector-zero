// Cost columns match GDD 1.2. CR never comes back from recycling.
export const resources = ['scrap', 'circuits', 'polymer', 'crystal', 'credits'];
export const resourceNames = ['Металлолом', 'Схемы', 'Полимер', 'Кристаллы', 'CR'];
function recipe(stat, step, craft, upgrade, recycle) {
  return { stat, step, craft, upgrade, recycle };
}
export const recipes = {
  'rotor-r2': recipe('speed', 2, [24, 8, 0, 0, 120], [10, 3, 0, 0, 50], [10, 3, 0, 0, 0]),
  'cell-a2': recipe('autonomy', 2, [16, 10, 0, 0, 100], [6, 4, 0, 0, 40], [6, 4, 0, 0, 0]),
  trio: recipe('vision', 2, [12, 12, 4, 0, 110], [4, 5, 2, 0, 45], [4, 5, 1, 0, 0]),
  'field-mk2': recipe('defense', 2, [22, 2, 12, 0, 130], [9, 1, 5, 0, 55], [9, 0, 5, 0, 0]),
  'scout-pack': recipe('capacity', 1, [8, 2, 12, 0, 60], [3, 1, 5, 0, 25], [3, 0, 5, 0, 0]),
  'vanguard-mk3': recipe('defense', 3, [45, 8, 30, 2, 350], [18, 3, 12, 1, 100], [18, 3, 12, 0, 0]),
  aurora: recipe('energy', 3, null, [20, 15, 0, 3, 150], null),
};
export const branches = { engineering: 'Инженерия', energy: 'Энергетика', anomaly: 'Исследование аномалий' };
function path(branch, rows) {
  return rows.map(([id, name, description, cost, bonus], i) => ({
    id,
    name,
    description,
    cost,
    branch,
    previous: rows[i - 1]?.[0] ?? null,
    ...bonus,
  }));
}
export const technologies = [
  ...path('engineering', [
    [
      'reinforce',
      'Усиление каркаса',
      'Оператор · прочность +5',
      [3, 1, 0, 0, 10],
      { operator: { flat: { hp: 5 } } },
    ],
    ['visor', 'Бронестекло', 'Чертёж шлема Field MK2', [4, 2, 2, 0, 20], { blueprint: 'field-mk2' }],
    [
      'rig',
      'Разгрузочная система',
      'Чертёж рюкзака Scout pack',
      [5, 3, 2, 0, 30],
      { blueprint: 'scout-pack' },
    ],
    [
      'armor',
      'Композитная броня',
      'Оператор · защита +5',
      [8, 4, 4, 0, 45],
      { operator: { flat: { defense: 5 } } },
    ],
    [
      'heavy',
      'Тяжёлый экзокостюм',
      'Чертёж костюма Vanguard MK3',
      [12, 6, 6, 1, 70],
      { blueprint: 'vanguard-mk3' },
    ],
  ]),
  ...path('energy', [
    ['battery', 'Двойная ячейка', 'Чертёж батареи Cell A2', [3, 1, 0, 0, 10], { blueprint: 'cell-a2' }],
    ['drive', 'Роторный привод', 'Чертёж роторов Rotor R2', [4, 2, 0, 0, 20], { blueprint: 'rotor-r2' }],
    [
      'charge',
      'Конденсаторы',
      'Оператор · энергия +8%',
      [5, 3, 2, 0, 30],
      { operator: { percent: { energy: 8 } } },
    ],
    [
      'cruise',
      'Крейсерский режим',
      'Дрон · скорость +10%',
      [8, 4, 4, 0, 45],
      { drone: { percent: { speed: 10 } } },
    ],
    [
      'reserve',
      'Резервный контур',
      'Дрон · энергия +10%',
      [12, 6, 6, 1, 70],
      { drone: { percent: { energy: 10 } } },
    ],
  ]),
  ...path('anomaly', [
    ['signal', 'Поиск сигнала', 'Дрон · обзор +5%', [3, 1, 0, 0, 10], { drone: { percent: { vision: 5 } } }],
    ['optic', 'Тройной спектр', 'Чертёж сенсора Trio', [4, 2, 1, 0, 20], { blueprint: 'trio' }],
    [
      'focus',
      'Резонансный визор',
      'Оператор · обзор +8%',
      [5, 3, 2, 0, 30],
      { operator: { percent: { vision: 8 } } },
    ],
    [
      'field',
      'Стабилизация поля',
      'Дрон · автономность +8%',
      [8, 4, 4, 0, 45],
      { drone: { percent: { autonomy: 8 } } },
    ],
    [
      'shield',
      'Экранирование',
      'Дрон · защита +12%',
      [12, 6, 6, 1, 70],
      { drone: { percent: { defense: 12 } } },
    ],
  ]),
];
export function validResearch(p) {
  if (!Array.isArray(p.technologies) || !Array.isArray(p.blueprints)) return false;
  const seen = new Set(),
    prints = new Set();
  for (const id of p.technologies) {
    const t = technologies.find((x) => x.id === id);
    if (!t || seen.has(id) || (t.previous && !seen.has(t.previous))) return false;
    seen.add(id);
    if (t.blueprint) prints.add(t.blueprint);
  }
  return p.blueprints.length === prints.size && p.blueprints.every((id) => prints.delete(id));
}
