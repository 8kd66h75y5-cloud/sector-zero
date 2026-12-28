import { TAU } from '../math.js';
import { attachment, rankMarker } from './attachments.js';

// Module ID still selects the original pulse emitter. The class chassis and
// the replaceable parts are independent of that choice and each other.
export function droneModel(THREE, { mat, mesh, box }, definition, initialLook) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  const arms = new THREE.Group();
  root.add(body);
  body.add(arms);
  const metal = mat('#394d5c', 0.68, 0.37);
  const steel = mat('#8d9da2', 0.45, 0.42);
  const light = mat(definition.color, 0.15, 0.25, true);
  const amber = mat('#ffae36', 0.08, 0.35, true);
  const cyan = mat('#4be5e4', 0.08, 0.3, true);
  mesh(body, 'sphere', 0, 0, 0, 0.37, 0.31, 0.36, metal);
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4;
    box(arms, Math.cos(a) * 0.37, 0, Math.sin(a) * 0.37, 0.36, 0.1, 0.13, mat('#62737c', 0.45), -a);
  }
  const emitter = mesh(body, 'ring', 0, 0, 0, 0.48, 0.48, 0.48, light);
  emitter.rotation.x = Math.PI / 2;
  if (definition.id === 'nova') mesh(body, 'cyl', 0, -0.18, 0, 0.36, 0.12, 0.36, metal);
  if (definition.id === 'frost') mesh(body, 'cone', 0, 0.31, 0, 0.22, 0.35, 0.22, light);
  if (definition.id === 'echo') {
    mesh(body, 'ring', 0, 0.16, 0, 0.35, 0.35, 0.35, light).rotation.x = Math.PI / 2;
  }

  const chassis = attachment(THREE, body, 'chassis', (g, id) => {
    body.scale.x = id === 'bastion' ? 1.19 : 1;
    arms.rotation.y = id === 'stock' ? 0 : Math.PI / 4;
    emitter.position.y = id === 'stock' ? 0 : -0.135;
    if (id === 'bastion') {
      for (const i of [-1, 1]) {
        box(g, i * 0.355, 0, 0, 0.16, 0.37, 0.45, metal).rotation.z = i * 0.14;
        box(g, i * 0.42, 0.089, 0, 0.055, 0.066, 0.47, amber);
      }
    }
    if (id !== 'stock') {
      mesh(g, 'duct', 0, 0.06, 0.309, 0.18, 0.15, 0.12, id === 'bastion' ? amber : cyan);
    }
  });

  const frame = attachment(THREE, body, 'frame', (g, id) => {
    if (id === 'stock') return;
    const heavy = id === 'bastion-frame';
    for (const i of [-1, 1]) {
      if (heavy) {
        box(g, i * 0.345, 0.205, 0, 0.375, 0.182, 0.502, steel).rotation.z = -i * 0.3;
        box(g, i * 0.418, 0.233, 0, 0.065, 0.19, 0.513, metal).rotation.z = -i * 0.3;
      } else {
        box(g, i * 0.208, 0.184, 0, 0.19, 0.127, 0.436, steel).rotation.z = -i * 0.65;
      }
    }
  });

  const rotor = attachment(THREE, arms, 'rotor', (g, id) => {
    const blades = [];
    for (let i = 0; i < 4; i++) {
      const angle = (i * TAU) / 4;
      const x = Math.cos(angle) * 0.57;
      const z = Math.sin(angle) * 0.57;
      if (id === 'stock') {
        mesh(g, 'sphere', x, 0, z, 0.14, 0.12, 0.14, light);
      } else if (id === 'rotor-r2') {
        mesh(g, 'cyl', x, 0.059, z, 0.094, 0.22, 0.094, light);
        blades.push(box(g, x, 0.138, z, 0.48, 0.053, 0.097, steel));
      } else if (id === 'turbine') {
        mesh(g, 'cyl', x, 0.028, z, 0.083, 0.16, 0.083, light);
        mesh(g, 'duct', x, 0.041, z, 0.18, 0.18, 0.35, steel).rotation.x = Math.PI / 2;
        mesh(g, 'ring', x, 0.101, z, 0.17, 0.17, 0.17, light).rotation.x = Math.PI / 2;
      }
    }
    if (blades.length)
      return (time) => {
        for (let i = 0; i < blades.length; i++) blades[i].rotation.y = (i % 2 ? -1 : 1) * (0.28 + time * 3);
      };
  });

  const battery = attachment(THREE, body, 'battery', (g, id) => {
    if (id !== 'cell-a2') return;
    for (const i of [-1, 1]) {
      box(g, i * 0.122, -0.28, 0, 0.212, 0.223, 0.45, steel);
      box(g, i * 0.122, -0.28, 0.226, 0.137, 0.054, 0.017, light);
    }
  });
  const sensor = attachment(THREE, body, 'sensor', (g, id) => {
    if (id !== 'trio') return;
    box(g, 0, 0.197, 0.276, 0.45, 0.11, 0.12, metal);
    for (const i of [-1, 0, 1]) mesh(g, 'sphere', i * 0.145, 0.2, 0.342, 0.048, 0.043, 0.048, cyan);
  });
  const core = attachment(THREE, body, 'core', (g, id) => {
    if (id === 'void') {
      mesh(g, 'facet', 0, 0, 0.39, 0.22, 0.19, 0.2, mat('#7b34bf', 0.2, 0.3, true));
      const ring = mesh(g, 'ring', 0, 0, 0.39, 0.26, 0.26, 0.26, mat('#c399fa', 0, 0.4, true));
      return (time) => {
        ring.rotation.y = Math.sin(time || 0);
      };
    } else if (id === 'aurora') {
      mesh(g, 'facet', 0, 0.01, 0.36, 0.19, 0.16, 0.15, amber);
      mesh(g, 'facet', 0, 0.01, 0.46, 0.08, 0.08, 0.07, light);
    } else mesh(g, 'sphere', 0, 0, 0.24, 0.21, 0.17, 0.13, light);
  });
  const marks = [
    rankMarker(THREE, { mat, box }, body, 'rotor', 0, 0.29, -0.13, 0.77),
    rankMarker(THREE, { mat, box }, body, 'sensor', 0, 0.27, 0.32, 0.62),
    rankMarker(THREE, { mat, box }, body, 'battery', 0, -0.3, 0.24, 0.7),
    rankMarker(THREE, { mat, box }, body, 'core', 0, -0.1, 0.44, 0.7),
  ];

  function sync(look, time) {
    const gear = look?.loadout;
    chassis(look?.id);
    frame(gear?.frame);
    rotor(gear?.rotor, time);
    core(gear?.core, time);
    battery(gear?.battery);
    sensor(gear?.sensor);
    for (const mark of marks) mark(look);
  }
  sync(initialLook, 0);
  return {
    root,
    animate({ time, preview, orbit, workshop, look, effects }) {
      const t = effects ? time : 0;
      sync(look ?? initialLook, t);
      root.rotation.y = preview ? orbit + (workshop ? 0 : t * 0.38) : t * 1.3;
    },
  };
}
