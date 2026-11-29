// util.js — small shared helpers: deterministic RNG and math.
// One job: pure functions with no game state.

/** Deterministic seeded RNG (mulberry32). Same seed => same sequence. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export const lerp = (a, b, t) => a + (b - a) * t;

export const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);

/** Snap a value to the nearest multiple of step. */
export const snap = (v, step) => Math.round(v / step) * step;

/** Format seconds as M:SS for the HUD timer. */
export function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
