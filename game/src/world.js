// The run itself: a lantern-bearer, a brass key, a locked way out, patrolling
// cistern sentries, and a clock that counts every wrong turn.
import { carveMaze, findRoute, LEVELS } from "./maze.js";
import { sfx } from "./audio.js";

export const VIEW = { x: 24, y: 96, w: 872, h: 600 };

export function newRun(seed) {
  return {
    seed, level: 0, phase: "title", time: 0, steps: 0, gems: 0, hearts: 3,
    score: 0, chalk: 12, compass: false, message: "", messageUntil: 0,
    totalTime: 0, totalSteps: 0, finished: null, flash: 0,
    maze: null, player: null, sentries: [], explored: new Set(), marks: new Set(),
    route: [], hasKey: false, gateOpen: false, cell: null, stamina: 1,
  };
}

export function startLevel(run, level) {
  run.level = level;
  run.maze = carveMaze(run.seed, level);
  const { start, sentryRoutes } = run.maze;
  run.player = { x: start.x + 0.5, y: start.y + 0.5, vx: 0, vy: 0, face: 1, moving: false };
  run.cell = { ...start };
  run.hasKey = false;
  run.gateOpen = false;
  run.route = [];
  run.marks = new Set();
  run.explored = new Set();
  run.chalk = 12;
  run.compass = false;
  run.levelTime = 0;
  run.levelSteps = 0;
  run.sentries = sentryRoutes.map((r, i) => {
    const path = findRoute(run.maze, r.from, r.to);
    return { path, i: 0, dir: 1, x: r.from.x + 0.5, y: r.from.y + 0.5, speed: 1.15 + i * 0.22, pause: i * 1.7 };
  });
  revealAround(run);
  say(run, `${LEVELS[level].name} — find the brass key, then the way out.`);
  return run;
}

export function say(run, text, seconds = 4.5) {
  run.message = text;
  run.messageUntil = run.time + seconds;
}

function revealAround(run) {
  const { spec } = run.maze;
  const cx = Math.floor(run.player.x), cy = Math.floor(run.player.y);
  for (let y = cy - 3; y <= cy + 3; y++) {
    for (let x = cx - 3; x <= cx + 3; x++) {
      if (x < 0 || y < 0 || x >= spec.cols || y >= spec.rows) continue;
      if ((x - cx) ** 2 + (y - cy) ** 2 <= 11) run.explored.add(y * spec.cols + x);
    }
  }
}

function blocked(run, x, y) {
  // Circle against the four walls of the cell the lantern stands in, plus the
  // locked exit gate: simple, exact, and a dead end you can feel coming.
  const { spec, cells, exit } = run.maze;
  const cx = Math.floor(x), cy = Math.floor(y);
  if (cx < 0 || cy < 0 || cx >= spec.cols || cy >= spec.rows) return true;
  const r = 0.21;
  const cell = cells[cy * spec.cols + cx];
  const fx = x - cx, fy = y - cy;
  if (cell.walls.west && fx < r) return true;
  if (cell.walls.east && fx > 1 - r) return true;
  if (cell.walls.north && fy < r) return true;
  if (cell.walls.south && fy > 1 - r) return true;
  if (!run.gateOpen && cx === exit.x && cy === exit.y) return true;
  return false;
}

export function dropChalk(run) {
  const key = `${Math.floor(run.player.x)},${Math.floor(run.player.y)}`;
  if (run.marks.has(key)) { run.marks.delete(key); say(run, "Chalk mark wiped away."); return; }
  if (run.chalk <= 0) { say(run, "No chalk left — trust the map."); return; }
  run.chalk--;
  run.marks.add(key);
  sfx.chalk();
  say(run, `Chalk mark dropped (${run.chalk} left).`);
}

export function toggleCompass(run) {
  run.compass = !run.compass;
  if (run.compass) {
    run.time += 5; run.totalTime += 5;
    say(run, "Compass lit: +5s on the clock. It points at what you need.");
  } else say(run, "Compass dark.");
}

export function walkTo(run, cell) {
  const from = { x: Math.floor(run.player.x), y: Math.floor(run.player.y) };
  const route = findRoute(run.maze, from, cell);
  if (route.length > 1) {
    run.route = route.slice(1);
    say(run, `Route chalked: ${route.length - 1} corridors. Any key takes back control.`, 2.6);
  }
}

export function updateRun(run, input, dt) {
  run.time += dt;
  if (run.phase !== "play") return;
  run.levelTime += dt;
  run.totalTime += dt;
  run.flash = Math.max(0, run.flash - dt * 2.2);

  let dx = input.x, dy = input.y;
  if (dx || dy) run.route = [];
  if (!dx && !dy && run.route.length) {
    const next = run.route[0];
    const tx = next.x + 0.5 - run.player.x, ty = next.y + 0.5 - run.player.y;
    if (Math.hypot(tx, ty) < 0.07) run.route.shift();
    else { dx = Math.sign(tx) * Math.min(1, Math.abs(tx) * 4); dy = Math.sign(ty) * Math.min(1, Math.abs(ty) * 4); }
  }
  const sprinting = input.sprint && run.stamina > 0.02 && (dx || dy);
  run.stamina = Math.max(0, Math.min(1, run.stamina + (sprinting ? -dt * 0.42 : dt * 0.3)));
  const speed = sprinting ? 5.4 : 3.5;
  const len = Math.hypot(dx, dy) || 1;
  const stepX = (dx / len) * speed * dt, stepY = (dy / len) * speed * dt;
  const before = { ...run.player };
  if (!blocked(run, run.player.x + stepX, run.player.y)) run.player.x += stepX;
  else if (dx) maybeBump(run);
  if (!blocked(run, run.player.x, run.player.y + stepY)) run.player.y += stepY;
  else if (dy) maybeBump(run);
  run.player.moving = Math.hypot(run.player.x - before.x, run.player.y - before.y) > 0.0001;
  if (dx) run.player.face = Math.sign(dx);

  const cell = { x: Math.floor(run.player.x), y: Math.floor(run.player.y) };
  if (cell.x !== run.cell.x || cell.y !== run.cell.y) {
    run.cell = cell;
    run.steps++; run.levelSteps++; run.totalSteps++;
    if (run.steps % 2 === 0) sfx.step();
    revealAround(run);
    collectAt(run, cell);
  }
  updateSentries(run, dt);
  checkExit(run, cell);
}

let lastBump = -9;
function maybeBump(run) {
  if (run.time - lastBump > 0.35) { lastBump = run.time; sfx.bump(); }
}

function collectAt(run, cell) {
  const { keyCell, gemCells } = run.maze;
  if (!run.hasKey && cell.x === keyCell.x && cell.y === keyCell.y) {
    run.hasKey = true;
    run.score += 150;
    sfx.key();
    say(run, "Brass key in hand (+150). The way out is open to you now — go!");
  }
  for (const gem of gemCells) {
    if (!gem.taken && gem.x === cell.x && gem.y === cell.y) {
      gem.taken = true;
      run.gems++;
      run.score += 60;
      sfx.gem();
      say(run, `River-gem pocketed (+60). ${run.gems} carried.`, 2.4);
    }
  }
}

function updateSentries(run, dt) {
  for (const s of run.sentries) {
    if (s.pause > 0) { s.pause -= dt; continue; }
    const target = s.path[s.i];
    if (!target) continue;
    const tx = target.x + 0.5 - s.x, ty = target.y + 0.5 - s.y;
    const dist = Math.hypot(tx, ty);
    if (dist < 0.06) {
      s.i += s.dir;
      if (s.i >= s.path.length || s.i < 0) { s.dir *= -1; s.i += s.dir * 2; s.pause = 0.8; }
    } else {
      s.x += (tx / dist) * s.speed * dt;
      s.y += (ty / dist) * s.speed * dt;
    }
    if (Math.hypot(s.x - run.player.x, s.y - run.player.y) < 0.42 && run.flash <= 0) {
      run.hearts--;
      run.flash = 1;
      run.time += 10; run.totalTime += 10;
      sfx.caught();
      const start = run.maze.start;
      run.player.x = start.x + 0.5; run.player.y = start.y + 0.5;
      run.cell = { ...start };
      run.route = [];
      revealAround(run);
      say(run, run.hearts > 0
        ? `A sentry caught your lantern! +10s, back to the steps. ${run.hearts} flame${run.hearts === 1 ? "" : "s"} left.`
        : "The last flame gutters out in the deep…", 5);
      if (run.hearts <= 0) {
        run.phase = "end";
        run.finished = { won: false };
      }
    }
  }
}

function checkExit(run, cell) {
  const { exit, spec } = run.maze;
  const nearGate = Math.abs(cell.x - exit.x) + Math.abs(cell.y - exit.y) <= 1;
  if (nearGate && run.hasKey && !run.gateOpen) {
    run.gateOpen = true;
    sfx.gate();
    say(run, "The brass key turns. The way out groans open!", 4);
  } else if (nearGate && !run.hasKey && run.time - (run.gateWarnedAt || -9) > 6) {
    run.gateWarnedAt = run.time;
    say(run, "Locked. The way out needs the brass key first.", 3.5);
  }
  if (run.gateOpen && cell.x === exit.x && cell.y === exit.y) {
    const parBonus = Math.max(0, Math.round((spec.par - run.levelTime) * 4));
    run.score += 400 + parBonus;
    sfx.win();
    if (run.level >= LEVELS.length - 1) {
      run.phase = "end";
      run.finished = { won: true, parBonus };
    } else {
      say(run, `${spec.name} escaped! +${400 + parBonus}. Deeper…`, 5);
      startLevel(run, run.level + 1);
    }
  }
}

export function objectiveCell(run) {
  return run.hasKey ? run.maze.exit : run.maze.keyCell;
}
export function exploredShare(run) {
  const { spec } = run.maze;
  return Math.round((run.explored.size / (spec.cols * spec.rows)) * 100);
}
export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
