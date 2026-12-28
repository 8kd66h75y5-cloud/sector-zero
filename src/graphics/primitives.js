export function createPrimitives(THREE) {
  const geos = {
    box: new THREE.BoxGeometry(1, 1, 1),
    sphere: new THREE.SphereGeometry(1, 12, 8),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 12),
    cone: new THREE.ConeGeometry(1, 1, 9),
    ring: new THREE.TorusGeometry(1, 0.035, 5, 32),
    duct: new THREE.TorusGeometry(1, 0.19, 6, 16),
    facet: new THREE.OctahedronGeometry(1),
    capsule: new THREE.CapsuleGeometry(0.5, 1, 3, 8),
  };
  const mats = new Map();
  function mat(color, metal = 0, rough = 0.8, glow = false) {
    let key = [color, metal, rough, glow].join();
    if (!mats.has(key))
      mats.set(
        key,
        new THREE.MeshStandardMaterial({
          color,
          metalness: metal,
          roughness: rough,
          emissive: glow ? color : 0x000000,
          emissiveIntensity: glow ? 1.1 : 0,
        }),
      );
    return mats.get(key);
  }
  function mesh(parent, g, x, y, z, w, h, d, m, rot = 0, shadow = true) {
    let o = new THREE.Mesh(geos[g], typeof m === 'string' ? mat(m) : m);
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    o.rotation.y = rot;
    o.castShadow = shadow;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  }
  function box(p, x, y, z, w, h, d, m, r = 0, shadow = true) {
    return mesh(p, 'box', x, y, z, w, h, d, m, r, shadow);
  }
  return { geos, mat, mesh, box };
}
