// The anchor lives as long as its model. Meshes borrow the renderer's shared
// geometry and materials, so a change only detaches this anchor's children.
export function attachment(THREE, parent, slot, build, x = 0, y = 0, z = 0) {
  const anchor = new THREE.Group();
  anchor.name = slot;
  anchor.position.set(x, y, z);
  parent.add(anchor);
  let animate;
  return (key, time) => {
    const id = key ?? 'stock';
    if (anchor.userData.visualId !== id) {
      anchor.clear();
      anchor.userData.visualId = id;
      animate = build(anchor, id);
    }
    animate?.(time);
  };
}

// A small light, backing plate and third segment. Rebuild only when the rank changes.
export function rankMarker(THREE, { mat, box }, parent, slot, x, y, z, scale = 1) {
  const sign = Math.sign(z) || 1;
  const glow = mat('#f2b14b', 0, 0.3, true);
  const panel = mat('#60777d', 0.6, 0.4);
  const mount = attachment(
    THREE,
    parent,
    slot + '-rank',
    (g, rank) => {
      if (!rank) return;
      g.scale.setScalar(scale);
      if (rank >= 2) box(g, 0, 0, 0, 0.24, 0.105, 0.035, panel);
      for (let i = 0; i < rank; i++)
        box(g, (i - (rank - 1) / 2) * 0.064, 0, sign * 0.024, 0.037, 0.069, 0.02, glow);
    },
    x,
    y,
    z,
  );
  return (look) => mount(look?.ranks?.[slot] ?? 0);
}
