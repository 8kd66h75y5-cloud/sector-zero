import { mutationModel } from './mutations.js';
import { operatorGear } from './operator.js';

// Width, height, visor, cadence. Mutation models also apply their intrinsic width.
const builds = {
  vanguard: [1.03, 1, '#ffa434', 8],
  spectre: [0.83, 0.99, '#68ccff', 9.4],
  warden: [1, 0.96, '#9fe5bc', 8.2],
  nomad: [0.92, 1.02, '#ffdc85', 8.7],
  phoenix: [0.89, 1, '#ff7031', 8.4],
  sentinel: [1.09, 1.04, '#ffbc45', 7.4],
  atlas: [1.08, 1.07, '#ff9723', 7],
  echo: [0.92, 1.03, '#46fff0', 9.6],
  chimera: [0.97, 1.01, '#be75ff', 8.6],
};

function insignia({ mesh, box, mat }, id, body, side, leg, arm, light) {
  const steel = mat('#95a4a8', 0.58, 0.42);
  const x = side;
  switch (id) {
    case 'spectre':
      mesh(body, 'capsule', x * 0.22, 1.5, -0.15, 0.08, 0.23, 0.12, steel).rotation.x = -0.6;
      mesh(leg, 'capsule', x * 0.121, -0.19, 0, 0.025, 0.146, 0.048, light);
      break;
    case 'warden':
      mesh(body, 'capsule', x * 0.32, 1.21, -0.24, 0.15, 0.31, 0.17, steel);
      mesh(body, 'cyl', x * 0.32, 1.34, -0.24, 0.08, 0.053, 0.09, light);
      if (x > 0) box(arm, 0.11, -0.13, 0, 0.08, 0.19, 0.12, steel);
      break;
    case 'nomad':
      if (x > 0) {
        mesh(body, 'sphere', 0, 1.48, 0, 0.34, 0.099, 0.275, mat('#c4a471')).rotation.z = 0.1;
        mesh(body, 'capsule', 0.29, 1.23, -0.18, 0.17, 0.3, 0.084, mat('#96805c')).rotation.z = 0.24;
      }
      mesh(leg, 'capsule', x * 0.13, -0.18, 0, 0.115, 0.116, 0.215, mat('#726c45'));
      break;
    case 'phoenix':
      for (let i = 0; i < 2; i++)
        mesh(
          body,
          'capsule',
          x * (0.25 + i * 0.09),
          1.46,
          -0.2,
          0.067,
          0.26 - i * 0.08,
          0.135,
          i ? light : mat('#b66540', 0.6, 0.34),
        ).rotation.z = -x * 0.28;
      mesh(arm, 'duct', 0, -0.12, 0, 0.109, 0.12, 0.071, light).rotation.x = Math.PI / 2;
      break;
    case 'sentinel':
      mesh(arm, 'capsule', x * 0.085, -0.12, 0, 0.126, 0.158, 0.28, steel);
      mesh(arm, 'cyl', x * 0.05, -0.16, 0, 0.151, 0.049, 0.155, light);
      mesh(body, 'sphere', x * 0.245, 1.45, -0.08, 0.147, 0.176, 0.246, steel);
      break;
    case 'atlas':
      mesh(leg, 'facet', x * 0.115, -0.19, 0.012, 0.114, 0.23, 0.179, mat('#ac682c'));
      break;
    case 'echo':
      mesh(body, 'duct', x * 0.244, 1.51, -0.194, 0.095, 0.185, 0.06, light).rotation.z = -x * 0.48;
      break;
    case 'chimera':
      mesh(arm, 'facet', x * 0.11, -0.11, 0, 0.06, 0.18, 0.114, light).rotation.z = x * 0.23;
      break;
    default:
      mesh(body, 'capsule', x * 0.235, 1.385, 0.167, 0.134, 0.145, 0.18, steel).rotation.z = x * 0.45;
      mesh(arm, 'cyl', 0, -0.105, 0, 0.126, 0.056, 0.135, light);
  }
}

export function operatorModel(THREE, primitives, definition, look) {
  const { mesh, mat } = primitives;
  const { id, color } = definition;
  const [width, height, tint, cadence] = builds[id] ?? builds.vanguard;
  const root = new THREE.Group();
  function joint(parent, name, x = 0, y = 0) {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(x, y, 0);
    parent.add(group);
    return group;
  }
  const pelvis = joint(root, 'pelvis');
  const body = joint(pelvis, 'spine');
  const head = joint(body, 'head', 0, 1.704);
  const arms = [],
    elbows = [],
    legs = [],
    knees = [],
    feet = [];
  root.userData = { kind: 'player', arms, legs };
  const dark = mat('#1b252c', 0.12, 0.77);
  const light = mat(tint, 0.08, 0.24, true);
  const cloth = mat(color ?? '#56656a', 0, 0.91);
  mesh(body, 'sphere', 0, 1.248, 0, 0.359, 0.277, 0.228, cloth);
  mesh(body, 'cyl', 0, 1.486, 0, 0.174, 0.153, 0.154, dark);
  mesh(pelvis, 'sphere', 0, 0.881, 0, 0.303, 0.17, 0.2, dark);
  mesh(pelvis, 'cyl', 0, 0.938, 0, 0.321, 0.083, 0.222, dark);
  for (const side of [-1, 1]) {
    const leg = joint(pelvis, 'hip', side * 0.155, 0.85);
    const knee = joint(leg, 'knee', 0, -0.39);
    const foot = joint(knee, 'ankle', 0, -0.355);
    const arm = joint(body, 'shoulder', side * 0.425, 1.362);
    const elbow = joint(arm, 'elbow', 0, -0.303);
    legs.push(leg);
    knees.push(knee);
    feet.push(foot);
    arms.push(arm);
    elbows.push(elbow);
    mesh(leg, 'capsule', 0, -0.168, 0, 0.264, 0.262, 0.296, cloth);
    mesh(knee, 'capsule', 0, -0.167, -0.012, 0.214, 0.234, 0.222, dark);
    mesh(knee, 'sphere', 0, -0.025, 0.068, 0.109, 0.119, 0.082, cloth);
    mesh(arm, 'capsule', 0, -0.142, 0, 0.215, 0.229, 0.243, cloth);
    mesh(elbow, 'capsule', 0, -0.098, 0, 0.191, 0.183, 0.203, dark);
    insignia(primitives, id, body, side, leg, arm, light);
  }
  const sync = operatorGear(THREE, primitives, { body, head, arms, elbows, feet, dark, light, cloth });
  const mutate = mutationModel(THREE, primitives, body, id);
  root.scale.set(width * body.scale.x, height, 1);
  body.scale.x = 1;
  let run = 0,
    jump = 0,
    boost = 0;
  function animate({
    time = 0,
    speed = 0,
    face = 0,
    dt = 1,
    airborne,
    boosting,
    effects,
    look: current = look,
  }) {
    const blend = 1 - Math.exp(-14 * dt);
    run += (Math.min(speed, 1) - run) * blend;
    jump += ((airborne ? 1 : 0) - jump) * blend;
    boost += ((boosting ? 1 : 0) - boost) * blend;
    const phase = time * cadence;
    const swing = Math.sin(phase) * run * (1 - jump);
    const breath = Math.sin(time * 2.45) * (1 - run);
    root.rotation.y = face;
    pelvis.position.y = -0.028 * swing * swing;
    body.rotation.set(run * 0.105 + boost * 0.16, swing * 0.136, swing * 0.018);
    // Keep the pivot at belt height while preserving mutation mount coordinates.
    body.position.set(0, 0.009 * breath, -0.94 * Math.sin(body.rotation.x));
    head.rotation.set(-body.rotation.x * 0.74 + breath * 0.021, -swing * 0.093, 0);
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      const stride = side * swing;
      const lift = run * (1 - jump) * Math.max(0, side * Math.cos(phase));
      const bend = 0.09 + 0.81 * lift + 0.74 * jump;
      legs[i].rotation.set(-stride * 0.58 - bend * 0.49 - jump * side * 0.35, side * 0.074, side * 0.057);
      knees[i].rotation.x = bend;
      feet[i].rotation.x = -legs[i].rotation.x - bend + 0.32 * lift + 0.44 * jump;
      arms[i].rotation.set(
        stride * 0.62 + 0.09 + 0.29 * boost,
        0,
        side * (0.123 + 0.018 * breath + 0.48 * jump),
      );
      elbows[i].rotation.x = -0.32 - 0.54 * run + stride * 0.16;
    }
    sync(current, effects ? time : 0);
    mutate?.(current, effects ? time : 0);
  }
  animate({});
  return { root, animate };
}
