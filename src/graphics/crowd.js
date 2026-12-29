// The procedural rigs keep independent poses. Submit matching pieces together,
// leaving imported models and their animation/disposal hooks untouched.
export function createCrowd(THREE, parent, limit) {
  const frustum = new THREE.Frustum(),
    clip = new THREE.Matrix4(),
    bounds = new THREE.Sphere();
  // Share one neutral textile material across palette variants. Emissive and
  // metallic parts keep their own surface response.
  const fabric = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  const ghost = fabric.clone();
  ghost.transparent = true;
  ghost.opacity = 0.65;
  const batches = new Map(),
    rigs = new WeakMap();
  function register(root) {
    const parts = [];
    root.traverse((piece) => {
      if (!piece.isMesh) return;
      const tinted = !piece.material.metalness && !piece.material.emissiveIntensity;
      const material = tinted ? (root.userData.phantom ? ghost : fabric) : piece.material;
      const key = piece.geometry.id + ':' + material.id;
      let group = batches.get(key);
      if (!group) {
        // Upper bound checked across every costume in the model tests.
        group = new THREE.InstancedMesh(piece.geometry, material, limit * 24);
        group.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        group.castShadow = group.receiveShadow = true;
        group.frustumCulled = false;
        group.count = 0;
        group.name = 'crowd';
        parent.add(group);
        batches.set(key, group);
      }
      parts.push({ piece, group, tinted });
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
      if (root.userData.phantom) ghost.opacity = root.userData.alpha;
      const parts = rigs.get(root) ?? register(root);
      // Include a margin for the actor's shadow, outstretched limbs and animation.
      bounds.center.copy(root.position);
      bounds.center.y += root.scale.y;
      bounds.radius = root.scale.y * (shadows ? 2.7 : 1.55);
      if (!frustum.intersectsSphere(bounds)) continue;
      root.updateMatrixWorld(true);
      for (const { piece, group, tinted } of parts) {
        if (tinted) group.setColorAt(group.count, piece.material.color);
        group.setMatrixAt(group.count++, piece.matrixWorld);
      }
    }
    for (const group of batches.values()) {
      group.visible = group.count > 0;
      if (group.visible) {
        group.instanceMatrix.needsUpdate = true;
        if (group.instanceColor) group.instanceColor.needsUpdate = true;
      }
    }
  };
}
