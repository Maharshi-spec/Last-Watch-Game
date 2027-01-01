/**
 * Deterministic seeded PRNG (mulberry32) shared by server and client solo simulation.
 * Pure JS — zero Three.js, DOM, or Node deps.
 */
export function createRng(seed = 1337) {
  let state = (Number(seed) >>> 0) || 0x6d2b79f5;

  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  return {
    next,
    range: (min, max) => min + (max - min) * next(),
    getState: () => state >>> 0
  };
}
