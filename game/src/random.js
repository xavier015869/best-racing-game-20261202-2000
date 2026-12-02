// A small seeded random number generator (xorshift32): the same seed gives the
// same sequence, which is what makes the screenshot scenes repeatable. The
// state must never be zero, so a zero seed is replaced with a fixed constant.

export function createRandom(seed) {
  let state = (seed | 0) || 0x9e3779b9;
  return function random() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

/** A random value in [min, max) from the given generator. */
export function range(random, min, max) {
  return min + random() * (max - min);
}
