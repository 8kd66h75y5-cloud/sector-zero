import { $ } from './dom.js';
import { TAU } from '../math.js';
import { obstacles } from '../game/physics.js';
export function updateHUD(run) {
  if (!run) return;
  let r = run;
  if (r.droneLook) {
    const support =
      r.droneTime > 0
        ? (r.scan ? 'ПОИСК' : 'БАРЬЕР') + ' ' + Math.ceil(r.droneTime) + ' с'
        : 'через ' + Math.ceil(r.droneWait) + ' с';
    const label = r.droneLook.id.toUpperCase() + ' · ' + support;
    if ($('support').textContent !== label) $('support').textContent = label;
  }
  $('wave').textContent = 'ВОЛНА ' + r.wave;
  $('goal').textContent = r.cleared + ' / ' + r.quota + ' ОЧИЩЕНО';
  $('phase').textContent = r.mode === 'mission' ? 'ЗАЩИТА СТАНЦИИ / 5 ВОЛН' : 'БЕСКОНЕЧНАЯ ЗАЩИТА';
  $('clock').textContent =
    String(Math.floor(r.time / 60)).padStart(2, '0') + ':' + String(Math.floor(r.time % 60)).padStart(2, '0');
  $('salvage').textContent = r.credits + ' CR';
  $('hp').textContent = Math.ceil(r.hp) + ' / ' + r.maxhp;
  $('corehp').textContent = Math.ceil(r.core);
  $('energy').textContent = Math.ceil(r.energy);
  $('hpbar').style.width = (100 * r.hp) / r.maxhp + '%';
  $('corebar').style.width = r.core + '%';
  $('energybar').style.width = (100 * r.energy) / r.maxenergy + '%';
  $('flash').style.opacity = r.hurt > 0 ? 0.8 : 0;
  $('hint').classList.toggle('hidden', r.time > 9);
  let c = $('minimap').getContext('2d');
  if (!c) return;
  c.fillStyle = '#10212a';
  c.fillRect(0, 0, 100, 100);
  let px = (x) => 50 + x * 1.65,
    pz = (z) => 50 - z * 1.65;
  c.fillStyle = '#3b525a';
  for (const o of obstacles) c.fillRect(px(o.x - o.w / 2), pz(o.z + o.d / 2), o.w * 1.65, o.d * 1.65);
  c.fillStyle = '#e7c47d';
  c.beginPath();
  c.arc(50, 50, 5, 0, TAU);
  c.fill();
  c.fillStyle = '#9bd3a1';
  for (const e of r.enemies) c.fillRect(px(e.x) - 1, pz(e.z) - 1, 3, 3);
  c.fillStyle = '#ffe2a1';
  for (const a of r.cells) c.fillRect(px(a.x), pz(a.z), 2, 2);
  if (r.scan > 0) {
    c.fillStyle = '#73fff4';
    for (const a of r.cells)
      if (Math.hypot(a.x - r.x, a.z - r.z) < r.scan) c.fillRect(px(a.x) - 2, pz(a.z) - 2, 5, 5);
    c.strokeStyle = '#7edacf';
    c.beginPath();
    c.arc(px(r.x), pz(r.z), r.scan * 1.65, 0, TAU);
    c.stroke();
  }
  c.fillStyle = '#c9f8ff';
  c.beginPath();
  c.arc(px(r.x), pz(r.z), 3, 0, TAU);
  c.fill();
}
