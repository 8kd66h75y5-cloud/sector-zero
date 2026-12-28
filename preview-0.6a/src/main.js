import { createSession } from './session.js';
import { makeEngine } from './graphics/renderer.js';
import { selfTest } from './game/self-test.js';
import { $ } from './ui/dom.js';

export const app = createSession();

async function boot() {
  try {
    selfTest();
  } catch (e) {
    $('boot').textContent = 'Ошибка логики: ' + e.message;
    return;
  }
  const sources = [
    'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js',
    'https://unpkg.com/three@0.160.1/build/three.module.js',
  ];
  for (const url of sources) {
    try {
      const THREE = await import(url);
      app.attachRenderer((options) => makeEngine(THREE, options));
      return;
    } catch (err) {
      console.warn('3D loader', err);
    }
  }
  $('boot').textContent =
    'Не удалось загрузить 3D. Safari / WebGL / интернет. Предыдущая версия в настройках.';
  $('boot').classList.add('error');
}
boot();
