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
