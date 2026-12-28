// The 0.4.1 tuning is based on 60 updates per second. Keep fractional ticks
// between renders, but never replay more than 250 ms after an OS stall.
export const STEP = 1 / 60;
const MAX_TICKS = 15;

export function createClock() {
  let remainder = 0;
  function reset() {
    remainder = 0;
  }
  function advance(elapsed, simulate) {
    remainder += Math.min(MAX_TICKS, Math.max(0, elapsed / STEP));
    const count = Math.floor(remainder + 1e-9);
    remainder = Math.max(0, remainder - count);
    for (let i = 0; i < count; i++) {
      if (simulate(STEP) === false) {
        reset();
        break;
      }
    }
  }
  return { advance, reset };
}
