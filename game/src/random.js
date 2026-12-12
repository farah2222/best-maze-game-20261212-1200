// Lantern Depths — deterministic randomness. Every maze, decoration and
// wander step comes from a seeded generator, so a seed always rebuilds the
// same run: campaign mazes are stable, the daily seed is shared, and the
// screenshot scenes render identically on every machine.

/** mulberry32: a tiny, fast, well-distributed 32-bit seeded generator. */
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash any string (a date, a mode name) into a stable 32-bit seed. */
export function hashStringToSeed(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Per-cell decoration hash: same cell, same leaves/crystals/runes, forever. */
export function cellHash(x, y, seed) {
  let h = (seed ^ Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function randomInt(rng, low, highInclusive) {
  return low + Math.floor(rng() * (highInclusive - low + 1));
}

export function pickRandom(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** Fisher-Yates shuffle driven by the seeded rng; returns the same array. */
export function shuffleInPlace(rng, items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/** The daily seed: one shared maze per calendar day, derived from the date. */
export function dailySeedFor(date) {
  const stamp = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  return hashStringToSeed(`lantern-depths-daily-${stamp}`);
}
