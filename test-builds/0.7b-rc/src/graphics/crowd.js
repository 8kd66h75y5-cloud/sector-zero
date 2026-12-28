// The procedural rigs keep independent poses. Submit matching pieces together,
// leaving imported models and their animation/disposal hooks untouched.
export function createCrowd(THREE, parent, limit) {
  const frustum = new THREE.Frustum(),
    clip = new THREE.Matrix4(),
    bounds = new THREE.Sphere();
  const batches = new Map(),
    rigs = new WeakMap();
  function register(root) {
    const parts = [];
    root.traverse((piece) => {
      if (!piece.isMesh) return;
      const key = piece.geometry.id + ':' + piece.material.id;
      let group = batches.get(key);
      if (!group) {
        // The current rigs have fewer than twelve copies of any single piece.
        group = new THREE.InstancedMesh(piece.geometry, piece.material, limit * 12);
        group.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        group.castShadow = group.receiveShadow = true;
        group.frustumCulled = false;
        group.count = 0;
        group.name = 'crowd';
        parent.add(group);
        batches.set(key, group);
      }
      parts.push({ piece, group });
    });
    rigs.set(root, parts);
    root.removeFromParent();
    return parts;
  }
  return function update(roots, camera, shadows) {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    for (const group of batches.values()) group.count = 0;
    for (const root of roots) {
      const parts = rigs.get(root) ?? register(root);
      // Include a margin for the actor's shadow, outstretched limbs and animation.
      bounds.center.copy(root.position);
      bounds.center.y += root.scale.y;
      bounds.radius = root.scale.y * (shadows ? 2.7 : 1.55);
      if (!frustum.intersectsSphere(bounds)) continue;
      root.updateMatrixWorld(true);
      for (const { piece, group } of parts) group.setMatrixAt(group.count++, piece.matrixWorld);
    }
    for (const group of batches.values()) {
      group.visible = group.count > 0;
      if (group.visible) group.instanceMatrix.needsUpdate = true;
    }
  };
}
