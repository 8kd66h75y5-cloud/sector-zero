// Fixed campaign moods. Other 07 operations advance with active simulation seconds.
const missionPhase = { signal: 0, power: 1, frontier: 2.55 };
export function lightPhase(r) {
  return missionPhase[r.mode] ?? (r.time % 1200) / 300;
}
export function weatherBudget(mode, tier, weather, reduced) {
  if (!weather || reduced || mode === 'low') return 0;
  return mode === 'ultra' ? 240 : [0, 64, 136][tier];
}
const palette = [
  // sky, haze, sun, skylight, direct, diffuse, density, lamp pool
  ['#c19e95', '#bea79c', '#ffbe82', '#cfdbff', 2.45, 1.94, 0.027, 0.88],
  ['#99afb9', '#a4b8bc', '#fff2d6', '#d8eff7', 3.04, 2.1, 0.021, 0.38],
  ['#aa7e76', '#b68d80', '#ffa361', '#c0cdf0', 2.22, 1.86, 0.026, 1.04],
  ['#192840', '#344b62', '#98baff', '#abcaff', 1.22, 1.7, 0.031, 1.85],
];
function rainfall(THREE, scene) {
  let state = 731;
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  const count = 240;
  const seeds = Array.from({ length: count }, () => [
    random() * 26,
    random() * 10,
    random() * 26,
    8 + random() * 5,
  ]);
  const geo = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(count * 6), 3);
  position.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', position);
  const lines = new THREE.LineSegments(
    geo,
    new THREE.LineBasicMaterial({
      color: 0xc9e6f4,
      transparent: true,
      opacity: 0.29,
      depthWrite: false,
      fog: true,
    }),
  );
  lines.name = 'sector07-rain';
  lines.frustumCulled = false;
  scene.add(lines);
  const wrap = (x) => x - 26 * Math.floor(x / 26);
  return (r, n) => {
    lines.visible = n > 0;
    if (!n) return;
    geo.setDrawRange(0, n * 2);
    const time = r.time;
    for (let i = 0; i < n; i++) {
      const [px, py, pz, speed] = seeds[i];
      const x = wrap(px + time * 1.6 - r.x) + r.x - 13;
      const z = wrap(pz - time * 0.45 - r.z) + r.z - 13;
      const y = 10 - ((py + time * speed) % 10);
      position.setXYZ(i * 2, x, y, z);
      position.setXYZ(i * 2 + 1, x + 0.038, Math.max(0, y - speed * 0.024), z - 0.011);
    }
    position.needsUpdate = true;
  };
}
export function createAtmosphere(THREE, { scene, hemi, sun, details }) {
  const frames = palette.map((row) => row.map((v) => (typeof v === 'string' ? new THREE.Color(v) : v)));
  const pool = details.getObjectByName('sector07-lamp-pools');
  let rain,
    active = false;
  return function update(r, budget) {
    if (r?.sector !== '07') {
      if (active) {
        rain?.(null, 0);
        sun.position.set(-40, 64, 28);
        hemi.color.set('#d8eff7');
        active = false;
      }
      return;
    }
    active = true;
    const phase = lightPhase(r),
      i = Math.floor(phase),
      u = phase - i,
      t = u * u * (3 - 2 * u);
    const a = frames[i],
      b = frames[(i + 1) % 4];
    scene.background.lerpColors(a[0], b[0], t);
    scene.fog.color.lerpColors(a[1], b[1], t);
    sun.color.lerpColors(a[2], b[2], t);
    hemi.color.lerpColors(a[3], b[3], t);
    sun.intensity = a[4] + (b[4] - a[4]) * t;
    hemi.intensity = a[5] + (b[5] - a[5]) * t;
    scene.fog.density = a[6] + (b[6] - a[6]) * t;
    pool.material.opacity = a[7] + (b[7] - a[7]) * t;
    const angle = (phase * Math.PI) / 2;
    sun.position.set(-52 * Math.cos(angle), 51 + 14 * Math.sin(angle), 43 * Math.sin(angle));
    if (budget) rain ??= rainfall(THREE, scene);
    rain?.(r, budget);
  };
}
