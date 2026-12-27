import { variants } from '../game/data.js';
import { TAU } from '../math.js';
import { createCamera } from './camera.js';
import { createWorld } from './world.js';
import { createPrimitives } from './primitives.js';
import { proceduralModels } from './models.js';
import { createVisuals } from './visuals.js';

export function makeEngine(
  THREE,
  { host, getPreview, getQuality, onLost, onRestored, overrides, appearance },
) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute('aria-label', '3D scene');
  host.replaceChildren(renderer.domElement);

  const primitives = createPrimitives(THREE);
  const { mesh, mat } = primitives;
  const { scene, hemi, sun, yard, hangar, dynamic, coreRing, ring2, coreLight } = createWorld(
    THREE,
    renderer,
    primitives,
  );
  const models = createVisuals(proceduralModels(THREE, primitives), overrides, appearance);
  const view = createCamera(THREE);
  const { camera } = view;
  function remove(o) {
    if (!o) return;
    o.removeFromParent();
    models.release(o);
  }
  let hero = null,
    heroKey = '',
    drone = null,
    droneKey = '',
    menuHero = null,
    menuKey = '',
    menuModule = null,
    menuModKey = '';
  const enemyMeshes = new Map(),
    cellMeshes = new Map(),
    boltMeshes = new Map(),
    fxMeshes = new Map();
  function removeAll(m) {
    for (const o of m.values()) remove(o);
    m.clear();
  }
  function reset() {
    view.reset();
    removeAll(enemyMeshes);
    removeAll(cellMeshes);
    removeAll(boltMeshes);
    removeAll(fxMeshes);
    if (hero) remove(hero);
    if (drone) remove(drone);
    hero = drone = null;
    heroKey = droneKey = '';
  }
  function syncMap(m, items, create, update) {
    const active = new Set();
    for (const item of items) {
      active.add(item.id);
      let o = m.get(item.id);
      if (!o) {
        o = create(item);
        m.set(item.id, o);
        dynamic.add(o);
      }
      update(o, item);
    }
    for (const [id, o] of m)
      if (!active.has(id)) {
        remove(o);
        m.delete(id);
      }
  }
  function quality() {
    let q = getQuality();
    renderer.setPixelRatio(
      q === 'low'
        ? Math.min(devicePixelRatio || 1, 0.9)
        : q === 'ultra'
          ? Math.min(devicePixelRatio || 1, 2)
          : Math.min(devicePixelRatio || 1, 1.35),
    );
    renderer.shadowMap.enabled = q !== 'low';
    sun.shadow.mapSize.set(q === 'ultra' ? 2048 : 1024, q === 'ultra' ? 2048 : 1024);
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
    resize();
  }
  function resize() {
    if (renderer.getContext().isContextLost()) return;
    let w = Math.max(1, innerWidth),
      h = Math.max(1, innerHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  quality();
  function render(r, t, dt) {
    const game = !!r;
    yard.visible = game;
    hangar.visible = !game;
    dynamic.visible = game;
    scene.background.set(game ? '#a8b9b8' : '#182833');
    scene.fog.color.set(game ? '#a5b8b8' : '#20313c');
    scene.fog.density = game ? 0.02 : 0.022;
    hemi.intensity = game ? 2.05 : 1.6;
    sun.intensity = game ? 3.1 : 2.1;

    if (!game) {
      const { op, mod, showMod, home, orbit } = getPreview();
      if (menuKey !== op.id) {
        remove(menuHero);
        menuHero = models.create('operator', op);
        hangar.add(menuHero);
        menuKey = op.id;
      }
      if (menuModKey !== mod.id) {
        remove(menuModule);
        menuModule = models.create('drone', mod);
        hangar.add(menuModule);
        menuModKey = mod.id;
      }
      menuHero.visible = !showMod;
      menuModule.visible = true;
      menuHero.position.set(0, 0.23, 0);
      models.animate(menuHero, {
        time: t,
        dt,
        speed: 0,
        face: (home ? 0.3 : 0) + orbit + Math.sin(t * 0.35) * 0.12,
        preview: true,
      });
      menuHero.position.y = 0.23 + Math.sin(t * 1.7) * 0.014;
      menuModule.position.set(
        showMod ? 0 : 0.86,
        showMod ? 1.4 : 1.75 + Math.sin(t * 2) * 0.07,
        showMod ? 0 : 0.15,
      );
      menuModule.scale.setScalar(showMod ? 1.85 : 0.67);
      models.animate(menuModule, { time: t, dt, preview: true, orbit });

      view.showMenu(home);
    } else {
      if (heroKey !== r.op.id) {
        if (hero) remove(hero);
        hero = models.create('operator', r.op);
        dynamic.add(hero);
        heroKey = r.op.id;
      }
      if (droneKey !== r.mod.id) {
        if (drone) remove(drone);
        drone = models.create('drone', r.mod);
        dynamic.add(drone);
        droneKey = r.mod.id;
      }
      hero.position.set(r.x, r.y, r.z);
      models.animate(hero, {
        time: t,
        dt,
        speed: Math.min(1, Math.hypot(r.vx, r.vz) / 3),
        face: r.face,
        airborne: r.y > 0,
        boosting: r.boost > 0,
      });
      drone.position.set(
        r.x + Math.cos(r.face) * 0.86,
        1.53 + r.y + Math.sin(t * 3) * 0.1,
        r.z - Math.sin(r.face) * 0.86,
      );
      drone.scale.setScalar(0.58);
      models.animate(drone, { time: t, dt, preview: false });
      syncMap(
        enemyMeshes,
        r.enemies,
        (e) => {
          let a = models.create('enemy', { id: e.kind, ...variants[e.kind] });
          a.scale.setScalar(variants[e.kind].scale);
          return a;
        },
        (o, e) => {
          o.position.set(e.x, Math.sin(e.walk * 2) * 0.022, e.z);
          models.animate(o, { time: e.walk + e.offset, dt, speed: 1, face: e.face, hit: e.hit > 0 });
          o.scale.setScalar(variants[e.kind].scale * (e.hit > 0 ? 1.035 : 1));
        },
      );
      syncMap(
        cellMeshes,
        r.cells,
        (c) => {
          let g = new THREE.Group();
          mesh(g, 'cyl', 0, 0, 0, 0.14, 0.4, 0.14, mat('#f8d78e', 0.1, 0.25, true));
          let o = mesh(g, 'ring', 0, 0, 0, 0.24, 0.24, 0.24, mat('#ffe2a0', 0, 0.5, true));
          o.rotation.x = Math.PI / 2;
          return g;
        },
        (o, c) => {
          o.position.set(c.x, 0.6 + Math.sin(t * 3 + c.id) * 0.12, c.z);
          o.rotation.y = t * 1.6;
        },
      );
      syncMap(
        boltMeshes,
        r.bolts,
        (b) => {
          let g = new THREE.Group();
          mesh(g, 'sphere', 0, 0, 0, 0.13, 0.13, 0.13, mat(b.color, 0.05, 0.25, true));
          mesh(g, 'sphere', 0, 0, -0.15, 0.055, 0.055, 0.25, mat(b.color, 0, 0.4, true));
          return g;
        },
        (o, b) => {
          o.position.set(b.x, b.y, b.z);
          o.rotation.y = Math.atan2(b.dx, b.dz);
        },
      );
      syncMap(
        fxMeshes,
        r.fx,
        (f) => {
          let g = new THREE.Group();
          let ring = mesh(g, 'ring', 0, 0, 0, 0.6, 0.6, 0.6, mat(f.color, 0, 0.5, true));
          ring.rotation.x = Math.PI / 2;
          for (let i = 0; i < 4; i++) {
            let a = (i * TAU) / 4;
            mesh(
              g,
              'sphere',
              Math.sin(a) * 0.3,
              0.09,
              Math.cos(a) * 0.3,
              0.06,
              0.06,
              0.06,
              mat(f.color, 0, 0.6, true),
            );
          }
          return g;
        },
        (o, f) => {
          let a = 1 - f.life / f.max;
          o.position.set(f.x, f.y, f.z);
          o.scale.setScalar(0.25 + a * 1.7);
          o.rotation.y = t * 2;
        },
      );
      coreRing.rotation.z = t * 0.65;
      ring2.scale.setScalar(2.5 + Math.sin(t * 2) * 0.08);
      coreLight.intensity = 1.5 + (2 * r.core) / 100;

      view.follow(r, dt);
    }
    renderer.render(scene, camera);
  }

  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    // WebGL already freed the old targets. Disposing them after restoration
    // would delete objects from the wrong context (INVALID_OPERATION on WebKit).
    sun.shadow.map = null;
    onLost();
  });
  // Registered after Three.js has installed its own context restoration handler.
  renderer.domElement.addEventListener('webglcontextrestored', onRestored);
  return { reset, quality, render, renderer };
}
