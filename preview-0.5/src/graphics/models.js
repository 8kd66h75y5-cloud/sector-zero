import { TAU } from '../math.js';
export function proceduralModels(THREE, { mat, mesh, box }) {
  function moduleModel(id, color) {
    let group = new THREE.Group(),
      metal = mat('#394d5c', 0.68, 0.37),
      light = mat(color, 0.15, 0.25, true);
    mesh(group, 'sphere', 0, 0, 0, 0.37, 0.31, 0.36, metal);
    mesh(group, 'sphere', 0, 0, 0.24, 0.21, 0.17, 0.13, light);
    for (let i = 0; i < 4; i++) {
      let a = (i * TAU) / 4;
      let arm = box(
        group,
        Math.cos(a) * 0.37,
        0,
        Math.sin(a) * 0.37,
        0.36,
        0.1,
        0.13,
        mat('#62737c', 0.45),
        -a,
      );
      mesh(group, 'sphere', Math.cos(a) * 0.57, 0, Math.sin(a) * 0.57, 0.14, 0.12, 0.14, light);
    }
    let rr = mesh(group, 'ring', 0, 0, 0, 0.48, 0.48, 0.48, light);
    rr.rotation.x = Math.PI / 2;
    if (id === 'nova') {
      mesh(group, 'cyl', 0, -0.18, 0, 0.36, 0.12, 0.36, metal);
    }
    if (id === 'frost') mesh(group, 'cone', 0, 0.31, 0, 0.22, 0.35, 0.22, light);
    if (id === 'echo') {
      let q = mesh(group, 'ring', 0, 0.16, 0, 0.35, 0.35, 0.35, light);
      q.rotation.x = Math.PI / 2;
    }
    return group;
  }
  function actor(color, kind = 'player') {
    let g = new THREE.Group(),
      skin = mat(kind === 'player' ? '#c3a78a' : '#a9b5a0', 0, 0.86),
      cloth = mat(color, 0, 0.85),
      armor = mat(kind === 'player' ? '#3b505b' : '#536260', 0.25, 0.68),
      dark = mat('#26353d', 0.15, 0.8),
      light = mat(kind === 'player' ? '#a1e5e3' : '#d5e8a9', 0.08, 0.3, true);
    const isPlayer = kind === 'player';
    mesh(g, 'capsule', 0, 1.17, 0, 0.68, 0.39, 0.45, cloth);
    mesh(g, 'sphere', 0, 1.37, 0, 0.48, 0.23, 0.3, cloth);
    box(g, 0, 1.14, 0.2, 0.56, 0.47, 0.12, armor);
    box(g, 0, 0.92, 0, 0.59, 0.14, 0.42, dark);
    mesh(g, 'sphere', 0, 1.69, 0, 0.27, 0.3, 0.25, isPlayer ? armor : skin);
    mesh(g, 'sphere', 0, 1.83, -0.02, 0.29, 0.16, 0.28, isPlayer ? dark : cloth);
    if (isPlayer) {
      mesh(g, 'sphere', 0, 1.72, 0.19, 0.235, 0.12, 0.105, light);
      box(g, 0, 1.53, 0.22, 0.33, 0.13, 0.07, dark);
      box(g, 0, 1.18, -0.3, 0.5, 0.48, 0.19, armor);
      box(g, 0, 1.19, -0.415, 0.24, 0.24, 0.04, light);
      for (const i of [-1, 1]) {
        box(g, i * 0.17, 1.02, 0.285, 0.15, 0.21, 0.06, mat('#788b83'));
        box(g, i * 0.28, 1.1, -0.38, 0.06, 0.46, 0.05, mat('#778783'));
      }
    } else {
      for (let i of [-1, 1]) mesh(g, 'sphere', i * 0.102, 1.72, 0.226, 0.041, 0.034, 0.023, light);
      box(g, 0, 1.57, 0.23, 0.15, 0.03, 0.025, dark);
    }
    let legs = [],
      arms = [];
    for (let i of [-1, 1]) {
      let hip = new THREE.Group();
      hip.position.set(i * 0.17, 0.83, 0);
      g.add(hip);
      mesh(hip, 'capsule', 0, -0.2, 0, 0.27, 0.27, 0.29, cloth);
      mesh(hip, 'capsule', 0, -0.5, 0.01, 0.25, 0.25, 0.26, armor);
      box(hip, 0, -0.64, 0.08, 0.3, 0.19, 0.4, dark);
      box(hip, 0, -0.35, 0.15, 0.2, 0.17, 0.06, armor);
      legs.push(hip);
      let sh = new THREE.Group();
      sh.position.set(i * 0.43, 1.38, 0);
      g.add(sh);
      mesh(sh, 'sphere', 0, 0, 0, 0.19, 0.14, 0.21, armor);
      mesh(sh, 'capsule', 0, -0.17, 0, 0.22, 0.23, 0.23, cloth);
      mesh(sh, 'capsule', 0, -0.39, 0.06, 0.2, 0.19, 0.2, isPlayer ? armor : skin);
      mesh(sh, 'sphere', 0, -0.5, 0.11, 0.115, 0.12, 0.13, isPlayer ? dark : skin);
      arms.push(sh);
    }
    if (kind === 'heavy' || kind === 'boss') {
      for (const i of [-1, 1]) mesh(g, 'sphere', i * 0.44, 1.31, 0, 0.28, 0.23, 0.29, armor);
      mesh(g, 'sphere', 0, 1.11, 0.25, 0.28, 0.24, 0.1, light);
    }
    g.userData = { legs, arms, kind };
    return g;
  }
  function animateActor(g, t, speed, face) {
    g.rotation.y = face;
    let stride = Math.min(1, speed) * Math.sin(t * 8) * 0.55;
    g.userData.legs.forEach((l, i) => (l.rotation.x = i === 0 ? stride : -stride));
    g.userData.arms.forEach(
      (a, i) =>
        (a.rotation.x =
          g.userData.kind === 'player'
            ? i === 0
              ? -stride * 0.7
              : stride * 0.7
            : -0.85 + (i === 0 ? stride : -stride) * 0.35),
    );
  }

  function character(definition, kind) {
    const root = actor(definition.color, kind);
    return { root, animate: ({ time, speed, face }) => animateActor(root, time, speed, face) };
  }
  return {
    operator: ({ definition }) => character(definition, 'player'),
    enemy: ({ definition }) => character(definition, definition.id),
    drone: ({ definition }) => {
      const root = moduleModel(definition.id, definition.color);
      return {
        root,
        animate: ({ time, preview, orbit }) => {
          root.rotation.y = preview ? orbit + time * 0.38 : time * 1.3;
        },
      };
    },
  };
}
