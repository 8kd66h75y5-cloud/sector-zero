// Sector 07 personnel. All measurements are local to the existing simulation scale.
const uniforms = {
  mirage: ['#748ba4', '#607f98', '#94a7b3'],
  zero: ['#40365a', '#372e4b', '#453b59'],
  zero_core: ['#322444', '#513458', '#392c46'],
  frost: ['#adc9d6', '#87adbf', '#bdd2d5'],
  pulsar: ['#635b4b', '#696352', '#4b4d48'],
  orbital_resonance: ['#374959', '#586278', '#395062'],
  crystal: ['#43483f', '#394348', '#393f44'],
  conductor: ['#c9bda5', '#b7ab96', '#c1c8b7'],
  crystal_keeper: ['#6d7846', '#646f42', '#839059'],
  phantom: ['#9bbac2', '#a5baba', '#bfd4de'],
  rift: ['#483954', '#594968', '#443551'],
  resonator: ['#242e40', '#35445a', '#363c49'],
  crawler: ['#bc713c', '#d5853f', '#c49b45'],
  station_guardian: ['#586971', '#728085', '#465760'],
  walker: ['#78574b', '#a99f88', '#925e42'],
  runner: ['#393d45', '#684b55', '#494856'],
  heavy: ['#62594e', '#3b4448', '#53616a'],
  boss: ['#353439', '#574438', '#4c4a43'],
};
const skinTones = ['#a6ac94', '#909b8c', '#b4ae95'];

export function costume(kind, seed = 0) {
  const n = Math.abs(Math.trunc(seed)) % 36;
  return {
    fabric: uniforms[kind][n % 3],
    skin: skinTones[Math.floor(n / 3) % 3],
    accessory: Math.floor(n / 9) % 2,
    wear: Math.floor(n / 18),
  };
}

// A single shared set of light geometries for the archive and all crowd members.
export function resonantFactory(THREE, { mat, mesh, box, geos }) {
  geos.round = new THREE.SphereGeometry(1, 8, 6);
  geos.limb = new THREE.CapsuleGeometry(0.5, 1, 2, 7);
  const rings = [
    [0, 0],
    [0.8, 0],
    [1, 0.27],
    [1, 0.68],
    [0.8, 0.91],
    [0, 1],
  ];
  geos.shell = new THREE.LatheGeometry(
    rings.map(([r, y]) => new THREE.Vector2(r, y)),
    10,
  );

  function joint(parent, x, y, z) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    parent.add(group);
    return group;
  }
  const boot = mat('#252e31'),
    seam = mat('#1b2428'),
    steel = mat('#677477', 0.35),
    amber = mat('#d4a955'),
    light = mat('#ffd36a', 0, 0.45, true),
    dust = mat('#a99f88'),
    webbing = mat('#574a3b');

  return ({ definition }) => {
    const { id, cosmeticSeed = 0 } = definition;
    const style = costume(id, cosmeticSeed);
    const runner = id === 'runner',
      crawler = id === 'crawler',
      guardian = id === 'station_guardian',
      heavy =
        id === 'orbital_resonance' ||
        id === 'crystal_keeper' ||
        id === 'heavy' ||
        guardian ||
        id === 'resonator',
      boss = id === 'boss',
      broad = heavy || boss;
    const shirt = mat(style.fabric),
      skin = mat(style.skin),
      trousers = mat(runner ? '#354650' : '#414b52');
    const jacket = mat(runner ? '#684b55' : '#3b4448');
    const root = new THREE.Group();
    root.userData.cosmeticSeed = cosmeticSeed;
    const violet = mat('#a381ff', 0, 0.4, true);
    if (id === 'zero_core') {
      const orbit = joint(root, 0, 1.1, 0);
      mesh(orbit, 'round', 0, 0, 0, 0.48, 0.56, 0.48, light);
      const shell = joint(orbit, 0, 0, 0);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const piece = mesh(
          shell,
          'round',
          Math.sin(a) * 0.69,
          0,
          Math.cos(a) * 0.69,
          0.23,
          0.54,
          0.24,
          i % 2 ? steel : violet,
        );
        piece.rotation.z = Math.sin(a) * 0.4;
      }
      for (const s of [-1, 1])
        mesh(orbit, 'duct', 0, s * 0.58, 0, 0.59, 0.59, 0.36, violet).rotation.x = Math.PI / 2;
      return {
        root,
        animate({ time, face }) {
          root.rotation.y = face;
          orbit.position.y = 1.1 + 0.08 * Math.sin(time);
          shell.rotation.y = time * 0.48;
          shell.rotation.z = 0.24 * Math.sin(time * 0.6);
        },
      };
    }
    const hips = joint(root, 0, 0.91, 0),
      body = joint(hips, 0, 0.04, 0);
    const width = boss ? 0.41 : heavy ? 0.39 : runner ? 0.25 : 0.29;
    const depth = broad ? 0.25 : 0.195;
    const chest = joint(body, 0, 0, 0);
    chest.scale.set(width, 0.61, depth);
    mesh(chest, 'shell', 0, 0, 0, 1, 1, 1, shirt);
    mesh(hips, 'round', 0, 0, 0, width * 0.91, 0.15, depth, trousers);
    mesh(body, 'cyl', 0, 0.025, 0, width * 0.94, 0.094, depth, boot);
    box(body, 0, 0.024, depth, 0.115, 0.07, 0.035, steel);
    const head = joint(body, 0, 0.55, 0.055);
    mesh(head, 'round', 0, 0, 0, 0.125, 0.15, 0.13, skin);
    mesh(head, 'shell', 0, 0.025, 0.02, 0.178, 0.393, 0.166, skin);
    mesh(head, 'round', 0, 0.126, 0.08, 0.134, 0.112, 0.128, skin);
    mesh(head, 'round', 0, 0.166, 0.192, 0.032, 0.048, 0.036, skin);
    for (const side of [-1, 1]) {
      mesh(head, 'round', 0.163 * side, 0.181, 0.022, 0.035, 0.057, 0.036, skin);
      mesh(head, 'round', 0.069 * side, 0.214, 0.168, 0.069, 0.047, 0.03, seam).rotation.z = side * 0.15;
      mesh(head, 'round', 0.069 * side, 0.212, 0.191, 0.043, 0.023, 0.016, light);
    }
    mesh(head, 'round', 0, 0.084, 0.197, 0.06, 0.008, 0.01, seam);
    if (crawler) {
      mesh(head, 'round', 0, 0.346, 0, 0.235, 0.142, 0.222, mat('#c49b45'));
      mesh(head, 'cyl', 0, 0.318, 0.04, 0.247, 0.038, 0.257, amber);
      for (const s of [-1, 1]) box(body, s * 0.132, 0.31, 0.173, 0.055, 0.44, 0.042, dust);
    } else if (runner) {
      // Recessed face framed by a hood and a folded neck wrap.
      mesh(head, 'round', 0, 0.23, -0.047, 0.232, 0.26, 0.196, mat('#393d45'));
      for (const side of [-1, 1])
        mesh(head, 'limb', side * 0.172, 0.22, 0.07, 0.092, 0.17, 0.19, mat('#393d45')).rotation.z =
          side * 0.21;
      mesh(head, 'round', 0, 0.37, 0.09, 0.212, 0.104, 0.158, mat('#393d45'));
      mesh(head, 'round', 0, 0.035, 0.028, 0.245, 0.093, 0.233, jacket);
      box(body, -0.19, 0.33, -0.16, 0.11, 0.4, 0.06, jacket).rotation.z = 0.15;
    } else if (boss) {
      for (let i = -2; i <= 2; i++)
        mesh(
          head,
          'facet',
          i * 0.077,
          0.402 - Math.abs(i) * 0.026,
          0,
          0.064,
          0.185 - Math.abs(i) * 0.03,
          0.095,
          amber,
        ).rotation.z = -i * 0.29;
    } else if (heavy || style.accessory) {
      mesh(head, 'round', 0, 0.334, 0.005, 0.21, 0.122, 0.207, heavy ? steel : shirt);
      mesh(head, 'cyl', 0, 0.302, 0.044, 0.225, 0.032, 0.24, heavy ? jacket : webbing);
      box(head, 0, 0.36, 0.2, 0.08, 0.045, 0.02, amber);
    } else {
      mesh(head, 'round', 0, 0.342, -0.018, 0.182, 0.095, 0.168, webbing);
    }
    if (id === 'conductor') {
      mesh(body, 'shell', 0, -0.35, -0.06, 0.35, 0.87, 0.23, shirt);
      for (const side of [-1, 1]) box(body, side * 0.13, 0.15, 0.19, 0.034, 0.71, 0.04, mat('#bc9165', 0.35));
    }
    if (id === 'crystal' || id === 'crystal_keeper') {
      const keeper = id === 'crystal_keeper';
      for (const side of [-1, 1])
        for (let n = 0; n < 3; n++)
          mesh(
            body,
            keeper ? 'round' : 'facet',
            side * (0.21 + n * 0.096),
            0.44 + n * 0.07,
            0.16,
            keeper ? 0.155 : 0.08,
            0.25,
            0.13,
            n === 1 ? light : amber,
          ).rotation.z = -side * 0.44;
    }
    if (id === 'frost') {
      mesh(body, 'round', 0, 0.52, 0, 0.37, 0.14, 0.29, mat('#e2eff5'));
      for (const side of [-1, 1])
        mesh(body, 'shell', side * 0.17, 0.14, 0.16, 0.135, 0.29, 0.098, mat('#adc9d6'));
    }
    if (id === 'pulsar' || id === 'orbital_resonance') {
      const glow = mat(id === 'pulsar' ? '#d9bd78' : '#93ddff', 0, 0.3, true);
      for (const radius of [0.09, 0.17]) mesh(body, 'duct', 0, 0.32, 0.32, radius, radius, 0.14, glow);
      if (id === 'orbital_resonance')
        for (const s of [-1, 1])
          mesh(head, 'ring', 0, 0.45, 0, 0.4, 0.4, 0.42, glow).rotation.x = 1.57 + s * 0.43;
    }
    if (id === 'mirage')
      for (const z of [-0.04, 0.04])
        mesh(body, 'ring', 0, 0.32, 0.25 + z, 0.22, 0.21, 0.23, mat('#9abfff', 0, 0.3, true));
    if (id === 'zero')
      for (const side of [-1, 1])
        mesh(body, 'facet', 0.16 * side, 0.32, 0.18, 0.1, 0.31, 0.11, side === 1 ? violet : light);
    if (id === 'phantom') mesh(body, 'shell', 0, -0.26, -0.1, 0.36, 0.78, 0.22, shirt);
    if (id === 'rift')
      for (const s of [-1, 1])
        mesh(body, 'facet', s * 0.115, 0.33, 0.2, 0.08, 0.23, 0.09, mat('#8874b1', 0, 0.3, true)).rotation.z =
          s * 0.32;
    if (id === 'resonator')
      for (const radius of [0.11, 0.21, 0.31])
        mesh(body, 'ring', 0, 0.34, 0.34, radius, radius, 0.21, mat('#70d5ff', 0, 0.3, true));
    if (id === 'walker') {
      // Contrasting shirt placket, work pockets and a stitched 07 patch.
      box(body, 0, 0.31, 0.189, 0.026, 0.46, 0.02, webbing);
      for (const side of [-1, 1]) {
        const pocket = joint(body, side * 0.132, 0.319, 0.169);
        pocket.rotation.y = side * 0.33;
        box(pocket, 0, 0, 0, 0.137, 0.132, 0.029, shirt);
        box(pocket, 0, 0.055, 0.017, 0.14, 0.026, 0.018, webbing);
      }
      const tag = joint(body, -0.128, 0.33, 0.198);
      tag.rotation.y = -0.33;
      box(tag, 0, 0, 0, 0.11, 0.063, 0.01, seam);
      mesh(tag, 'ring', -0.021, 0, 0.007, 0.015, 0.022, 0.018, dust);
      box(tag, 0.02, 0.02, 0.007, 0.032, 0.005, 0.006, dust);
      box(tag, 0.022, 0, 0.007, 0.006, 0.045, 0.006, dust).rotation.z = -0.35;
    } else if (broad) {
      mesh(body, 'shell', 0, 0.078, 0.018, width * 1.04, 0.47, depth * 1.06, jacket);
      for (const side of [-1, 1]) {
        box(body, side * 0.205, 0.33, 0.237, 0.073, 0.437, 0.056, webbing);
        box(body, side * 0.205, 0.408, 0.27, 0.078, 0.055, 0.014, amber);
      }
      if (boss || guardian) {
        mesh(body, 'duct', 0, 0.32, 0.294, 0.162, 0.162, 0.082, steel);
        mesh(body, 'facet', 0, 0.32, 0.312, 0.126, 0.164, 0.125, light);
      } else {
        box(body, 0, 0.255, 0.288, 0.36, 0.064, 0.026, dust);
        box(body, 0, 0.165, 0.288, 0.36, 0.029, 0.026, steel);
      }
    }
    if (runner) box(body, 0, 0.312, depth + 0.019, 0.068, 0.603, 0.037, webbing).rotation.z = -0.72;
    if (style.accessory) {
      box(body, 0.239, 0.11, 0.16, 0.154, 0.174, 0.14, boot).rotation.z = 0.16;
      box(body, 0.239, 0.14, 0.231, 0.14, 0.037, 0.014, steel);
    }
    const legs = [],
      arms = [];
    for (const side of [-1, 1]) {
      const thigh = joint(hips, side * (broad ? 0.18 : 0.14), 0, 0);
      const calf = joint(thigh, 0, -0.4, 0);
      const foot = joint(calf, 0, -0.4, 0);
      const girth = broad ? 0.267 : runner ? 0.193 : 0.219;
      mesh(thigh, 'limb', 0, -0.19, 0, girth, 0.255, girth, trousers);
      mesh(calf, 'limb', 0, -0.187, 0, girth * 0.82, 0.24, girth * 0.86, trousers);
      mesh(calf, 'round', 0, -0.015, 0.057, girth * 0.42, 0.105, 0.068, style.wear ? webbing : boot);
      mesh(calf, 'cyl', 0, -0.305, 0, girth * 0.46, 0.129, girth * 0.48, boot);
      mesh(foot, 'round', 0, -0.009, 0.063, girth * 0.49, 0.092, 0.182, boot);
      mesh(foot, 'cyl', 0, -0.086, 0.066, girth * 0.49, 0.048, 0.179, seam).name = 'sole';
      legs.push({ thigh, calf, foot, side });
      const shoulder = joint(body, side * width, 0.477, 0);
      const elbow = joint(shoulder, 0, -0.332, 0);
      const sleeveWidth = broad ? 0.244 : 0.188;
      mesh(shoulder, 'limb', 0, -0.116, 0, sleeveWidth, 0.227, sleeveWidth, shirt);
      mesh(
        shoulder,
        'cyl',
        0,
        -0.266,
        0,
        sleeveWidth * 0.51,
        0.074,
        sleeveWidth * 0.51,
        style.wear ? webbing : dust,
      );
      mesh(elbow, 'limb', 0, -0.132, 0, 0.151, 0.194, 0.158, broad ? jacket : skin);
      mesh(elbow, 'round', 0, -0.328, 0.018, 0.082, 0.108, 0.096, broad ? boot : skin);
      mesh(elbow, 'cyl', 0, -0.196, 0, 0.077, 0.022, 0.082, amber);
      if (broad) {
        const plate = heavy && side === 1 ? 0.158 : 0.225;
        mesh(shoulder, 'round', side * 0.05, 0, 0, plate, 0.146, plate, steel);
        if (boss) {
          for (let i = 0; i < 3; i++)
            mesh(
              shoulder,
              'facet',
              side * (0.04 + i * 0.089),
              0.132,
              -0.068 + i * 0.075,
              0.106,
              0.363 - i * 0.04,
              0.12,
              i === 1 ? light : amber,
            ).rotation.z = -side * (0.28 + i * 0.38);
        } else if (side === -1) {
          mesh(shoulder, 'round', -0.067, -0.107, 0, 0.199, 0.116, 0.21, jacket);
          box(shoulder, 0, -0.103, 0.196, 0.16, 0.038, 0.025, amber);
        }
      }
      shoulder.rotation.z = side * (broad ? 0.245 : 0.145);
      arms.push({ shoulder, elbow, side });
    }
    const cadence = crawler ? 2.45 : runner ? 1.52 : boss ? 1.56 : heavy ? 1.7 : 1.75;
    function animate({ time, speed, face }) {
      root.rotation.y = face;
      const phase = time * cadence,
        gait = Math.min(speed, 1);
      const swing = Math.sin(phase) * gait;
      let reach = 0;
      for (const { thigh, calf, foot, side } of legs) {
        const hip = crawler
          ? -0.75 + side * swing * 0.36
          : side * swing * (runner ? 0.69 : broad ? 0.32 : 0.46);
        const knee = crawler
          ? 1.64 + 0.24 * side * swing
          : gait * (0.07 + Math.max(0, side * Math.cos(phase)) * (runner ? 1.14 : 0.66));
        thigh.rotation.x = hip;
        calf.rotation.x = knee;
        foot.rotation.x = -hip - knee;
        reach = Math.max(reach, 0.4 * (Math.cos(hip) + Math.cos(hip + knee)));
      }
      hips.position.y = 0.11 + reach;
      body.rotation.x = crawler ? 1.17 : runner ? 0.29 : broad ? 0.083 : 0.155;
      body.rotation.y = swing * (broad ? 0.15 : 0.1);
      head.rotation.x = -body.rotation.x * 0.72;
      head.rotation.z = runner ? 0 : 0.05;
      for (const { shoulder, elbow, side } of arms) {
        shoulder.rotation.x = crawler
          ? -1.07 - side * swing * 0.43
          : (runner ? 0.25 : broad ? -0.18 : -0.52) - side * swing * (runner ? 0.83 : 0.35);
        elbow.rotation.x = crawler ? -0.32 : runner ? -1.27 : broad ? -0.48 : -0.36 - side * 0.13;
      }
    }
    return { root, animate };
  };
}
