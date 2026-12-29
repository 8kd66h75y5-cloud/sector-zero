// Fixed campaign moods. Other outdoor operations advance with active simulation seconds.
const missionPhase = {
  signal: 0,
  power: 1,
  frontier: 2.55,
  horizon: 0.7,
  memory: 1.55,
  circuit: 2.1,
  above: 0.82,
  chart: 1.7,
  zero: 2.62,
};
export function lightPhase(r) {
  return missionPhase[r.mode] ?? (r.time % 1200) / 300;
}
export function weatherBudget(mode, tier, weather, reduced, hits = 0) {
  if (!weather || reduced || mode === 'low') return 0;
  // Reserve one ring and up to four shards per impact before filling the weather buffer.
  const ultra = mode === 'ultra';
  const remaining = Math.max(0, (ultra ? 350 : 180) - 5 * hits);
  return Math.min(remaining, ultra ? 240 : [0, 64, 136][tier]);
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
export function localLight(r) {
  if (r.sector === '12') return r.mode === 'tunnels' && !r.stage ? 0 : 1;
  return r.mode === 'dawn' || r.mode === 'return' || r.mode === 'symbiosis' ? Math.min(1, r.stage / 3) : 0.45;
}
// Point sprites reuse one dynamic buffer and one soft radial texture for snow and field motes.
export function createMotes(THREE, scene) {
  let state = 313;
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const seeds = Array.from({ length: 240 }, () => [random() * 20, random() * 10, random() * 20, random()]);
  const geo = new THREE.BufferGeometry(),
    positions = new THREE.BufferAttribute(new Float32Array(720), 3);
  positions.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', positions);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const c = canvas.getContext('2d'),
    g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.38, 'rgba(255,255,255,.82)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 32, 32);
  const material = new THREE.PointsMaterial({
    map: new THREE.CanvasTexture(canvas),
    size: 0.11,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const sprites = new THREE.Points(geo, material);
  sprites.name = 'sector-motes';
  sprites.frustumCulled = false;
  scene.add(sprites);
  const wrap = (x) => x - 20 * Math.floor(x / 20);
  return (r, n) => {
    sprites.visible = n > 0;
    if (!n) return;
    const time = r.time,
      snow = r.sector === '03';
    material.color.set(snow ? '#edf8ff' : '#c197ff');
    material.size = snow ? 0.105 : 0.16;
    material.opacity = snow ? 0.72 : 0.67;
    if (!snow) n = Math.ceil(n * 0.46);
    geo.setDrawRange(0, n);
    for (let i = 0; i < n; i++) {
      const [px, py, pz, j] = seeds[i];
      const drift = Math.sin(time * (0.4 + j) + i) * 0.47;
      const y = (py + time * (snow ? 1 + j : 0.28 + j * 0.2)) % 10;
      positions.setXYZ(
        i,
        wrap(px + time * (snow ? 0.72 : 0.1) + drift - r.x) + r.x - 10,
        snow ? 10 - y : y,
        wrap(pz + drift - r.z) + r.z - 10,
      );
    }
    positions.needsUpdate = true;
  };
}

const profiles = {
  '07': palette,
  19: [
    ['#92a595', '#99a591', '#ffd399', '#dbe7cc', 2.52, 2.1, 0.029],
    ['#afc1a8', '#a8b7a0', '#ffe5bd', '#c7e5df', 3.24, 2.18, 0.026],
    ['#927e60', '#a19676', '#ffab61', '#d2dabc', 2.25, 2, 0.031],
    ['#182c36', '#344e4c', '#90bad4', '#a6c8cf', 1.45, 1.82, 0.036],
  ],
  '03': [
    ['#b2b1d1', '#bfbed5', '#ffe6d4', '#c0d5f8', 2.6, 2.1, 0.03],
    ['#a8c0d5', '#c5d8e6', '#e5f2ff', '#d0edff', 2.95, 2.07, 0.027],
    ['#958bb4', '#b1a6c9', '#ffb9ab', '#bdc6ef', 2.25, 2, 0.032],
    ['#162340', '#354d73', '#a0bdff', '#c6dcff', 1.32, 1.69, 0.035],
  ],
  12: [
    ['#081123', '#112331', '#80b8e3', '#72accc', 1.16, 0.9, 0.047],
    ['#102332', '#223e4d', '#b0d5fc', '#bfeaff', 1.48, 2.42, 0.034],
  ],
  '00': [
    ['#191627', '#322642', '#b596fc', '#e4c0ff', 1.95, 2.06, 0.029],
    ['#251c2a', '#493244', '#ffbb63', '#f8caaa', 2.58, 2.3, 0.023],
  ],
};
export function createAtmosphere(THREE, { scene, hemi, sun, details }) {
  const frames = {};
  for (const [id, rows] of Object.entries(profiles))
    frames[id] = rows.map((row) => row.map((v) => (typeof v === 'string' ? new THREE.Color(v) : v)));
  const pool = details.getObjectByName('sector07-lamp-pools');
  let rain,
    motes,
    previous,
    lastTime = 0,
    light = 0;
  return function update(r, budget) {
    const sector = r?.sector;
    const water = sector === '07' || sector === '19';
    const suspended = sector === '03' || sector === '00';
    if (budget && water) rain ??= rainfall(THREE, scene);
    if (budget && suspended) motes ??= createMotes(THREE, scene);
    rain?.(r, water ? budget : 0);
    motes?.(r, suspended ? budget : 0);
    if (!r) {
      previous = null;
      sun.position.set(-40, 64, 28);
      hemi.color.set('#d8eff7');
      sun.color.set('#ffdfad');
      return;
    }
    const rows = frames[sector];
    const indoor = rows.length === 2;
    let phase;
    if (indoor) {
      const target = localLight(r);
      // Frame-independent interpolation, unchanged when active time is frozen.
      light =
        previous !== r || r.time < lastTime
          ? target
          : target + (light - target) * Math.exp(-2.2 * (r.time - lastTime));
      phase = light;
      sun.position.set(-40, 64, 28);
    } else {
      phase = lightPhase(r);
      const angle = (phase * Math.PI) / 2;
      sun.position.set(-52 * Math.cos(angle), 51 + 14 * Math.sin(angle), 43 * Math.sin(angle));
    }
    previous = r;
    lastTime = r.time;
    const i = indoor ? 0 : Math.floor(phase),
      u = phase - i,
      t = u * u * (3 - 2 * u);
    const a = rows[i],
      b = rows[(i + 1) % rows.length];
    scene.background.lerpColors(a[0], b[0], t);
    scene.fog.color.lerpColors(a[1], b[1], t);
    sun.color.lerpColors(a[2], b[2], t);
    hemi.color.lerpColors(a[3], b[3], t);
    sun.intensity = a[4] + (b[4] - a[4]) * t;
    hemi.intensity = a[5] + (b[5] - a[5]) * t;
    scene.fog.density = a[6] + (b[6] - a[6]) * t;
    if (sector === '07') pool.material.opacity = a[7] + (b[7] - a[7]) * t;
  };
}
