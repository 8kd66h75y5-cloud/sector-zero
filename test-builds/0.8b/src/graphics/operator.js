import { attachment, rankMarker } from './attachments.js';
export function operatorGear(THREE, primitives, root) {
  const { mesh, box, mat } = primitives;
  const dark = mat('#26353d', 0.15, 0.8);
  const light = mat('#a1e5e3', 0.08, 0.3, true);
  const armor = mat('#3b505b', 0.25, 0.68);
  const helmet = attachment(
    THREE,
    root,
    'helmet',
    (g, id) => {
      mesh(g, 'sphere', 0, 0, 0, 0.27, 0.3, 0.25, armor);
      if (id === 'scout-helm') {
        mesh(g, 'sphere', 0, 0.055, 0.015, 0.286, 0.11, 0.266, dark);
        mesh(g, 'sphere', 0, 0.055, 0.21, 0.235, 0.047, 0.088, mat('#4dbdff', 0, 0.2, true));
        box(g, -0.25, 0.18, -0.03, 0.036, 0.36, 0.05, dark).rotation.x = -0.28;
      } else {
        mesh(g, 'sphere', 0, 0.14, -0.02, 0.29, 0.16, 0.28, dark);
        if (id === 'field-mk2') {
          box(g, 0, 0.04, 0.2, 0.54, 0.24, 0.15, dark);
          box(g, 0, 0.045, 0.275, 0.43, 0.13, 0.033, mat('#ffaf47', 0, 0.3, true));
          for (const i of [-1, 1]) box(g, i * 0.265, 0, 0, 0.096, 0.25, 0.25, armor);
        } else {
          mesh(g, 'sphere', 0, 0.03, 0.19, 0.235, 0.12, 0.105, light);
        }
        box(g, 0, -0.16, 0.22, 0.33, 0.13, 0.07, dark);
      }
    },
    0,
    1.69,
    0,
  );

  const pack = attachment(
    THREE,
    root,
    'pack',
    (g, id) => {
      if (id === 'scout-pack') {
        box(g, 0, 0, 0, 0.35, 0.33, 0.16, armor);
        box(g, 0, 0.106, -0.09, 0.37, 0.08, 0.06, dark);
        box(g, 0, 0, -0.09, 0.07, 0.31, 0.05, dark);
      } else if (id === 'energy-pack') {
        box(g, 0, 0.02, -0.04, 0.63, 0.6, 0.23, dark);
        for (const i of [-1, 1]) {
          mesh(g, 'cyl', i * 0.26, 0.12, -0.13, 0.102, 0.72, 0.102, armor);
          mesh(g, 'cyl', i * 0.26, 0.33, -0.13, 0.11, 0.14, 0.11, light);
        }
        box(g, 0, 0.03, -0.159, 0.18, 0.4, 0.05, light);
      } else {
        box(g, 0, 0, 0, 0.5, 0.48, 0.19, armor);
        box(g, 0, 0.01, -0.115, 0.24, 0.24, 0.04, light);
        for (const i of [-1, 1]) box(g, i * 0.28, -0.08, -0.08, 0.06, 0.46, 0.05, mat('#778783'));
      }
    },
    0,
    1.18,
    -0.3,
  );

  const suit = attachment(THREE, root, 'suit', (g, id) => {
    if (id !== 'vanguard-mk3') return;
    box(g, 0, 1.18, 0.25, 0.69, 0.46, 0.17, armor);
    for (const i of [-1, 1]) {
      box(g, i * 0.33, 1.25, 0.19, 0.14, 0.34, 0.17, dark).rotation.z = -i * 0.22;
      box(g, i * 0.45, 1.39, 0, 0.34, 0.24, 0.46, armor).rotation.z = -i * 0.25;
    }
  });
  const marks = [
    rankMarker(THREE, primitives, root, 'helmet', 0, 1.88, 0.225, 0.85),
    rankMarker(THREE, primitives, root, 'suit', 0, 1.22, 0.345),
    rankMarker(THREE, primitives, root, 'pack', 0, 1.19, -0.43),
  ];
  return (look) => {
    suit(look?.loadout?.suit);
    for (const mark of marks) mark(look);
    helmet(look?.loadout?.helmet);
    pack(look?.loadout?.pack);
  };
}
