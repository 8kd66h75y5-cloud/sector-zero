import { attachment, rankMarker } from './attachments.js';

const paints = {
  graphite: ['#455460', '#8e9da2'],
  olive: ['#616f47', '#afbd86'],
  sand: ['#b79a71', '#f3d9aa'],
  ice: ['#bdd7e5', '#619aba'],
  ember: ['#373b42', '#ff9124'],
  'void-paint': ['#453668', '#bd79ff'],
};

// Embroidered patches from seven rows of bits. Five shared textures, no canvas or network.
const patches = {
  sector: [62, 99, 103, 107, 115, 99, 62],
  explorer: [1, 7, 31, 54, 124, 112, 64],
  'engineer-emblem': [8, 93, 54, 99, 54, 93, 8],
  survivor: [8, 28, 62, 107, 8, 8, 28],
  'anomaly-emblem': [8, 42, 93, 42, 93, 42, 8],
};
const decals = new Map();
function badge(THREE, id) {
  const pattern = patches[id] ?? patches.sector;
  if (!decals.has(pattern)) {
    const pixels = new Uint8Array(9 * 9 * 4);
    pattern.forEach((row, y) => {
      for (let x = 0; x < 7; x++) {
        const offset = ((7 - y) * 9 + x + 1) * 4;
        if (row & (1 << x)) pixels.fill(255, offset, offset + 4);
      }
    });
    const map = new THREE.DataTexture(pixels, 9, 9);
    map.needsUpdate = true;
    decals.set(
      pattern,
      new THREE.MeshBasicMaterial({
        map,
        alphaTest: 0.5,
        color: pattern === patches['anomaly-emblem'] ? '#c787ff' : '#f8eaca',
      }),
    );
  }
  return decals.get(pattern);
}

export function operatorGear(THREE, primitives, rig) {
  const { body, head, arms, elbows, feet, dark, light, cloth } = rig;
  const { mesh, box, mat } = primitives;
  const steel = mat('#929da1', 0.56, 0.4);
  const cyan = mat('#36e9eb', 0, 0.3, true);
  const violet = mat('#b57aff', 0, 0.3, true);
  const mounts = [];
  function mount(parent, slot, build, x, y, z) {
    mounts.push({ slot, update: attachment(THREE, parent, slot, build, x, y, z) });
  }

  // Reassign shared materials in place. Newly installed parts inherit the active finish.
  let armor, trim;
  mount(body, 'paint', (_, id) => {
    const [base, edge] = paints[id] ?? ['#35434a', '#63777c'];
    const previous = armor,
      previousTrim = trim;
    armor = mat(base, 0.32, 0.55);
    trim = mat(edge, 0.39, 0.43);
    if (previous)
      body.parent.traverse((part) => {
        if (part.material === previous) part.material = armor;
        else if (part.material === previousTrim) part.material = trim;
      });
  });
  mount(head, 'helmet', (g, id) => {
    const scout = id === 'scout-helm',
      heavy = id === 'field-mk2';
    mesh(g, 'sphere', 0, 0, 0, 0.234, 0.245, 0.222, dark);
    mesh(g, 'sphere', 0, 0.083, -0.02, 0.253, 0.193, 0.242, armor);
    mesh(g, 'sphere', 0, 0.023, 0.112, 0.238, 0.133, 0.149, dark);
    mesh(g, 'sphere', 0, 0.038, 0.15, 0.221, scout ? 0.041 : 0.091, 0.127, scout ? cyan : light);
    mesh(g, 'sphere', 0, -0.121, 0.13, 0.166, 0.098, 0.103, armor);
    if (id === 'field-mk1') mesh(g, 'sphere', 0, 0.12, 0.099, 0.272, 0.054, 0.204, trim);
    if (scout) {
      mesh(g, 'sphere', 0, 0.114, 0.09, 0.255, 0.04, 0.21, trim);
      mesh(g, 'cyl', -0.237, 0.137, -0.044, 0.014, 0.39, 0.014, dark).rotation.x = -0.23;
    } else if (heavy) {
      mesh(g, 'duct', 0, 0.038, 0.207, 0.23, 0.095, 0.31, trim);
      box(g, 0, -0.13, 0.22, 0.205, 0.091, 0.055, dark);
    }
    for (const s of [-1, 1]) {
      mesh(g, 'cyl', s * 0.227, 0, 0, 0.104, heavy ? 0.112 : 0.06, 0.104, trim).rotation.z = Math.PI / 2;
      if (id === 'tech-helm') {
        mesh(g, 'cyl', s * 0.144, -0.114, 0.189, 0.064, 0.11, 0.064, steel).rotation.x = Math.PI / 2;
        mesh(g, 'sphere', s * 0.144, -0.114, 0.245, 0.043, 0.043, 0.013, cyan);
      } else if (id === 'anomaly-helm') {
        mesh(g, 'facet', s * 0.203, 0.121, -0.061, 0.066, 0.21, 0.072, violet).rotation.z = -s * 0.33;
        box(g, s * 0.085, -0.105, 0.224, 0.019, 0.143, 0.021, violet).rotation.z = s * 0.32;
      }
    }
  });

  mount(body, 'suit', (g, id) => {
    if (id === 'field-suit') mesh(g, 'cyl', 0, 1.043, 0, 0.33, 0.09, 0.227, trim);
    const heavy = id === 'vanguard-mk3';
    mesh(g, 'capsule', 0, 1.144, 0, heavy ? 0.72 : 0.609, 0.253, 0.435, id === 'light-suit' ? cloth : armor);
    mesh(g, 'sphere', 0, 1.254, 0.16, heavy ? 0.364 : 0.298, 0.204, 0.131, armor);
    for (const s of [-1, 1]) {
      if (heavy) {
        mesh(g, 'capsule', s * 0.226, 1.22, 0.186, 0.25, 0.217, 0.201, trim).rotation.z = -s * 0.24;
      } else if (id === 'relic-suit') {
        mesh(g, 'facet', s * 0.21, 1.21, 0.201, 0.197, 0.284, 0.119, trim).rotation.z = -s * 0.34;
      } else if (id === 'engineer-suit') {
        for (let j = 0; j < 3; j++)
          box(g, s * 0.197, 1.147 + j * 0.067, 0.259, 0.129, 0.041, 0.052, j === 1 ? cyan : trim);
      } else if (id === 'light-suit') {
        mesh(g, 'capsule', s * 0.153, 1.24, 0.243, 0.052, 0.219, 0.052, trim).rotation.z = -s * 0.55;
      } else {
        mesh(g, 'capsule', s * 0.22, 1.21, 0.209, 0.098, 0.219, 0.098, dark).rotation.z = -s * 0.16;
        box(g, s * 0.203, 1.084, 0.24, 0.125, 0.074, 0.053, trim);
      }
    }
  });
  box(body, 0, 1.282, 0.294, 0.178, 0.178, 0.033, dark);
  mount(
    body,
    'emblem',
    (g, id) => {
      if (id === 'stock') return;
      const patch = box(g, 0, 0, 0, 0.171, 0.171, 0.002, badge(THREE, id), 0, false);
      if (id === 'anomaly-emblem') return (t) => (patch.rotation.z = t * 0.72);
    },
    0,
    1.282,
    0.312,
  );

  mount(
    body,
    'pack',
    (g, id) => {
      if (id === 'stock') return;
      const small = id === 'scout-pack';
      mesh(g, 'capsule', 0, 0, 0, small ? 0.386 : 0.506, small ? 0.209 : 0.289, 0.237, armor);
      if (small) {
        box(g, 0, 0.048, -0.112, 0.309, 0.059, 0.034, trim);
      } else if (id === 'energy-pack') {
        for (const s of [-1, 1]) {
          mesh(g, 'capsule', s * 0.233, 0.049, -0.059, 0.17, 0.331, 0.17, trim);
          mesh(g, 'cyl', s * 0.233, 0.083, -0.059, 0.089, 0.235, 0.089, cyan);
        }
        mesh(g, 'duct', 0, 0.039, -0.123, 0.109, 0.109, 0.08, cyan);
      } else if (id === 'repair-pack') {
        box(g, 0, 0.046, -0.103, 0.36, 0.264, 0.086, trim);
        for (const angle of [0, Math.PI / 2])
          box(g, 0, 0.046, -0.15, 0.196, 0.063, 0.02, dark).rotation.z = angle;
      } else if (id === 'drone-link') {
        mesh(g, 'cyl', -0.179, 0.31, -0.068, 0.017, 0.704, 0.017, trim);
        mesh(g, 'sphere', -0.179, 0.665, -0.068, 0.031, 0.038, 0.031, light);
        for (let j = 0; j < 3; j++)
          box(g, j * 0.071 - 0.071, 0.031, -0.12, 0.045, 0.08 + j * 0.069, 0.021, cyan);
      } else {
        for (const s of [-1, 1]) mesh(g, 'capsule', s * 0.12, 0, -0.081, 0.226, 0.234, 0.164, trim);
      }
    },
    0,
    1.212,
    -0.288,
  );

  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1;
    mount(arms[i], 'shoulders', (g, id) => {
      const heavy = id === 'titan-shoulders';
      mesh(
        g,
        'sphere',
        0,
        0,
        0,
        heavy ? 0.222 : 0.149,
        heavy ? 0.18 : 0.132,
        heavy ? 0.244 : 0.17,
        id === 'soft' || id === 'stock' ? cloth : armor,
      );
      if (id === 'soft') mesh(g, 'cyl', 0, -0.074, 0, 0.14, 0.036, 0.159, trim);
      if (id === 'guard' || heavy)
        mesh(
          g,
          'sphere',
          side * (heavy ? 0.159 : 0.096),
          -0.04,
          0,
          0.071,
          heavy ? 0.162 : 0.113,
          heavy ? 0.218 : 0.151,
          trim,
        );
      if (id === 'flex') for (const y of [-0.014, -0.079]) mesh(g, 'cyl', 0, y, 0, 0.158, 0.044, 0.181, trim);
      if (id === 'crystal')
        mesh(g, 'facet', side * 0.136, 0.04, 0, 0.106, 0.19, 0.181, violet).rotation.z = -side * 0.56;
    });
    mount(elbows[i], 'gloves', (g, id) => {
      mesh(g, 'capsule', 0, -0.265, 0, 0.181, 0.134, 0.199, dark);
      mesh(g, 'sphere', -side * 0.066, -0.271, 0.068, 0.047, 0.076, 0.043, dark);
      mesh(g, 'cyl', 0, -0.184, 0, 0.106, 0.095, 0.109, armor);
      if (id === 'field-gloves') mesh(g, 'cyl', 0, -0.24, 0, 0.101, 0.038, 0.108, cloth);
      if (id === 'grip') mesh(g, 'sphere', side * 0.059, -0.301, 0, 0.049, 0.076, 0.096, trim);
      if (id === 'tech-gloves') {
        box(g, side * 0.084, -0.188, 0, 0.076, 0.171, 0.151, trim);
        box(g, side * 0.124, -0.193, 0, 0.02, 0.089, 0.092, cyan);
      }
      if (id === 'flux-gloves')
        for (const y of [-0.211, -0.149]) mesh(g, 'cyl', 0, y, 0, 0.111, 0.027, 0.114, light);
      if (id === 'echo-gloves')
        mesh(g, 'duct', side * 0.093, -0.212, 0, 0.066, 0.116, 0.098, cyan).rotation.y = Math.PI / 2;
    });
    mount(feet[i], 'boots', (g, id) => {
      if (id === 'field-boots') mesh(g, 'sphere', 0, 0.013, 0.19, 0.102, 0.069, 0.089, trim);
      const trail = id === 'trail',
        heavy = id === 'titan-boots';
      const depth = trail ? 0.173 : 0.204;
      mesh(g, 'sphere', 0, 0.003, 0.058, heavy ? 0.142 : 0.113, 0.104, depth, armor);
      mesh(
        g,
        'sphere',
        0,
        trail ? -0.081 : -0.064,
        0.058,
        heavy ? 0.145 : 0.121,
        trail ? 0.022 : 0.041,
        depth,
        trail ? trim : dark,
      );
      if (heavy) mesh(g, 'capsule', 0, 0.117, 0.064, 0.257, 0.161, 0.164, trim);
      if (id === 'endurance') mesh(g, 'sphere', 0, -0.035, 0.063, 0.136, 0.039, 0.214, trim);
      if (id === 'phase-boots') mesh(g, 'sphere', 0, -0.048, -0.084, 0.117, 0.025, 0.171, cyan);
    });
  }
  const marks = [
    rankMarker(THREE, primitives, head, 'helmet', 0, 0.178, 0.19, 0.68),
    rankMarker(THREE, primitives, body, 'suit', 0, 1.122, 0.27, 0.82),
    rankMarker(THREE, primitives, body, 'pack', 0, 1.1, -0.45, 0.83),
  ];
  return (look, time) => {
    for (const mount of mounts) mount.update(look?.loadout?.[mount.slot], time);
    for (const mark of marks) mark(look);
  };
}
