// Deterministic randomness: one seed, one sunken maze, every replay identical.
export function makeRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function next() {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
}
export function rngInt(rng, low, high) {
  return low + Math.floor(rng() * (high - low + 1));
}
export function shuffle(rng, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
export function pickFarCells(rng, cells, count, minGap) {
  const chosen = [];
  const pool = shuffle(rng, [...cells]);
  for (const cell of pool) {
    if (chosen.length >= count) break;
    if (chosen.every((c) => Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y) >= minGap)) chosen.push(cell);
  }
  return chosen;
}
