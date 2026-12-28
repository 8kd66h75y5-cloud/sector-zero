// Adapt only on active gameplay frames. A single stall or resume cannot trigger resizing.
export function createBudget() {
  let level = 2,
    slow = 0,
    fast = 0;
  function reset() {
    slow = fast = 0;
  }
  function sample(dt) {
    const before = level;
    if (dt <= 0) {
      reset();
      return false;
    }
    dt = Math.min(0.25, dt);
    slow = dt > 1 / 32 ? slow + dt : Math.max(0, slow - dt * 2);
    fast = dt < 1 / 48 ? fast + dt : Math.max(0, fast - dt * 4);
    if (slow >= 1.5 && level > 0) level--;
    if (fast >= 6 && level < 2) level++;
    if (before !== level) reset();
    return before !== level;
  }
  return {
    get level() {
      return level;
    },
    sample,
    reset,
  };
}
export function graphics(mode, level, width, height, dpr) {
  const tier = mode === 'low' ? 0 : mode === 'ultra' ? 3 : level;
  const ratio = Math.min(dpr, [0.85, 1.08, 1.35, 2][tier]);
  const pixels = [560000, 920000, 1500000, 4000000][tier];
  return {
    ratio: Math.min(ratio, Math.sqrt(pixels / (width * height))),
    shadows: tier >= 2,
    shadowSize: tier === 3 ? 2048 : 1024,
    detail: tier > 0,
  };
}
