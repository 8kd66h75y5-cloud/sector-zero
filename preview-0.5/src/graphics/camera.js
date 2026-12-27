import { travelFraction } from '../game/physics.js';
export function createCamera(THREE) {
  const V = THREE.Vector3;
  const camera = new THREE.PerspectiveCamera(54, 1, 0.08, 150);
  const desired = new V(),
    target = new V();
  let camReady = false;

  function showMenu(home) {
    if (home) {
      camera.position.set(3.0, 2.45, 5.9);
      camera.lookAt(-1.35, 1.5, 0);
    } else {
      camera.position.set(0, 2.15, 5.5);
      camera.lookAt(0, 1.3, 0);
    }
    camReady = false;
  }
  function follow(r, dt) {
    target.set(r.x, 1.2 + r.y, r.z);
    desired.set(r.x + Math.sin(r.yaw) * 6.9, 4.2 + r.y + r.pitch * 1.7, r.z + Math.cos(r.yaw) * 6.9);
    if (!camReady) {
      camera.position.copy(desired);
      camReady = true;
    } else camera.position.lerp(desired, 1 - Math.exp(-Math.max(0.001, dt) * 10));
    // Clamp after smoothing. Retract immediately and ease back out when the view clears.
    const fraction = travelFraction(r, camera.position, 0.29); // Roofs overhang walls by .225.
    camera.position.x = r.x + (camera.position.x - r.x) * fraction;
    camera.position.z = r.z + (camera.position.z - r.z) * fraction;
    camera.lookAt(target);
  }
  return {
    camera,
    showMenu,
    follow,
    reset() {
      camReady = false;
    },
  };
}
