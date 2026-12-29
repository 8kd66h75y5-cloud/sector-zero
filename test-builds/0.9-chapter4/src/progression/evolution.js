// Each branch is ordered from its first node to its final upgrade (GDD v1.1).
function chain(kind, branch, nodes) {
  return nodes.map(([id, name, description, percent], i) => ({
    id, kind, branch, name, description, percent,
    level: (i + 1) * 2,
    previous: nodes[i - 1]?.[0] ?? null,
  }));
}

export const skills = [
  ...chain('operator', 'Выносливость', [
    ['endurance.reserve', 'Резерв', 'Выносливость +10%', { stamina: 10 }],
    ['endurance.recovery', 'Восстановление', 'Восстановление выносливости +12%', { staminaRegen: 12 }],
    ['endurance.guard', 'Стойкость', 'Максимум HP +8%', { hp: 8 }],
    ['endurance.economy', 'Экономный шаг', 'Расход выносливости −10%', { staminaCost: -10 }],
    ['endurance.survivor', 'Адаптация', 'Максимум HP +10%, выносливость +5%', { hp: 10, stamina: 5 }],
  ]),
  ...chain('operator', 'Энергия', [
    ['energy.capacity', 'Ёмкость', 'Максимум энергии +10%', { energy: 10 }],
    ['energy.flow', 'Поток', 'Восстановление энергии +10%', { regen: 10 }],
    ['energy.efficiency', 'Эффективность', 'Стоимость способности −8%', { abilityCost: -8 }],
    ['energy.focus', 'Концентрация', 'Перезарядка способности −8%', { cooldown: -8 }],
    ['energy.mastery', 'Мастерство', 'Эффект личной способности +12%', { abilityEffect: 12 }],
  ]),
  ...chain('operator', 'Синхронизация', [
    ['link.signal', 'Связь', 'Радиус поддержки дрона +10%', { radius: 10 }],
    ['link.survey', 'Поиск', 'Радиус поиска ресурсов +10%', { search: 10 }],
    ['link.repair', 'Стабилизация', 'Эффект ремонта +8%', { repair: 8 }],
    ['link.relay', 'Ретрансляция', 'Энергорасход дрона −8%', { droneCost: -8 }],
    ['link.unity', 'Единая система', 'Эффект поддержки дрона +12%', { support: 12 }],
  ]),
  ...chain('drone', 'Манёвренность', [
    ['flight.rotor', 'Ровный полёт', 'Скорость +8%', { speed: 8 }],
    ['flight.balance', 'Баланс', 'Манёвренность +10%', { maneuver: 10 }],
    ['flight.optic', 'Горизонт', 'Обзор +10%', { vision: 10 }],
    ['flight.glide', 'Плавный ход', 'Энергорасход полёта −8%', { flightCost: -8 }],
    ['flight.vector', 'Вектор', 'Скорость +10%, манёвренность +5%', { speed: 10, maneuver: 5 }],
  ]),
  ...chain('drone', 'Автономность', [
    ['power.cell', 'Резерв ячейки', 'Автономность +10%', { autonomy: 10 }],
    ['power.regulator', 'Регулятор', 'Энергорасход −8%', { droneCost: -8 }],
    ['power.shield', 'Панели', 'Защита +10%', { defense: 10 }],
    ['power.reserve2', 'Запас энергии', 'Максимум энергии +10%', { energy: 10 }],
    ['power.endurance2', 'Длительный режим', 'Автономность +12%', { autonomy: 12 }],
  ]),
  ...chain('drone', 'Поддержка', [
    ['utility.module', 'Модуль', 'Эффект поддержки +8%', { support: 8 }],
    ['utility.gather', 'Сбор', 'Эффективность сбора +10%', { gather: 10 }],
    ['utility.maintain', 'Обслуживание', 'Эффект ремонта +10%', { repair: 10 }],
    ['utility.zone', 'Поле', 'Радиус поддержки +10%', { radius: 10 }],
    ['utility.specialist', 'Специалист', 'Эффект способности класса +12%', { classEffect: 12 }],
  ]),
];
export const mutations = {
  atlas: {
    name: 'Бастион',
    description: 'Кристаллический покров временно усиливает защиту.',
    ranks: [
      { name: 'Уплотнение', description: 'Длительность покрова +10%', percent: { abilityDuration: 10 } },
      { name: 'Стабилизация', description: 'Расход энергии покрова −10%', percent: { abilityCost: -10 } },
    ],
    paths: {
      A: {
        name: 'Монолит',
        description: 'Защита покрова +15%, скорость во время действия −5%',
        percent: { abilityDefense: 15, abilitySpeed: -5 },
      },
      B: {
        name: 'Гибкие грани',
        description: 'Длительность покрова +20%, эффект защиты −5%',
        percent: { abilityDuration: 20, abilityDefense: -5 },
      },
    },
  },
  echo: {
    name: 'Резонанс',
    description: 'Резонансное сканирование подсвечивает ресурсы и препятствия.',
    ranks: [
      { name: 'Настройка', description: 'Радиус сканирования +10%', percent: { abilityRadius: 10 } },
      { name: 'Чистый сигнал', description: 'Расход энергии сканирования −10%', percent: { abilityCost: -10 } },
    ],
    paths: {
      A: {
        name: 'Дальний отклик',
        description: 'Радиус сканирования +20%, длительность −10%',
        percent: { abilityRadius: 20, abilityDuration: -10 },
      },
      B: {
        name: 'Точный отклик',
        description: 'Длительность сканирования +20%, радиус −5%',
        percent: { abilityDuration: 20, abilityRadius: -5 },
      },
    },
  },
  chimera: {
    name: 'Симбиоз',
    description: 'Энергетическое восстановление преобразует энергию в HP.',
    ranks: [
      { name: 'Равновесие', description: 'Эффект восстановления +10%', percent: { abilityEffect: 10 } },
      { name: 'Согласование', description: 'Стоимость способности −10%', percent: { abilityCost: -10 } },
    ],
    paths: {
      A: {
        name: 'Симбионт',
        description: 'Восстановление +20%, стоимость энергии +10%',
        percent: { abilityEffect: 20, abilityCost: 10 },
      },
      B: {
        name: 'Стабильное ядро',
        description: 'Стоимость энергии −15%, восстановление −5%',
        percent: { abilityCost: -15, abilityEffect: -5 },
      },
    },
  },
};
