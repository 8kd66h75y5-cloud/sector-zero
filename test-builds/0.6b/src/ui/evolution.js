import { skills, mutations } from '../progression/evolution.js';
import { level } from '../progression/catalog.js';

import { canLearn, points, mutate } from '../progression/talents.js';

export function skillTree(unit, kind, selection, button, locked) {
  const learned = unit.unlockedSkillIds;
  const personal = level(unit.xp);
  const nodes = skills.filter((skill) => skill.kind === kind);
  const selected = nodes.find((skill) => skill.id === selection) ?? nodes[0];
  const previous = nodes.find((skill) => skill.id === selected.previous);
  const paths = [...new Set(nodes.map((skill) => skill.branch))]
    .map((branch) => {
      const chain = nodes.filter((skill) => skill.branch === branch);
      return `<div class="path"><h4>${branch}</h4>${chain
        .map((skill) =>
          button(
            'skill',
            skill.id,
            `<small>${learned.includes(skill.id) ? 'Изучено' : 'Ур. ' + skill.level}</small>${skill.name}`,
            skill === selected,
            false,
            learned.includes(skill.id) ? 'learned' : canLearn(unit, kind, skill.id) && !locked ? '' : 'later',
          ),
        )
        .join('')}</div>`;
    })
    .join('');
  return `<div class="lab study">
    <section class="panel techTree">${paths}</section>
    <aside class="panel workDetail"><div class="kicker">${selected.branch}</div>
    <h3>${selected.name}</h3><p>${selected.description}</p>
    <div class="reading">Уровень<b>${personal} / ${selected.level}</b></div>
    <div class="reading">Свободно очков<b>${points(unit)} / ${Math.floor(personal / 2)}</b></div>
    ${previous ? button('skill', previous.id, 'Предыдущий · ' + previous.name) : ''}
    <div class="workCommand">
    ${button(
      'learn',
      selected.id,
      learned.includes(selected.id) ? 'Изучено' : 'Изучить · 1 очко',
      false,
      locked || !canLearn(unit, kind, selected.id),
      'primary',
    )}
    ${button('resetSkills', kind, 'Сбросить бесплатно', false, locked || !learned.length)}
    </div><small>За каждый второй личный уровень даётся одно очко.</small></aside></div>`;
}

export function mutationPanel(unit, id, choice, locked, button) {
  const m = mutations[id];
  const steps = [...m.ranks, m.paths.A, m.paths.B];
  const selected =
    choice ?? (unit.mutationRank === 3 && unit.mutationPath === 'B' ? 3 : Math.min(2, unit.mutationRank));
  const rank = Math.min(selected + 1, 3),
    path = selected === 2 ? 'A' : selected === 3 ? 'B' : null;
  const preview = choice === null ? unit : { ...unit, mutationRank: rank, mutationPath: path };
  const valid = !locked && rank === Math.min(unit.mutationRank + 1, 3) && mutate({ ...unit }, id, path);
  return {
    preview,
    left: `<div class="kicker">${m.name} · Ранг ${unit.mutationRank} / 3</div><p>${m.description}</p>
    ${steps
      .map((x, i) =>
        button(
          'stage',
          i,
          `${['1', '2', '3A', '3B'][i]} · ${x.name}
    ${(i < 2 ? unit.mutationRank > i : unit.mutationPath === (i === 2 ? 'A' : 'B')) ? '✓' : ''}`,
          i === choice,
          false,
          'wide',
        ),
      )
      .join('')}`,
    right: `<div class="workDetail"><div class="kicker">${choice === null ? 'Развитие' : 'Примерка'} · Ур. ${rank * 5}</div>
    <h3>${steps[selected].name}</h3><p>${steps[selected].description}</p>
    ${button('mutate', selected, unit.mutationRank === 3 && path ? 'Сменить путь' : 'Применить', false, !valid, 'primary wide')}
    ${button('cancel', '', 'К текущему виду', false, choice === null, 'wide')}
    <p>Ранги открываются на уровнях 5, 10 и 15. Смена пути бесплатна.</p>
    <small>Пути · ${m.paths.A.name} / ${m.paths.B.name}</small></div>`,
  };
}
