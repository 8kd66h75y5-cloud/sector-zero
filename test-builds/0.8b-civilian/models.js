import { createPrimitives } from './src/graphics/primitives.js';
import { resonantFactory } from './src/graphics/resonants.js';
import { variants } from './src/game/data.js';

const el = (selector) => document.querySelector(selector);
async function boot() {
  const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js').catch(
    () => import('https://unpkg.com/three@0.160.1/build/three.module.js'),
  );
  const canvas = el('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.2;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
  camera.position.set(0, 0.8, 12);
  camera.lookAt(0,0.12,0);
  const key = new THREE.DirectionalLight('#f0d7b4', 2.4);
  key.position.set(3, 5, 4);
  const rim = new THREE.DirectionalLight('#9bc4ce', 2.2);
  rim.position.set(-2, 3, -4);
  const hemi=new THREE.HemisphereLight('#bbc7ca','#56554e',1.3);
  const low=new THREE.DirectionalLight('#ce9b58',.55);low.position.set(-3,-.6,3);
  scene.add(key,rim,hemi,low);
  let dramatic=false;
  function lighting(){
    key.intensity=dramatic?1.6:2.8;
    rim.intensity=dramatic?3.4:1.9;
    hemi.intensity=dramatic?.58:1.7;
    low.intensity=dramatic?.7:.15;
    renderer.toneMappingExposure=dramatic?1.15:1.3;
    el('#light').setAttribute('aria-pressed',String(dramatic));
    el('#light').textContent=dramatic?'Хоррор':'Студия';
    document.body.classList.toggle('dramatic',dramatic);
    draw();
  }
  const shared=createPrimitives(THREE);
  const create = resonantFactory(THREE, shared);
  const names = { walker: 'Ходок', runner: 'Бегун', heavy: 'Громила', boss: 'Титан' };
  const entries = Object.keys(names);
  let frame,
    models = [],
    selection = 'runner',
    seed = 0,
    angle = 0.25,
    time = 0,
    walking = false,
    last = 0;
  function show() {
    for (const model of models) {scene.remove(model.root);model.root.traverse(o=>{if(o.isMesh && o.geometry && !Object.values(shared.geos).includes(o.geometry))o.geometry.dispose();});}
    models = (selection ? [selection] : entries).map((id) => {
      const model = create({ definition: { id, cosmeticSeed: seed } });
      scene.add(model.root);
      const dir = new THREE.ArrowHelper(new THREE.Vector3(0,0,1),new THREE.Vector3(.58,.04,0),.65,0xd4a955,.18,.13);
      dir.visible=false;
      model.root.add(dir);
      return { ...model, id, dir };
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
    const cols = selection ? 1 : w / h < 1.38 ? 2 : 4;
    const rows = models.length / cols;
    const unit = Math.min(w / (cols * 1.75), h / (rows * (selection?2.36:3.18)));
    camera.right = w / (2 * unit);
    camera.left = -camera.right;
    camera.top = h / (2 * unit);
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    models.forEach(({ root }, i) =>
      root.position.set(
        ((i % cols) - (cols - 1) / 2) * 2.1,
        ((rows - 1) / 2 - Math.floor(i / cols)) * 3.18 - (selection?1.06:1.34),
        0,
      ),
    );
    draw();
  }
  function draw() {
    for (const { animate, id } of models)
      animate({ face: angle, speed: walking ? 1 : 0, time: time * variants[id].speed * 3 });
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
    if (on) { last=performance.now(); frame = requestAnimationFrame(loop); }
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
  el('#status').textContent = 'Новая коллекция · гражданская одежда · свайп для вращения';
  el('#motion').onclick = () => motion(!walking);
  el('#side').onclick = () => { angle=Math.PI/2; for(const m of models)m.dir.visible=true; draw(); };
  el('#light').onclick=()=>{dramatic=!dramatic;lighting();};
  el('#reset').onclick = () => {
    motion(false);
    time = 0;
    angle = 0.25;
    seed = 0;
    show();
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
  let x;
  canvas.onpointerdown = (e) => {
    if (e.isPrimary) {
      canvas.setPointerCapture(e.pointerId);
      x = e.clientX;
    }
  };
  canvas.onpointermove = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId) || !e.isPrimary) return;
    angle += (e.clientX - x) * 0.015;
    x = e.clientX;
    draw();
  };
  canvas.addEventListener('webglcontextrestored', () => requestAnimationFrame(draw));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) motion(false);
  });
  new ResizeObserver(layout).observe(canvas);
  show();
  lighting();
  motion(true);
}
boot().catch(() => {
  el('#status').textContent = 'Не удалось запустить 3D. Проверьте подключение и WebGL.';
});
