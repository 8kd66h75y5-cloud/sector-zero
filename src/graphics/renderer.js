import { createAtmosphere, weatherBudget } from './atmosphere.js';
import { createNexus } from './nexus.js';
import { summit } from './observatory.js';
import { woodland } from './forest.js';
import { complex } from './underground.js';
import { createCrowd } from './crowd.js';
import { crowdLimit } from '../game/arrivals.js';
import { createBudget, graphics } from './quality.js';
import { travelFraction } from '../game/physics.js';
import { variants } from '../game/data.js';
import { TAU } from '../math.js';
import { createCamera } from './camera.js';
import { createWorld } from './world.js';
import { createPrimitives } from './primitives.js';
import { proceduralModels } from './models.js';
import { createVisuals } from './visuals.js';

export function makeEngine(
  THREE,
  {
    host,
    getPreview,
    getQuality,
    getEffects = () => true,
    getWeather = () => true,
    getReduced = () => false,
    onLost,
    onRestored,
    overrides,
    appearance,
  },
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
  const { scene, hemi, sun, yard, hangar, dynamic, coreRing, ring2, coreLight, details, signals } =
    createWorld(THREE, renderer, primitives);
  const atmosphere = createAtmosphere(THREE, { scene, hemi, sun, details });
  const crowd = overrides?.enemy ? null : createCrowd(THREE, dynamic, crowdLimit);
  const models = createVisuals(proceduralModels(THREE, primitives), overrides, appearance);
  const view = createCamera(THREE);
  const { camera } = view;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let specimen, specimenId;
  let turntable = null;
  function frameTurntable(element) {
    if (element === turntable) return;
    turntable = element;
    if (!element) return view.framePreview(null);
    // Only measure when the panel changes or the viewport resizes. The zoom
    // controls sit at the top in portrait and at the bottom in landscape.
    const box = element.getBoundingClientRect();
    const controls = element.firstElementChild.getBoundingClientRect();
    const above = controls.top < box.top + box.height / 2;
    const top = above ? controls.bottom : box.top;
    const bottom = above ? box.bottom : controls.top;
    view.framePreview({
      width: innerWidth,
      height: innerHeight,
      centerX: box.left + box.width / 2,
      centerY: (top + bottom) / 2,
      availableWidth: Math.max(1, box.width),
      availableHeight: Math.max(1, bottom - top),
    });
  }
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
  let budget = createBudget(),
    detail = true;
  function adapt(elapsed) {
    if (getQuality() === 'auto' && budget.sample(elapsed)) resize();
  }
  function quality() {
    budget = createBudget();
    resize();
  }
  function resize() {
    if (renderer.getContext().isContextLost()) return;
    const w = Math.max(1, innerWidth),
      h = Math.max(1, innerHeight);
    const settings = graphics(getQuality(), budget.level, w, h, devicePixelRatio || 1);
    renderer.shadowMap.enabled = settings.shadows;
    if (sun.shadow.mapSize.x !== settings.shadowSize) {
      sun.shadow.mapSize.set(settings.shadowSize, settings.shadowSize);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    details.visible = detail = settings.detail;
    renderer.setDrawingBufferSize(w, h, settings.ratio);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    turntable = undefined;
  }
  window.addEventListener('resize', resize);
  quality();
  let underground, forest, observatory, nexus;
  function render(r, t, dt) {
    const central = r?.sector === '00';
    if (central) nexus ??= createNexus(THREE, scene, primitives);
    nexus?.(r);
    const high = r?.sector === '03';
    if (high) observatory ??= summit(THREE, scene, primitives);
    observatory?.(r);
    const outside = r?.sector === '19';
    if (outside) forest ??= woodland(THREE, scene, primitives);
    forest?.(r);
    const below = r?.sector === '12';
    if (below) underground ??= complex(THREE, scene, primitives);
    underground?.(r);
    const game = !!r;
    const reduced = reducedMotion.matches || getReduced();
    const effects = detail && !reduced && getEffects();
    yard.visible = game && !below && !outside && !high && !central;
    hangar.visible = !game;
    dynamic.visible = game;
    scene.background.set(game ? '#a8b9b8' : '#182833');
    scene.fog.color.set(game ? '#a5b8b8' : '#20313c');
    scene.fog.density = game ? 0.02 : 0.022;
    const preview = game ? null : getPreview();
    hemi.intensity = game ? 2.05 : preview.workshop ? 3.25 : 1.6;
    sun.intensity = game || preview.workshop ? 3.1 : 2.1;

    if (outside) {
      scene.background.set('#a8b7a0');
      scene.fog.color.set('#a8b7a0');
      scene.fog.density = 0.026;
      sun.color.set('#ffe5bd');
    } else sun.color.set('#ffdfad');
    if (central) {
      scene.background.set('#191627');
      scene.fog.color.set('#322642');
      scene.fog.density = 0.028;
      hemi.intensity = 2.2;
    }
    if (high) {
      scene.background.set('#a8c0d5');
      scene.fog.color.set('#c5d8e6');
      scene.fog.density = 0.027;
      sun.color.set('#e5f2ff');
    }
    if (below) {
      scene.background.set('#0b1928');
      scene.fog.color.set('#172736');
      scene.fog.density = 0.038;
      hemi.intensity = r.mode === 'tunnels' && !r.stage ? 0.65 : 2.55;
      sun.intensity = 1.35;
    }
    atmosphere(r, weatherBudget(getQuality(), budget.level, getWeather(), reduced));
    if (!game) {
      const { op, mod, showMod, home, orbit, zoom, workshop, operatorLook, droneLook } = preview;
      frameTurntable(preview.turntable ?? null);
      if (specimenId !== preview.record) {
        if (specimen) remove(specimen);
        specimenId = preview.record;
        specimen = null;
        if (specimenId) {
          specimen = models.create('enemy', { id: specimenId, ...variants[specimenId] });
          specimen.position.y = 0.23;
          hangar.add(specimen);
        }
      }
      if (specimen) {
        if (menuHero) menuHero.visible = false;
        if (menuModule) menuModule.visible = false;
        models.animate(specimen, { time: t, dt, speed: 0, face: orbit, hit: false });
        view.showMenu(false, workshop, zoom);
        renderer.render(scene, camera);
        return;
      }
      const soloDrone = workshop ? workshop === 'drone' : showMod;
      if (menuKey !== op.id) {
        remove(menuHero);
        menuHero = models.create('operator', op, operatorLook);
        hangar.add(menuHero);
        menuKey = op.id;
      }
      if (menuModKey !== mod.id) {
        remove(menuModule);
        menuModule = models.create('drone', mod, droneLook);
        hangar.add(menuModule);
        menuModKey = mod.id;
      }
      menuHero.visible = !soloDrone;
      menuModule.visible = workshop !== 'operator';
      const idle = effects && !workshop ? t : 0;
      menuHero.position.set(0, 0.23 + Math.sin(idle * 1.7) * 0.014, 0);
      models.animate(menuHero, {
        time: t,
        dt,
        speed: 0,
        face: (home ? 0.3 : 0) + orbit + Math.sin(idle * 0.35) * 0.12,
        preview: true,
        look: operatorLook,
        effects,
      });
      menuModule.position.set(
        soloDrone ? 0 : home ? 1.48 : 1.34,
        soloDrone ? 1.4 : 1.75 + Math.sin(idle * 2) * 0.07,
        soloDrone ? 0 : home ? -0.4 : 0.15,
      );
      menuModule.scale.setScalar(workshop === 'drone' ? 1 : soloDrone ? 1.85 : 0.67);
      models.animate(menuModule, { time: t, dt, preview: true, orbit, workshop, look: droneLook, effects });

      view.showMenu(home, workshop, zoom);
    } else {
      frameTurntable(null);
      if (heroKey !== r.op.id) {
        if (hero) remove(hero);
        hero = models.create('operator', r.op, r.operatorLook);
        dynamic.add(hero);
        heroKey = r.op.id;
      }
      if (droneKey !== r.mod.id) {
        if (drone) remove(drone);
        drone = models.create('drone', r.mod, r.droneLook);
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
        look: r.operatorLook,
        effects,
      });
      signals(r);
      const sideX = Math.cos(r.face) * 1.28,
        sideZ = -Math.sin(r.face) * 1.28;
      const clearance = travelFraction(r, { x: r.x + sideX, z: r.z + sideZ }, 0.5);
      drone.position.set(
        r.x + sideX * clearance,
        1.63 + r.y + (effects ? Math.sin(t * 3) * 0.1 : 0),
        r.z + sideZ * clearance,
      );
      drone.scale.setScalar(0.58);
      models.animate(drone, { time: t, dt, preview: false, look: r.droneLook, effects });
      syncMap(
        enemyMeshes,
        r.enemies,
        (e) => {
          let a = models.create('enemy', {
            id: e.kind,
            ...variants[e.kind],
            cosmeticSeed: (e.id * 17 + 5) % 36,
          });
          a.userData.phantom = e.kind === 'phantom';
          a.scale.setScalar(variants[e.kind].scale);
          return a;
        },
        (o, e) => {
          if (o.userData.phantom) o.userData.alpha = effects ? 0.75 + 0.25 * Math.sin(r.time * 2) : 0.82;
          o.position.set(e.x, 0, e.z);
          models.animate(o, { time: e.walk + e.offset, dt, speed: 1, face: e.face, hit: e.hit > 0 });
          o.scale.setScalar(variants[e.kind].scale * (e.hit > 0 ? 1.035 : 1));
        },
      );
      view.follow(r, dt);
      crowd?.(enemyMeshes.values(), camera, renderer.shadowMap.enabled);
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
  return { reset, quality, adapt, render, renderer };
}
