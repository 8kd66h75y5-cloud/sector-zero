import { travelFraction } from '../game/physics.js';
export function createCamera(THREE) {
  const V = THREE.Vector3;
  const camera = new THREE.PerspectiveCamera(54, 1, 0.08, 150);
  const desired = new V(),
    target = new V();
  let camReady = false;
  let previewArea;

  function setZoom(zoom) {
    if (camera.zoom === zoom) return;
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
  }
  function framePreview(area) {
    previewArea = area;
    if (area) {
      const { width, height, centerX, centerY } = area;
      camera.setViewOffset(width, height, width / 2 - centerX, height / 2 - centerY, width, height);
    } else if (camera.view?.enabled) {
      camera.clearViewOffset();
    }
  }
  function showMenu(home, workshop, zoom = 1) {
    // Fit the projected height of the operator or the span of the drone rotors.
    // The hangar still fills the entire screen behind the surrounding panels.
    let fit = 1;
    if (workshop && previewArea) {
      const { availableWidth, availableHeight, height } = previewArea;
      const vertical = workshop === 'drone' ? 4.1 : 2.56;
      fit = Math.min(availableWidth * 2.68, availableHeight * vertical) / height;
    } else if (workshop) {
      fit = Math.min(1.55, camera.aspect * 0.85);
    }
    setZoom(zoom * fit);
    if (home) {
      camera.position.set(3.0, 2.45, 5.9);
      camera.lookAt(-1.35, 1.5, 0);
    } else if (workshop === 'drone') {
      camera.position.set(0, 3.65, 5);
      camera.lookAt(0, 1.4, 0);
    } else {
      camera.position.set(0, 2.15, 5.5);
      camera.lookAt(0, workshop ? 1.25 : 1.3, 0);
    }
    camReady = false;
  }
  function follow(r, dt) {
    setZoom(1);
    target.set(r.x, 1.2 + r.y, r.z);
    desired.set(r.x + Math.sin(r.yaw) * 6.9, 4.2 + r.y + r.pitch * 1.7, r.z + Math.cos(r.yaw) * 6.9);
    if (!camReady) {
      camera.position.copy(desired);
      camReady = true;
    } else camera.position.lerp(desired, 1 - Math.exp(-Math.max(0.001, dt) * 15));
    // Clamp after smoothing. Retract immediately and ease back out when the view clears.
    const fraction = travelFraction(r, camera.position, 0.29); // Roofs overhang walls by .225.
    camera.position.x = r.x + (camera.position.x - r.x) * fraction;
    camera.position.z = r.z + (camera.position.z - r.z) * fraction;
    camera.lookAt(target);
  }
  return {
    camera,
    framePreview,
    showMenu,
    follow,
    reset() {
      camReady = false;
    },
  };
}
