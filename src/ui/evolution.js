import { skills, mutations } from '../progression/evolution.js';
import { level } from '../progression/catalog.js';

// Stage C exposes requirements and actual personal XP. Allocation belongs to stage D.
export function skillTree(unit, kind, selection, button) {
  const personal = level(unit.xp);
  const nodes = skills.filter((skill) => skill.kind === kind);
  const selected = nodes.find((skill) => skill.id === selection) ?? nodes[0];
  const previous = nodes.find((skill) => skill.id === selected.previous);
  const paths = [...new Set(nodes.map((skill) => skill.branch))].map((branch) => {
    const chain = nodes.filter((skill) => skill.branch === branch);
    return `<div class="path"><h4>${branch}</h4>${chain.map((skill) =>
      button('skill', skill.id, `<small>Ур. ${skill.level}</small>${skill.name}`,
        skill === selected, false, personal < skill.level ? 'later' : '')).join('')}</div>`;
  }).join('');
  return `<div class="lab study">
    <section class="panel techTree">${paths}</section>
    <aside class="panel workDetail"><div class="kicker">Предпросмотр · ${selected.branch}</div>
    <h3>${selected.name}</h3><p>${selected.description}</p>
    <div class="reading">Уровень<b>${personal} / ${selected.level}</b></div>
    <div class="reading">Очки за уровни<b>${Math.floor(personal / 2)} / 15</b></div>
    ${previous ? button('skill', previous.id, 'Предыдущий · ' + previous.name) : ''}
    <p>Изучение пока недоступно. Бонусы не применяются.</p></aside></div>`;
}

export function mutationGuide(selection, button) {
  const record = mutations[selection];
  const rows = [...record.ranks, ...Object.values(record.paths)];
  const names = ['5', '10', '15 · A', '15 · B'];
  return `<div class="lab"><section class="panel recipeList">
    ${Object.entries(mutations).map(([id, item]) =>
      button('mutation', id, `<b>${id.toUpperCase()}</b><small>${item.name}</small>`,
        id === selection, false, 'wide part')).join('')}</section>
    <aside class="panel workDetail"><div class="kicker">Справочник · Оператор пока недоступен</div>
    <h3>${record.name}</h3><p>${record.description}</p>
    ${rows.map((entry,i) => `<article><b>Ур. ${names[i]} · ${entry.name}</b><p>${entry.description}</p></article>`).join('')}
    <small>На уровне 15 выбирается одна специализация.</small></aside></div>`;
}
