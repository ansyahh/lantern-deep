// Maze carving: a recursive-backtracker labyrinth with a few loops knocked
// through, so a wrong turn is a choice with a cost, never a dead sentence.
import { makeRng, pickFarCells, shuffle } from "./rng.js";

export const LEVELS = [
  { name: "The Drowned Steps", cols: 21, rows: 15, loops: 7, gems: 7, sentries: 1, par: 75 },
  { name: "The Bell Cistern", cols: 25, rows: 17, loops: 10, gems: 9, sentries: 2, par: 110 },
  { name: "The Lantern Vault", cols: 29, rows: 19, loops: 13, gems: 11, sentries: 3, par: 150 },
];

const DIRS = [
  { dx: 1, dy: 0, wall: "east", opposite: "west" },
  { dx: -1, dy: 0, wall: "west", opposite: "east" },
  { dx: 0, dy: 1, wall: "south", opposite: "north" },
  { dx: 0, dy: -1, wall: "north", opposite: "south" },
];

export function carveMaze(seed, levelIndex) {
  const spec = LEVELS[levelIndex];
  const rng = makeRng(seed * 7919 + levelIndex * 104729 + 17);
  const cells = [];
  for (let y = 0; y < spec.rows; y++) {
    for (let x = 0; x < spec.cols; x++) {
      cells.push({ x, y, seen: false, walls: { north: true, south: true, east: true, west: true } });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= spec.cols || y >= spec.rows ? null : cells[y * spec.cols + x]);
  const stack = [at(0, spec.rows - 1)];
  stack[0].seen = true;
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, next: at(cell.x + d.dx, cell.y + d.dy) }))
      .filter((o) => o.next && !o.next.seen);
    if (!options.length) { stack.pop(); continue; }
    const { d, next } = options[Math.floor(rng() * options.length)];
    cell.walls[d.wall] = false;
    next.walls[d.opposite] = false;
    next.seen = true;
    stack.push(next);
  }
  // Knock loops through interior walls: shortcuts exist, but so do sentries.
  let knocked = 0, guard = 0;
  while (knocked < spec.loops && guard++ < 400) {
    const cell = cells[Math.floor(rng() * cells.length)];
    const d = DIRS[Math.floor(rng() * DIRS.length)];
    const next = at(cell.x + d.dx, cell.y + d.dy);
    if (next && cell.walls[d.wall]) {
      cell.walls[d.wall] = false;
      next.walls[d.opposite] = false;
      knocked++;
    }
  }
  const start = { x: 0, y: spec.rows - 1 };
  const exit = { x: spec.cols - 1, y: 0 };
  const dist = distances(cells, spec, start);
  const far = cells
    .filter((c) => !(c.x === start.x && c.y === start.y) && !(c.x === exit.x && c.y === exit.y))
    .sort((a, b) => dist[b.y * spec.cols + b.x] - dist[a.y * spec.cols + a.x]);
  const keyCell = far[Math.floor(far.length * 0.18)];
  const deadEnds = shuffle(rng, cells.filter((c) => openCount(c) === 1 && dist[c.y * spec.cols + c.x] > 8));
  const gemCells = pickFarCells(rng, deadEnds.length >= spec.gems ? deadEnds : far.slice(4), spec.gems, 4)
    .map((c) => ({ x: c.x, y: c.y, taken: false }));
  const sentryRoutes = [];
  for (let i = 0; i < spec.sentries; i++) {
    const a = far[Math.floor(far.length * (0.3 + i * 0.18))];
    const b = far[Math.floor(far.length * (0.75 - i * 0.12))];
    sentryRoutes.push({ from: { x: a.x, y: a.y }, to: { x: b.x, y: b.y } });
  }
  return { spec, cells, start, exit, keyCell: { x: keyCell.x, y: keyCell.y }, gemCells, sentryRoutes, rng };
}

export function openCount(cell) {
  return Object.values(cell.walls).filter((w) => !w).length;
}

export function neighbours(cells, spec, cell) {
  const out = [];
  for (const d of DIRS) {
    if (cell.walls[d.wall]) continue;
    const nx = cell.x + d.dx, ny = cell.y + d.dy;
    if (nx >= 0 && ny >= 0 && nx < spec.cols && ny < spec.rows) out.push(cells[ny * spec.cols + nx]);
  }
  return out;
}

export function distances(cells, spec, from) {
  const dist = new Array(cells.length).fill(-1);
  const queue = [cells[from.y * spec.cols + from.x]];
  dist[from.y * spec.cols + from.x] = 0;
  while (queue.length) {
    const cell = queue.shift();
    for (const next of neighbours(cells, spec, cell)) {
      const i = next.y * spec.cols + next.x;
      if (dist[i] < 0) { dist[i] = dist[cell.y * spec.cols + cell.x] + 1; queue.push(next); }
    }
  }
  return dist;
}

// Breadth-first route between two cells: powers click-to-walk, the compass
// hint and every sentry patrol, so all three agree about the corridors.
export function findRoute(maze, from, to) {
  const { cells, spec } = maze;
  const prev = new Map();
  const queue = [cells[from.y * spec.cols + from.x]];
  prev.set(from.y * spec.cols + from.x, null);
  while (queue.length) {
    const cell = queue.shift();
    if (cell.x === to.x && cell.y === to.y) break;
    for (const next of neighbours(cells, spec, cell)) {
      const i = next.y * spec.cols + next.x;
      if (!prev.has(i)) { prev.set(i, cell); queue.push(next); }
    }
  }
  const goal = to.y * spec.cols + to.x;
  if (!prev.has(goal)) return [];
  const route = [];
  let cur = cells[goal];
  while (cur) { route.unshift({ x: cur.x, y: cur.y }); cur = prev.get(cur.y * spec.cols + cur.x); }
  return route;
}
