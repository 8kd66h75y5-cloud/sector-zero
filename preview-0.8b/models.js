import { createPrimitives } from '../src/graphics/primitives.js';
import { proceduralModels } from '../src/graphics/models.js';
import { roster, slots, parts } from '../src/progression/catalog.js';
import { modules, variants } from '../src/game/data.js';

const el = (selector) => document.querySelector(selector);
async function boot() {
  const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js').catch(
    () => import('https://unpkg.com/three@0.160.1/build/three.module.js'),
  );
  const canvas = el('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
  camera.position.z = 12;
  const key = new THREE.DirectionalLight('#fff1d2', 2.2);
  key.position.set(3, 5, 4);
  const rim = new THREE.DirectionalLight('#b2e3ff', 2.7);
  rim.position.set(-2, 3, -4);
  scene.add(key, rim, new THREE.HemisphereLight('#e4f6ff', '#aaa8a1', 1.8));
  const factory = proceduralModels(THREE, createPrimitives(THREE));
  const unit = el('#unit');
  const slot = el('#slot');
  const item = el('#item');
  const looks = new Map();
  const names = { walker: 'Ходок', runner: 'Бегун', heavy: 'Громила', boss: 'Титан' };
  const entries = Object.keys(names);
  let frame,
    models = [],
    kind = 'enemy',
    pitch = 0,
    selection = null,
    seed = 0,
    angle = -0.18,
    time = 0,
    walking = false,
    last = 0;
  function show() {
    for (const model of models) {
      scene.remove(model.pivot);
      model.dispose?.();
    }
    const ids = kind === 'enemy' ? (selection ? [selection] : entries) : [unit.value];
    models = ids.map((id) => {
      let definition;
      if (kind === 'enemy') definition = { id, cosmeticSeed: seed };
      else if (kind === 'operator') definition = roster.operator.find((op) => op.id === id);
      else definition = modules[0]; // ION emitter. The chassis follows look.id.
      const model = factory[kind]({ definition, look: looks.get(id) });
      const pivot = new THREE.Group();
      model.root.position.y = kind === 'drone' ? 0 : -1.11;
      pivot.add(model.root);
      scene.add(pivot);
      return { ...model, id, pivot };
    });
    el('output').textContent = seed + 1 + ' / 36';
    for (const b of document.querySelectorAll('nav button'))
      b.setAttribute('aria-pressed', String(b.dataset.id === selection));
    el('#all').setAttribute('aria-pressed', String(!selection));
    layout();
  }
  function layout() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const cols = models.length === 1 ? 1 : w / h < 1.38 ? 2 : 4;
    const rows = models.length / cols;
    const width = kind === 'drone' ? 2.8 : 2.15;
    const height = kind === 'drone' ? 2.25 : 2.78;
    const scale = Math.min(w / (cols * width), h / (rows * height));
    camera.right = w / (2 * scale);
    camera.left = -camera.right;
    camera.top = h / (2 * scale);
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    models.forEach(({ pivot }, i) =>
      pivot.position.set(
        ((i % cols) - (cols - 1) / 2) * width,
        ((rows - 1) / 2 - Math.floor(i / cols)) * height,
        0,
      ),
    );
    draw();
  }
  function draw() {
    for (const { animate, id, pivot } of models) {
      pivot.rotation.x = pitch;
      animate({
        face: angle,
        speed: walking ? 1 : 0,
        time: kind === 'enemy' ? time * variants[id].speed * 3 : time,
        orbit: angle,
        preview: true,
        workshop: kind,
        look: looks.get(id),
        effects: walking,
      });
    }
    renderer.render(scene, camera);
  }
  function loop(now) {
    if (!walking) return;
    if (now - last >= 32) {
      time += Math.min(0.08, (now - last) / 1000);
      last = now;
      draw();
    }
    frame = requestAnimationFrame(loop);
  }
  function motion(on) {
    if (walking === on) return;
    walking = on;
    el('#motion').setAttribute('aria-pressed', String(on));
    if (on) frame = requestAnimationFrame(loop);
    else {
      cancelAnimationFrame(frame);
      draw();
    }
  }
  for (const id of entries) {
    const button = document.createElement('button');
    button.dataset.id = id;
    button.textContent = names[id];
    button.onclick = () => {
      selection = id;
      show();
    };
    el('nav').append(button);
  }
  function listItems() {
    const look = looks.get(unit.value);
    item.replaceChildren(new Option('Базовый вид', ''));
    for (const [id, part] of Object.entries(parts)) {
      if (part.slot === slot.value && (!part.only || part.only === look.id))
        item.add(new Option(part.name, id));
    }
    item.value = look.loadout[slot.value] ?? '';
  }
  unit.onchange = () => {
    const id = unit.value;
    if (!looks.has(id)) looks.set(id, { id, loadout: {} });
    listItems();
    show();
  };
  slot.onchange = listItems;
  item.onchange = () => {
    const { loadout } = looks.get(unit.value);
    if (item.value) loadout[slot.value] = item.value;
    else delete loadout[slot.value];
    draw();
  };
  function zoom(value) {
    camera.zoom = THREE.MathUtils.clamp(value, 0.6, 2.4);
    camera.updateProjectionMatrix();
    el('#zoom').textContent = Math.round(camera.zoom * 100) + '%';
    draw();
  }
  el('#zoomIn').onclick = () => zoom(camera.zoom + 0.2);
  el('#zoomOut').onclick = () => zoom(camera.zoom - 0.2);
  canvas.onwheel = (event) => {
    event.preventDefault();
    zoom(camera.zoom - event.deltaY * 0.001);
  };
  function resetView() {
    motion(false);
    time = 0;
    angle = -0.18;
    pitch = kind === 'drone' ? 0.42 : 0;
    zoom(1);
  }
  const groups = document.querySelectorAll('[data-kind]');
  for (const button of groups) {
    button.onclick = () => {
      if (kind === button.dataset.kind) return;
      kind = button.dataset.kind;
      for (const tab of groups) tab.setAttribute('aria-pressed', String(tab === button));
      el('#resonants').hidden = kind !== 'enemy';
      el('#fitting').hidden = kind === 'enemy';
      el('#motion').textContent = kind === 'drone' ? 'Полёт' : 'Шаг';
      if (kind === 'enemy') show();
      else {
        unit.replaceChildren(...roster[kind].map(({ name, id }) => new Option(name, id)));
        slot.replaceChildren(...Object.entries(slots[kind]).map(([id, name]) => new Option(name, id)));
        unit.onchange();
      }
      resetView();
    };
  }
  el('#status').textContent = 'Свайп · поворот';
  el('#motion').onclick = () => motion(!walking);
  el('#reset').onclick = () => {
    if (kind === 'enemy') {
      seed = 0;
      show();
    } else {
      looks.get(unit.value).loadout = {};
      listItems();
    }
    resetView();
  };
  el('#all').onclick = () => {
    selection = null;
    show();
  };
  el('#next').onclick = () => {
    seed = (seed + 1) % 36;
    show();
  };
  el('#prev').onclick = () => {
    seed = (seed + 35) % 36;
    show();
  };
  let x, y;
  canvas.onpointerdown = (e) => {
    if (e.isPrimary) {
      canvas.setPointerCapture(e.pointerId);
      x = e.clientX;
      y = e.clientY;
    }
  };
  canvas.onpointermove = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId) || !e.isPrimary) return;
    angle += (e.clientX - x) * 0.015;
    pitch = THREE.MathUtils.clamp(pitch + (e.clientY - y) * 0.01, -1.4, 1.4);
    x = e.clientX;
    y = e.clientY;
    draw();
  };
  canvas.addEventListener('webglcontextrestored', () => requestAnimationFrame(draw));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) motion(false);
  });
  new ResizeObserver(layout).observe(canvas);
  show();
}
boot().catch(() => {
  el('#status').textContent = 'Не удалось запустить 3D. Проверьте подключение и WebGL.';
});
