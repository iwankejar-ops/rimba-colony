// A small seeded random number generator (mulberry32): the same seed
// gives the same village, which is what makes the screenshot scenes
// repeatable from one run to the next.

export function createRandom(seed) {
  let a = seed | 0;
  function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  // Integer in [min, max), and one element picked from an array.
  next.int = (min, max) => min + Math.floor(next() * (max - min));
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  next.chance = (p) => next() < p;
  return next;
}
