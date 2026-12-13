// Seeded PRNG (mulberry32) so a battle can be replayed exactly: the same
// ?seed= gives the same hit rolls, which the playtest and screenshots rely on.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Integer in [lo, hi], both ends included.
export function randInt(rng, lo, hi) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

// Read ?seed= from the page URL, falling back to a clock seed for real play.
export function seedFromUrl() {
  const raw = new URLSearchParams(location.search).get('seed');
  const parsed = raw === null ? NaN : Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : (Date.now() % 2147483647);
}
