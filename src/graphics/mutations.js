import { attachment } from './attachments.js';

// Intrinsic to the operator. All adornments sit outside the helmet and chest
// mounts, with details on the back that remain legible in the chase camera.
export function mutationModel(THREE, { mat, mesh, box }, root, id) {
  if (!['atlas', 'echo', 'chimera'].includes(id)) return;
  root.scale.x = id === 'atlas' ? 1.09 : id === 'echo' ? 0.9 : 1;
  const color = id === 'atlas' ? '#ffae36' : id === 'echo' ? '#3dfff0' : '#b164ff';
  const glow = mat(color, 0.08, 0.35, true);
  const amber = mat('#e78922', 0.19, 0.48);

  const update = attachment(THREE, root, 'mutation', (g, key) => {
    const rank = typeof key === 'number' ? key : 3;
    const animated = [];
    const patterns = [];
    for (const i of [-1, 1]) {
      if (id === 'atlas') {
        const crystal = (x, y, z, w, h, d, tilt, m) => {
          const facet = mesh(g, 'facet', i * x, y, z, w, h, d, m);
          facet.rotation.z = -i * tilt;
          return facet;
        };
        crystal(0.47, 1.41, 0, 0.25, 0.25, 0.38, 0.54, amber);
        if (rank >= 1) crystal(0.206, 1.27, 0.286, 0.095, 0.174, 0.09, 0.3, glow);
        if (rank >= 2) crystal(0.405, 1.46, -0.28, 0.155, 0.35, 0.17, 0.25, amber);
        if (key === 'A') {
          crystal(0.57, 1.54, -0.09, 0.226, 0.47, 0.265, 0.4, amber);
          crystal(0.622, 1.56, 0.078, 0.06, 0.26, 0.096, 0.4, glow);
        }
        if (key === 'B') {
          for (let k = 0; k < 3; k++) {
            animated.push(crystal(0.604 + k * 0.034, 1.275 + k * 0.108, 0, 0.15, 0.065, 0.245, 0.38, glow));
          }
        }
      } else if (id === 'echo') {
        box(g, i * 0.453, 1.491, 0, 0.046, 0.069, 0.444, glow);
        if (rank >= 1) box(g, i * 0.208, 1.31, 0.303, 0.038, 0.237, 0.04, glow).rotation.z = -i * 0.6;
        if (rank >= 2) box(g, i * 0.396, 1.395, -0.264, 0.04, 0.43, 0.044, glow).rotation.z = i * 0.09;
        if (key === 'A') {
          box(g, i * 0.565, 1.59, -0.189, 0.045, 0.852, 0.055, glow).rotation.z = -i * 0.43;
          box(g, i * 0.282, 1.124, 0.255, 0.034, 0.425, 0.035, glow).rotation.z = -i * 0.16;
        }
        if (key === 'B') {
          animated.push(mesh(g, 'duct', i * 0.108, 1.737, 0.308, 0.077, 0.077, 0.045, glow));
          mesh(g, 'duct', i * 0.36, 1.64, -0.23, 0.11, 0.11, 0.071, glow);
        }
      } else {
        const branch = (x, y, z, h, tilt) => {
          const line = box(g, i * x, y, z, 0.045, h, 0.038, glow);
          line.rotation.z = -i * tilt;
          patterns.push(line);
        };
        branch(0.458, 1.413, 0.224, 0.205, 0.97);
        branch(0.458, 1.413, -0.224, 0.205, 0.97);
        if (rank >= 1) mesh(g, 'facet', i * 0.565, 1.487, 0, 0.103, 0.118, 0.235, glow);
        if (rank >= 2) branch(0.202, 1.257, 0.312, 0.245, 0.588);
        if (key === 'A') {
          branch(0.302, 1.333, 0.305, 0.266, 1.24);
          branch(0.224, 1.406, 0.295, 0.174, -0.48);
          branch(0.486, 1.558, -0.231, 0.35, -0.33);
          branch(0.57, 1.58, -0.231, 0.182, 0.727);
        }
      }
    }
    if (id === 'chimera' && key === 'B') {
      for (const z of [0.334, -0.525]) {
        mesh(g, 'duct', 0, 1.015, z, 0.125, 0.125, 0.114, glow);
        animated.push(mesh(g, 'sphere', 0, 1.015, z, 0.081, 0.081, 0.081, glow));
      }
    }
    if (animated.length || patterns.length)
      return (time) => {
        const wave = Math.sin(time * 1.9);
        for (const line of patterns) line.scale.x = 0.045 + wave * 0.007;
        for (const part of animated) {
          if (id === 'atlas') part.rotation.z = -Math.sign(part.position.x) * (0.38 + wave * 0.145);
          else part.scale.x = part.scale.y = (id === 'echo' ? 0.077 : 0.081) * (1 + wave * 0.123);
        }
      };
  });
  return (look, time) => {
    const rank = look?.mutationRank ?? 0;
    update(rank === 3 ? look.mutationPath : rank, time);
  };
}
