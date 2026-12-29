import { attachment, rankMarker } from './attachments.js';

// +Z is the nose. The legacy pulse emitter, class chassis and eight equipment
// anchors are independent, including when switching classes on the turntable.
export function droneModel(THREE, { mat, mesh, box }, definition, initialLook) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const metal = mat('#394d5c', 0.68, 0.37);
  const steel = mat('#8d9da2', 0.45, 0.42);
  const graphite = mat('#202c38', 0.48, 0.32);
  const porcelain = mat('#e0e6da', 0.23, 0.36);
  const copper = mat('#c47944', 0.54, 0.34);
  const glow = (color) => mat(color, 0.08, 0.3, true);
  const light = glow(definition.color);
  const amber = glow('#ffae36');
  const cyan = glow('#4be5e4');
  const green = glow('#42ef99');
  const ice = glow('#bafaff');
  const lilac = glow('#af73fb');
  const sides = [-1, 1];

  function hoop(g, x, y, z, radius, material, thick = false) {
    const ring = mesh(g, thick ? 'duct' : 'ring', x, y, z, radius, radius, radius, material, 0, false);
    ring.rotation.x = Math.PI / 2;
    return ring;
  }

  mesh(body, 'sphere', 0, 0, 0, 0.33, 0.27, 0.36, metal);
  hoop(body, 0, -0.125, 0, 0.385, light);
  if (definition.id === 'nova') mesh(body, 'cyl', 0, -0.17, 0, 0.32, 0.1, 0.32, graphite);
  if (definition.id === 'frost') mesh(body, 'cone', 0, 0.31, 0, 0.11, 0.29, 0.11, light);
  if (definition.id === 'echo') hoop(body, 0, 0.29, 0, 0.18, light);

  const chassis = attachment(THREE, body, 'chassis', (g, id) => {
    body.scale.x = id === 'bastion' ? 1.21 : id === 'harvester' ? 1.08 : 1;
    for (const i of sides) {
      for (const j of sides) {
        box(g, i * 0.37, 0, j * 0.29, 0.51, 0.09, 0.09, steel, -i * j * 0.66);
      }
      if (id === 'bastion') {
        box(g, i * 0.363, 0, 0, 0.18, 0.34, 0.52, graphite).rotation.z = i * 0.16;
        box(g, i * 0.366, 0, 0.265, 0.095, 0.28, 0.02, amber).rotation.z = i * 0.16;
      } else if (id === 'medic') {
        mesh(g, 'sphere', i * 0.287, 0, 0, 0.15, 0.196, 0.321, porcelain);
        mesh(g, 'sphere', i * 0.288, 0, 0.294, 0.067, 0.068, 0.043, green);
      } else if (id === 'harvester') {
        box(g, i * 0.331, -0.144, 0, 0.126, 0.38, 0.515, copper);
      } else {
        mesh(g, 'facet', i * 0.303, 0, -0.06, 0.143, 0.128, 0.36, steel);
        box(g, i * 0.24, 0.042, 0.268, 0.104, 0.046, 0.08, cyan, i * 0.48);
      }
    }
    if (id === 'harvester') {
      box(g, 0, -0.19, 0, 0.57, 0.25, 0.49, graphite);
      box(g, 0, -0.245, 0.25, 0.45, 0.056, 0.02, copper);
    }
    const lens = { bastion: amber, medic: green, harvester: copper }[id] ?? cyan;
    mesh(g, 'duct', 0, 0, 0.333, 0.176, 0.155, 0.14, lens);
  });

  const frame = attachment(THREE, body, 'frame', (g, id) => {
    if (id === 'stock') return;
    if (id === 'harvester-frame') {
      box(g, 0, 0.21, -0.035, 0.49, 0.19, 0.33, steel);
      for (const i of sides) box(g, i * 0.16, 0.21, -0.035, 0.062, 0.205, 0.35, copper);
      return;
    }
    for (const i of sides) {
      if (id === 'bastion-frame') {
        box(g, i * 0.33, 0.196, 0, 0.362, 0.144, 0.46, steel).rotation.z = -i * 0.3;
        box(g, i * 0.41, 0.18, 0, 0.065, 0.164, 0.47, metal).rotation.z = -i * 0.3;
      } else if (id === 'medic-frame') {
        mesh(g, 'sphere', i * 0.204, 0.176, 0, 0.175, 0.119, 0.26, porcelain);
        box(g, i * 0.204, 0.29, 0, 0.058, 0.022, 0.254, green);
      } else if (id === 'phantom-frame') {
        mesh(g, 'facet', i * 0.263, 0.18, -0.076, 0.224, 0.151, 0.429, graphite, -i * 0.32);
      } else if (id === 'scout-frame') {
        box(g, i * 0.208, 0.184, 0, 0.19, 0.127, 0.436, steel).rotation.z = -i * 0.65;
      }
    }
  });

  const rotor = attachment(THREE, body, 'rotor', (g, id) => {
    const blades = [];
    const wakes = [];
    for (const i of sides) {
      for (const j of sides) {
        const x = i * 0.56,
          z = j * 0.44;
        if (id === 'stock') {
          mesh(g, 'sphere', x, 0, z, 0.126, 0.104, 0.126, light);
          continue;
        }
        mesh(g, 'cyl', x, 0.014, z, 0.075, 0.19, 0.075, graphite);
        if (id === 'anomaly-rotor') {
          hoop(g, x, 0.085, z, 0.167, lilac, true);
          wakes.push(hoop(g, x, -0.043, z, 0.149, cyan));
        } else if (id === 'turbine') {
          mesh(g, 'duct', x, 0.041, z, 0.18, 0.18, 0.42, steel).rotation.x = Math.PI / 2;
          hoop(g, x, 0.12, z, 0.18, light);
        } else {
          if (id === 'whisper') hoop(g, x, 0.1, z, 0.21, steel, true);
          const large = id === 'rotor-r2';
          blades.push(box(g, x, 0.115, z, large ? 0.49 : 0.334, 0.036, large ? 0.079 : 0.055, steel));
        }
      }
    }
    return (time) => {
      for (let i = 0; i < blades.length; i++) blades[i].rotation.y = (i % 2 ? -1 : 1) * (0.28 + time * 3);
      for (const wake of wakes) wake.position.y = -0.046 + Math.sin(time * 3) * 0.032;
    };
  });

  const core = attachment(
    THREE,
    body,
    'core',
    (g, id) => {
      if (id === 'void') {
        const gem = mesh(g, 'facet', 0, 0, 0, 0.144, 0.13, 0.14, glow('#6123a2'));
        const ring = mesh(g, 'ring', 0, 0, 0.036, 0.167, 0.149, 0.16, lilac);
        return (time) => {
          gem.rotation.y = time;
          ring.rotation.y = Math.sin(time);
        };
      } else if (id === 'aurora') {
        mesh(g, 'facet', 0, 0, 0, 0.157, 0.14, 0.143, amber);
        mesh(g, 'facet', 0, 0, 0.098, 0.076, 0.066, 0.065, ice);
      } else if (id === 'frost-core') {
        for (const i of [-1, 0, 1]) mesh(g, 'facet', i * 0.077, 0, 0.03, 0.06, i ? 0.089 : 0.14, 0.092, ice);
      } else if (id === 'nova-core') {
        mesh(g, 'duct', 0, 0, 0.05, 0.109, 0.104, 0.213, lilac);
        mesh(g, 'sphere', 0, 0, 0.072, 0.057, 0.057, 0.057, lilac);
      } else if (id === 'pulse') {
        const orb = mesh(g, 'sphere', 0, 0, 0.046, 1, 1, 1, cyan);
        mesh(g, 'ring', 0, 0, 0.059, 0.127, 0.127, 0.127, ice);
        return (time) => {
          orb.scale.setScalar(0.085 + Math.sin(time * 3) * 0.023);
        };
      } else {
        mesh(g, 'sphere', 0, 0, 0, 0.149, 0.123, 0.103, id === 'ion-core' ? glow('#50bfff') : light);
        if (id === 'ion-core') box(g, 0, 0, 0.106, 0.093, 0.021, 0.013, ice);
      }
    },
    0,
    0,
    0.365,
  );

  const battery = attachment(
    THREE,
    body,
    'battery',
    (g, id) => {
      if (id === 'stock') return;
      const count = id === 'cell-a2' ? 2 : id === 'eternum' ? 4 : 1;
      const width = id === 'longlife' ? 0.62 : 0.47;
      for (let k = 0; k < count; k++) {
        const x = ((k + 0.5) / count - 0.5) * width;
        box(g, x, 0, 0, width / count - 0.017, 0.207, 0.24, steel);
        box(g, x, 0.049, -0.126, (width * 0.69) / count, 0.031, 0.017, id === 'eternum' ? amber : light);
      }
      if (id === 'flux') {
        const glass = mat('#69dede', 0.06, 0.23, true);
        glass.transparent = true;
        glass.opacity = 0.57;
        glass.depthWrite = false;
        box(g, 0, 0.045, -0.14, 0.39, 0.101, 0.046, glass, 0, false);
      }
    },
    0,
    -0.083,
    -0.34,
  );

  const sensor = attachment(
    THREE,
    body,
    'sensor',
    (g, id) => {
      if (id === 'stock') return;
      const wide = id === 'horizon';
      const scan = id === 'resource-scan';
      const trio = id === 'trio';
      const width = wide ? 0.57 : trio ? 0.43 : scan ? 0.33 : 0.187;
      box(g, 0, 0, 0, width, 0.135, 0.164, graphite);
      if (wide || scan) {
        box(g, 0, 0, 0.087, width - 0.043, scan ? 0.039 : 0.074, 0.02, scan ? green : cyan);
      } else {
        for (const i of trio ? [-1, 0, 1] : [0])
          mesh(g, 'sphere', i * 0.143, 0, 0.084, 0.055, 0.052, 0.042, cyan);
        if (id === 'echo-lens') mesh(g, 'duct', 0, 0, 0.09, 0.081, 0.081, 0.062, lilac);
      }
    },
    0,
    0.223,
    0.253,
  );

  const module = attachment(
    THREE,
    body,
    'module',
    (g, id) => {
      if (id === 'stock') return;
      mesh(g, 'cyl', 0, 0, 0, 0.158, 0.146, 0.158, graphite);
      if (id === 'repair') {
        box(g, 0, -0.071, 0, 0.247, 0.137, 0.281, porcelain);
        box(g, 0, -0.071, 0.143, 0.157, 0.048, 0.012, green);
      } else if (id === 'gather') {
        for (const i of sides) {
          box(g, i * 0.155, -0.09, 0, 0.066, 0.222, 0.117, copper).rotation.z = i * 0.43;
          box(g, i * 0.162, -0.193, 0, 0.126, 0.04, 0.117, steel);
        }
      } else if (id === 'barrier') {
        for (const i of sides) box(g, i * 0.242, -0.051, 0, 0.193, 0.104, 0.317, cyan).rotation.z = i * 0.26;
      } else if (id === 'pulse-field') {
        hoop(g, 0, -0.072, 0, 0.21, cyan, true);
      } else if (id === 'cryo-field') {
        mesh(g, 'facet', 0, -0.074, 0, 0.219, 0.146, 0.219, ice);
      } else if (id === 'aurora-field') {
        hoop(g, 0, -0.053, 0, 0.248, lilac);
        hoop(g, 0, -0.101, 0, 0.195, cyan);
        mesh(g, 'sphere', 0, -0.073, 0, 0.143, 0.089, 0.143, amber);
      }
    },
    0,
    -0.276,
    0.075,
  );

  const stabilizer = attachment(
    THREE,
    body,
    'stabilizer',
    (g, id) => {
      if (id === 'stock') return;
      const length = id === 'glide' ? 0.546 : 0.335;
      for (const i of sides) {
        const fin = box(g, i * 0.148, 0, -length / 2, 0.059, 0.201, length, steel);
        fin.rotation.x = 0.28;
        if (id === 'vector') fin.rotation.z = -i * 0.73;
        if (id === 'balance') box(g, i * 0.242, -0.036, -0.121, 0.043, 0.143, 0.31, metal).rotation.x = 0.28;
        if (id === 'phase') box(g, i * 0.148, 0.097, -0.143, 0.066, 0.037, 0.316, lilac).rotation.x = 0.28;
      }
    },
    0,
    0.147,
    -0.18,
  );

  const panels = attachment(THREE, body, 'panels', (g, id) => {
    if (id === 'stock') return;
    for (const i of sides) {
      const x = i * 0.441;
      if (id === 'ceramic') {
        mesh(g, 'sphere', x, 0, 0, 0.105, 0.151, 0.212, porcelain);
      } else if (id === 'titan') {
        box(g, x, -0.018, 0, 0.244, 0.289, 0.401, metal);
        box(g, i * 0.559, -0.018, 0, 0.043, 0.126, 0.411, steel);
      } else {
        box(g, x, 0, 0, 0.129, 0.154, 0.287, steel);
        if (id === 'plate-b') {
          for (const j of sides) box(g, x, 0, j * 0.134, 0.156, 0.184, 0.052, graphite);
        }
        if (id === 'relic')
          mesh(g, 'facet', i * 0.504, 0, 0, 0.088, 0.135, 0.201, mat('#eab45b', 0.54, 0.28));
      }
    }
  });

  const slots = {
    frame,
    rotor,
    core,
    battery,
    sensor,
    module,
    stabilizer,
    panels,
  };
  const names = Object.keys(slots);
  const marks = [
    rankMarker(THREE, { mat, box }, body, 'rotor', 0, 0.265, -0.13, 0.77),
    rankMarker(THREE, { mat, box }, body, 'sensor', 0, 0.302, 0.314, 0.62),
    rankMarker(THREE, { mat, box }, body, 'battery', 0, -0.123, -0.464, 0.7),
    rankMarker(THREE, { mat, box }, body, 'core', 0, -0.118, 0.439, 0.7),
    rankMarker(THREE, { mat, box }, body, 'frame', 0.209, 0.203, 0.251, 0.53),
    rankMarker(THREE, { mat, box }, body, 'module', 0, -0.269, 0.237, 0.62),
    rankMarker(THREE, { mat, box }, body, 'stabilizer', 0.148, 0.184, -0.49, 0.42),
    rankMarker(THREE, { mat, box }, body, 'panels', 0.441, 0, 0.211, 0.53),
  ];

  function sync(look, time) {
    chassis(look?.id);
    for (const slot of names) slots[slot](look?.loadout?.[slot], time);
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
