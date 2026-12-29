import { dist } from '../math.js';
import { obstacles } from './physics.js';
import { blocked, travelFraction } from './physics.js';

// All enemies pursue the same station. Solve the visibility graph backwards once,
// then pick a visible waypoint instead of running searches on every simulation step.
const core = { x: 0, z: 0, cost: 0 };
const graphs = new Map();
function graph() {
  if (graphs.has(obstacles)) return graphs.get(obstacles);
  const nodes = [core];
  for (const o of obstacles) {
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const x = o.x + sx * (o.w / 2 + 0.92),
          z = o.z + sz * (o.d / 2 + 0.92);
        if (!blocked(x, z, 0.8)) nodes.push({ x, z, cost: Infinity });
      }
  }
  const remaining = new Set(nodes);
  while (remaining.size) {
    let best;
    for (const n of remaining) if (!best || n.cost < best.cost) best = n;
    if (!Number.isFinite(best.cost)) break;
    remaining.delete(best);
    for (const n of remaining) {
      const cost = best.cost + dist(best, n);
      if (cost < n.cost && travelFraction(best, n, 0.72, false) === 1) n.cost = cost;
    }
  }
  nodes.sort((a, b) => a.cost - b.cost);
  graphs.set(obstacles, nodes);
  return nodes;
}
function waypoint(e, radius) {
  let score = Infinity,
    target = core;
  const nodes = graph();
  for (const n of nodes) {
    if (n.cost >= score) break;
    const d = dist(e, n);
    if (d < 0.45 || d + n.cost >= score) continue;
    if (travelFraction(e, n, radius + 0.035, false) === 1) {
      score = d + n.cost;
      target = n;
      if (n === core) break;
    }
  }
  return target;
}
export function approach(e, radius, dt) {
  // Renew only at a turn, after chasing, or when crowded off the route.
  if (!e.target || (e.target !== core && dist(e, e.target) < 0.26) || (e.recheck -= dt) <= 0) {
    if (!e.target || dist(e, e.target) < 0.26 || travelFraction(e, e.target, radius, false) < 1)
      e.target = waypoint(e, radius);
    e.recheck = 0.75;
  }
  return e.target;
}
