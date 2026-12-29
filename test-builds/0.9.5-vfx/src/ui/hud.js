import { routes as expeditionRoutes } from '../game/expedition.js';
import { obstacles } from '../game/physics.js';
import { terminals, sequence, lab } from '../game/underground.js';
import { objective } from '../game/campaign.js';
import { $ } from './dom.js';
import { TAU } from '../math.js';
import { extent, sites, gates } from '../game/sector.js';
const scale = 46 / extent;
const px = (x) => 50 + x * scale;
const pz = (z) => 50 + z * scale;
export function updateHUD(run) {
  if (!run) return;
  let r = run;
  const ability = $('ability');
  if (ability && r.stats) {
    const status =
      r.abilityTime > 0
        ? Math.ceil(r.abilityTime) + ' с'
        : r.abilityWait > 0
          ? Math.ceil(r.abilityWait) + ' с'
          : Math.ceil(r.stats.abilityCost) + ' Э';
    const label = r.op.ability + ' · ' + status;
    if (ability.textContent !== label) ability.textContent = label;
    ability.classList.toggle('ready', r.abilityWait <= 0 && r.energy >= r.stats.abilityCost);
    $('boost').textContent = 'Рывок ' + Math.floor(r.stamina);
  }
  if (r.droneLook) {
    const support =
      r.droneTime > 0
        ? { scout: 'ПОИСК', bastion: 'БАРЬЕР', medic: 'РЕМОНТ', harvester: 'СБОР' }[r.droneLook.id] +
          ' ' +
          Math.ceil(r.droneTime) +
          ' с'
        : 'через ' + Math.ceil(r.droneWait) + ' с';
    const label = r.droneLook.id.toUpperCase() + ' · ' + support + ' · ' + Math.floor(r.battery) + ' Э';
    if ($('support').textContent !== label) $('support').textContent = label;
  }
  $('wave').textContent = 'ВОЛНА ' + r.wave;
  $('goal').textContent = r.cleared + ' / ' + r.quota + ' ОЧИЩЕНО';
  $('phase').textContent = r.mode === 'mission' ? 'ЗАЩИТА СТАНЦИИ / 5 ВОЛН' : 'БЕСКОНЕЧНАЯ ЗАЩИТА';
  $('clock').textContent =
    String(Math.floor(r.time / 60)).padStart(2, '0') + ':' + String(Math.floor(r.time % 60)).padStart(2, '0');
  $('salvage').textContent = r.credits + ' CR';
  $('hp').textContent = Math.ceil(r.hp) + ' / ' + Math.ceil(r.maxhp);
  $('corehp').textContent = Math.ceil(r.core);
  $('energy').textContent = Math.ceil(r.energy);
  $('hpbar').style.width = (100 * r.hp) / r.maxhp + '%';
  $('corebar').style.width = r.core + '%';
  $('energybar').style.width = (100 * r.energy) / r.maxenergy + '%';
  $('flash').style.opacity = r.hurt > 0 ? 0.8 : 0;
  const hint =
    r.mode === 'expedition'
      ? 'Квадрат — цель · Бирюзовый — тайник'
      : r.free
        ? 'Исследование · выход через паузу'
        : r.sector === '00'
          ? 'Квадрат — цель · ◇ — защита'
          : r.sector === '03'
            ? 'Квадрат — цель · Круг — поле'
            : r.sector === '19'
              ? 'Квадрат — цель · Кольцо — защита'
              : r.sector === '12'
                ? 'Квадрат — цель · Круг — поле Разлома'
                : 'Бирюзовый — тайник · Оранжевый — угроза';
  if ($('hint').textContent !== hint) $('hint').textContent = hint;
  $('hint').classList.toggle('hidden', r.time > 9);
  let c = $('minimap').getContext('2d');
  if (!c) return;
  c.fillStyle = '#10212a';
  c.fillRect(0, 0, 100, 100);
  c.fillStyle = '#283e46';
  c.fillRect(px(-5.5), 4, 11 * scale, 92);
  c.fillRect(4, pz(-4), 92, 8 * scale);
  c.strokeStyle = '#66808a';
  c.strokeRect(4, 4, 92, 92);
  for (const o of obstacles) {
    c.fillStyle = o.kind === 'container' ? '#966949' : o.kind === 'tree' ? '#739259' : '#53676c';
    c.fillRect(px(o.x - o.w / 2), pz(o.z - o.d / 2), Math.max(1, o.w * scale), Math.max(1, o.d * scale));
  }
  for (const gate of gates) {
    c.fillStyle = r.incoming?.gate === gate ? '#ff7339' : '#b0a380';
    const wide = Math.abs(gate.z) === extent;
    c.fillRect(px(gate.x) - (wide ? 3 : 1), pz(gate.z) - (wide ? 1 : 3), wide ? 6 : 2, wide ? 2 : 6);
  }
  if (r.incoming) {
    c.strokeStyle = '#ff884c';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(px(r.incoming.x), pz(r.incoming.z), 3, 0, TAU);
    c.stroke();
    c.lineWidth = 1;
  }
  const target = objective(r);
  if (target) {
    $('phase').textContent =
      target.name + ' · ' + Math.ceil(Math.hypot(target.x - r.x, target.z - r.z)) + ' м';
    c.strokeStyle = '#ffae36';
    c.strokeRect(px(target.x) - 5, pz(target.z) - 5, 10, 10);
  } else if (r.mode === 'frontier')
    $('phase').textContent = 'ПОЛЕ ' + '◆'.repeat(r.clearedWave) + '◇'.repeat(5 - r.clearedWave);
  c.strokeStyle = '#63ffcd';
  if (r.free) {
    $('phase').textContent = 'Свободное исследование';
    $('wave').textContent = 'Сектор ' + r.sector;
    $('goal').textContent = 'Без волн и наград';
  } else if (r.mode === 'expedition') {
    const points = expeditionRoutes[r.sector].sites;
    let count = 0;
    points.forEach((site, i) => {
      if (r.surveyed & (1 << i)) count++;
      else c.strokeRect(px(site.x) - 2, pz(site.z) - 2, 4, 4);
    });
    $('wave').textContent = 'Тайники · ' + count + '/' + points.length;
    $('goal').textContent =
      (r.stage ? '✓' : '○') +
      ' Связь · ' +
      (r.surveyed ? '✓' : '○') +
      ' Груз · ' +
      (r.result ? '✓' : '○') +
      ' Штаб';
    $('salvage').textContent = 'Сектор ' + r.sector;
  } else if (r.sector === '00') {
    if (!target) $('phase').textContent = 'Останови Ядро ZERO';
    $('wave').textContent = 'Узел · ' + r.stage + '/3';
    const unit = r.enemies.find((e) => e.kind === 'zero');
    if (unit) $('goal').textContent = unit.barrier ? '◇ Нулевой · защита' : '○ Нулевой · открыт';
  } else if (r.sector === '12') {
    if (r.mode === 'transmitter' && r.stage === 1 && !target) {
      $('phase').textContent = 'Сканирование · ' + Math.floor(r.labRange) + ' м';
      c.beginPath();
      c.arc(px(lab.x), pz(lab.z), r.labRange * scale, 0, TAU);
      c.stroke();
    }
    if (r.mode === 'depth' && r.stage) {
      $('phase').textContent = r.stage === 4 ? 'Нейтрализуй Резонатор' : '● ▲ ◆ · ' + (r.stage - 1) + '/3';
      c.font = '10px sans-serif';
      terminals.forEach((p, i) => {
        c.fillStyle = i === sequence[r.stage - 1] ? '#ffbf57' : '#fff';
        c.fillText(p.name, px(p.x) - 4, pz(p.z) + 3);
      });
    }
    if (r.inField) $('phase').textContent += ' · ⚡ +25%';
    for (const f of r.fields) {
      c.strokeStyle = '#bd91ff';
      c.beginPath();
      c.arc(px(f.x), pz(f.z), 3 * scale, 0, TAU);
      c.stroke();
    }
  } else if (r.sector === '03') {
    $('wave').textContent = r.mode === 'zero' ? '◆ ▲ ● · ' + r.stage + '/3' : 'Сектор 03 · ' + r.stage + '/3';
    if (!target) $('phase').textContent = 'Орбитальный резонанс';
    if (r.chilled || r.pulsing)
      $('goal').textContent = [r.chilled ? 'Скорость −25%' : '', r.pulsing ? 'Заряд −50%' : '']
        .filter(Boolean)
        .join(' · ');
    for (const e of r.enemies)
      if (e.radius) {
        c.strokeStyle = e.kind === 'frost' ? '#adc9d6' : '#d9bd78';
        c.beginPath();
        c.arc(px(e.x), pz(e.z), e.radius * scale, 0, TAU);
        c.stroke();
      }
  } else if (r.sector === '19') {
    if (!target) $('phase').textContent = 'Останови Хранителя';
    $('wave').textContent = r.mode === 'circuit' ? 'Контуры ' + r.stage + '/3' : 'Сектор 19';
    let time = 0;
    for (const e of r.enemies)
      if (e.fieldTime > 0) {
        time = Math.max(time, e.fieldTime);
        c.strokeStyle = e.kind === 'crystal' ? '#ffcd61' : '#bc9165';
        c.beginPath();
        c.arc(px(e.x), pz(e.z), e.kind === 'crystal' ? 3 : 5 * scale, 0, TAU);
        c.stroke();
      }
    if (time) $('goal').textContent = 'Защита · ' + Math.ceil(time) + ' с';
  } else
    sites.forEach((site, i) => {
      if (r.surveyed & (1 << i)) return;
      c.strokeRect(px(site.x) - 2, pz(site.z) - 2, 4, 4);
    });
  c.fillStyle = '#e7c47d';
  c.beginPath();
  c.arc(50, 50, 5, 0, TAU);
  c.fill();
  c.fillStyle = '#9bd3a1';
  for (const e of r.enemies) c.fillRect(px(e.x) - 1, pz(e.z) - 1, 3, 3);
  c.fillStyle = '#ffe2a1';
  for (const a of r.cells) c.fillRect(px(a.x), pz(a.z), 2, 2);
  if (r.scan > 0) {
    if (r.abilityTime > 0 && r.op.id === 'echo') {
      c.strokeStyle = '#51e3d6';
      for (const o of obstacles)
        if (Math.hypot(o.x - r.x, o.z - r.z) < r.scan)
          c.strokeRect(px(o.x - o.w / 2), pz(o.z - o.d / 2), o.w * scale, o.d * scale);
    }
    c.fillStyle = '#73fff4';
    for (const a of r.cells)
      if (Math.hypot(a.x - r.x, a.z - r.z) < r.scan) c.fillRect(px(a.x) - 2, pz(a.z) - 2, 5, 5);
    c.strokeStyle = '#7edacf';
    c.beginPath();
    c.arc(px(r.x), pz(r.z), r.scan * scale, 0, TAU);
    c.stroke();
  }
  c.save();
  c.translate(px(r.x), pz(r.z));
  c.rotate(-r.yaw);
  c.fillStyle = '#c9f8ff';
  c.beginPath();
  c.moveTo(0, -5);
  c.lineTo(3.5, 3);
  c.lineTo(0, 2);
  c.lineTo(-3.5, 3);
  c.closePath();
  c.fill();
  c.restore();
}
