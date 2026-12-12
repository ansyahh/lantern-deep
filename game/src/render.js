// Painting the deep: lantern-lit stone, a map that fills as you walk, and a
// HUD that counts the run — time, steps, gems, flames, chalk.
import { LEVELS } from "./maze.js";
import { VIEW, exploredShare, formatClock, objectiveCell } from "./world.js";
import { isMuted } from "./audio.js";

const INK = "#e8dcc0", GOLD = "#f2c14e", TEAL = "#57c7b8", RED = "#e2604d";

function cellSize(run) {
  const { spec } = run.maze;
  return Math.min(VIEW.w / spec.cols, VIEW.h / spec.rows);
}
function origin(run) {
  const { spec } = run.maze;
  const s = cellSize(run);
  return { x: VIEW.x + (VIEW.w - s * spec.cols) / 2, y: VIEW.y + (VIEW.h - s * spec.rows) / 2, s };
}
export function cellAtPixel(run, px, py) {
  const o = origin(run);
  const x = Math.floor((px - o.x) / o.s), y = Math.floor((py - o.y) / o.s);
  const { spec } = run.maze;
  return x < 0 || y < 0 || x >= spec.cols || y >= spec.rows ? null : { x, y };
}

export function drawGame(ctx, run) {
  ctx.clearRect(0, 0, 1280, 720);
  const bg = ctx.createRadialGradient(460, 380, 120, 460, 380, 900);
  bg.addColorStop(0, "#12303a"); bg.addColorStop(1, "#06141b");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1280, 720);
  drawMaze(ctx, run);
  drawHud(ctx, run);
  drawSidePanel(ctx, run);
  if (run.flash > 0) {
    ctx.fillStyle = `rgba(226,96,77,${run.flash * 0.28})`;
    ctx.fillRect(0, 0, 1280, 720);
  }
  if (run.phase === "title") drawTitle(ctx, run);
  if (run.phase === "end") drawEnd(ctx, run);
  if (run.phase === "paused") drawPaused(ctx);
}

function drawMaze(ctx, run) {
  const o = origin(run);
  const { spec, cells, exit, keyCell, gemCells, start } = run.maze;
  ctx.fillStyle = "#0b222c";
  roundRect(ctx, VIEW.x - 6, VIEW.y - 6, VIEW.w + 12, VIEW.h + 12, 14); ctx.fill();
  ctx.strokeStyle = "rgba(232,220,192,.25)"; ctx.stroke();

  for (const cell of cells) {
    const px = o.x + cell.x * o.s, py = o.y + cell.y * o.s;
    const seen = run.explored.has(cell.y * spec.cols + cell.x);
    const checker = (cell.x + cell.y) % 2 === 0;
    ctx.fillStyle = seen ? (checker ? "#2b5a63" : "#26525c") : (checker ? "#16333d" : "#132e38");
    ctx.fillRect(px, py, o.s, o.s);
    if (seen) {
      ctx.fillStyle = "rgba(255,236,190,.05)";
      ctx.fillRect(px + 2, py + 2, o.s - 4, 3);
    }
  }
  // Click-to-walk route, chalked on the stones.
  ctx.fillStyle = "rgba(242,193,78,.85)";
  for (const step of run.route) {
    ctx.beginPath();
    ctx.arc(o.x + (step.x + 0.5) * o.s, o.y + (step.y + 0.5) * o.s, Math.max(2.4, o.s * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
  // Chalk marks.
  ctx.strokeStyle = "#f4ead2"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
  for (const mark of run.marks) {
    const [mx, my] = mark.split(",").map(Number);
    const px = o.x + (mx + 0.5) * o.s, py = o.y + (my + 0.5) * o.s, r = o.s * 0.22;
    ctx.beginPath();
    ctx.moveTo(px - r, py - r); ctx.lineTo(px + r, py + r);
    ctx.moveTo(px + r, py - r); ctx.lineTo(px - r, py + r);
    ctx.stroke();
  }
  drawMarker(ctx, o, start, "#9fb7ad", "▼");
  for (const gem of gemCells) if (!gem.taken) drawGem(ctx, o, gem, run.time);
  if (!run.hasKey) drawKey(ctx, o, keyCell, run.time);
  drawExit(ctx, o, exit, run);
  drawWalls(ctx, run, o);
  for (const s of run.sentries) drawSentry(ctx, o, s, run.time);
  drawLanternBearer(ctx, o, run);
  if (run.compass) drawCompass(ctx, o, run);
}

function drawWalls(ctx, run, o) {
  const { cells } = run.maze;
  ctx.lineCap = "round";
  for (const pass of [0, 1]) {
    ctx.strokeStyle = pass === 0 ? "#07131a" : "#c9a86a";
    ctx.lineWidth = pass === 0 ? Math.max(5, o.s * 0.2) : Math.max(2.6, o.s * 0.11);
    ctx.beginPath();
    for (const cell of cells) {
      const px = o.x + cell.x * o.s, py = o.y + cell.y * o.s;
      if (cell.walls.north) { ctx.moveTo(px, py); ctx.lineTo(px + o.s, py); }
      if (cell.walls.west) { ctx.moveTo(px, py); ctx.lineTo(px, py + o.s); }
      if (cell.y === run.maze.spec.rows - 1 && cell.walls.south) { ctx.moveTo(px, py + o.s); ctx.lineTo(px + o.s, py + o.s); }
      if (cell.x === run.maze.spec.cols - 1 && cell.walls.east) { ctx.moveTo(px + o.s, py); ctx.lineTo(px + o.s, py + o.s); }
    }
    ctx.stroke();
  }
}

function drawMarker(ctx, o, cell, color, glyph) {
  ctx.fillStyle = color;
  ctx.font = `${Math.max(11, o.s * 0.42)}px Georgia, serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(glyph, o.x + (cell.x + 0.5) * o.s, o.y + (cell.y + 0.5) * o.s);
}
function drawGem(ctx, o, gem, t) {
  const px = o.x + (gem.x + 0.5) * o.s, py = o.y + (gem.y + 0.5) * o.s + Math.sin(t * 3 + gem.x) * 2;
  const r = o.s * 0.24;
  ctx.fillStyle = TEAL;
  ctx.beginPath();
  ctx.moveTo(px, py - r); ctx.lineTo(px + r * 0.75, py); ctx.lineTo(px, py + r); ctx.lineTo(px - r * 0.75, py);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.75)";
  ctx.beginPath(); ctx.arc(px - r * 0.25, py - r * 0.3, r * 0.18, 0, Math.PI * 2); ctx.fill();
}
function drawKey(ctx, o, cell, t) {
  const px = o.x + (cell.x + 0.5) * o.s, py = o.y + (cell.y + 0.5) * o.s + Math.sin(t * 2.6) * 2.5;
  const glow = ctx.createRadialGradient(px, py, 2, px, py, o.s * 0.95);
  glow.addColorStop(0, "rgba(242,193,78,.55)"); glow.addColorStop(1, "rgba(242,193,78,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(px, py, o.s * 0.95, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = Math.max(3, o.s * 0.13); ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(px - o.s * 0.16, py, o.s * 0.17, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(px, py); ctx.lineTo(px + o.s * 0.34, py);
  ctx.moveTo(px + o.s * 0.24, py); ctx.lineTo(px + o.s * 0.24, py + o.s * 0.16);
  ctx.moveTo(px + o.s * 0.34, py); ctx.lineTo(px + o.s * 0.34, py + o.s * 0.2);
  ctx.stroke();
  label(ctx, "KEY", px, cell.y === 0 ? py + o.s * 0.58 : py - o.s * 0.52, GOLD, Math.max(10, o.s * 0.34));
}
function drawExit(ctx, o, exit, run) {
  const px = o.x + exit.x * o.s, py = o.y + exit.y * o.s;
  const pulse = 0.5 + Math.sin(run.time * 3.2) * 0.18;
  ctx.fillStyle = run.gateOpen ? `rgba(87,199,184,${pulse})` : `rgba(242,193,78,${pulse * 0.75})`;
  ctx.fillRect(px + 2, py + 2, o.s - 4, o.s - 4);
  ctx.strokeStyle = run.gateOpen ? TEAL : GOLD; ctx.lineWidth = 3;
  ctx.strokeRect(px + 3, py + 3, o.s - 6, o.s - 6);
  ctx.fillStyle = "#10222b";
  ctx.font = `bold ${Math.max(11, o.s * 0.4)}px Georgia, serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(run.gateOpen ? "⇪" : "⚿", px + o.s / 2, py + o.s / 2 + 1);
  label(ctx, "WAY OUT", px + o.s / 2, py - 12, run.gateOpen ? TEAL : GOLD, 13);
}
function drawSentry(ctx, o, s, t) {
  const px = o.x + s.x * o.s, py = o.y + s.y * o.s;
  const glow = ctx.createRadialGradient(px, py, 2, px, py, o.s * 1.15);
  glow.addColorStop(0, "rgba(226,96,77,.4)"); glow.addColorStop(1, "rgba(226,96,77,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(px, py, o.s * 1.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#3a1512";
  ctx.beginPath(); ctx.arc(px, py, o.s * 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = RED; ctx.lineWidth = 2.5; ctx.stroke();
  const blink = Math.sin(t * 5 + s.x) > -0.85;
  ctx.fillStyle = "#ffd9a8";
  if (blink) {
    ctx.beginPath(); ctx.arc(px - o.s * 0.11, py - o.s * 0.05, o.s * 0.055, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px + o.s * 0.11, py - o.s * 0.05, o.s * 0.055, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = RED; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px, py + o.s * 0.12, o.s * 0.13, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
}
function drawLanternBearer(ctx, o, run) {
  const px = o.x + run.player.x * o.s, py = o.y + run.player.y * o.s;
  const flicker = 1 + Math.sin(run.time * 11) * 0.05 + Math.sin(run.time * 23) * 0.03;
  const glow = ctx.createRadialGradient(px, py, 4, px, py, o.s * 3.1 * flicker);
  glow.addColorStop(0, "rgba(255,214,130,.5)");
  glow.addColorStop(0.55, "rgba(255,190,90,.16)");
  glow.addColorStop(1, "rgba(255,190,90,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(px, py, o.s * 3.1 * flicker, 0, Math.PI * 2); ctx.fill();
  const bob = run.player.moving ? Math.sin(run.time * 13) * 1.6 : 0;
  ctx.fillStyle = "rgba(0,0,0,.35)";
  ctx.beginPath(); ctx.ellipse(px, py + o.s * 0.3, o.s * 0.26, o.s * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath();
  ctx.moveTo(px, py - o.s * 0.34 + bob);
  ctx.quadraticCurveTo(px + o.s * 0.3, py + o.s * 0.05, px + o.s * 0.24, py + o.s * 0.3);
  ctx.lineTo(px - o.s * 0.24, py + o.s * 0.3);
  ctx.quadraticCurveTo(px - o.s * 0.3, py + o.s * 0.05, px, py - o.s * 0.34 + bob);
  ctx.fill();
  ctx.fillStyle = "#ffe9bd";
  ctx.beginPath(); ctx.arc(px, py - o.s * 0.14 + bob, o.s * 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#243b47";
  ctx.beginPath(); ctx.arc(px + run.player.face * o.s * 0.05, py - o.s * 0.15 + bob, o.s * 0.035, 0, Math.PI * 2); ctx.fill();
  const lx = px + run.player.face * o.s * 0.34, ly = py + o.s * 0.08 + bob;
  ctx.strokeStyle = "#8a6a2f"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(px + run.player.face * o.s * 0.18, py); ctx.lineTo(lx, ly - o.s * 0.14); ctx.stroke();
  ctx.fillStyle = "#fff3cf";
  roundRect(ctx, lx - o.s * 0.11, ly - o.s * 0.14, o.s * 0.22, o.s * 0.3, 3); ctx.fill();
  ctx.strokeStyle = "#8a6a2f"; ctx.stroke();
  if (run.hasKey) label(ctx, "⚿", px, py - o.s * 0.58, GOLD, Math.max(13, o.s * 0.44));
}
function drawCompass(ctx, o, run) {
  const target = objectiveCell(run);
  const px = o.x + run.player.x * o.s, py = o.y + run.player.y * o.s;
  const angle = Math.atan2(target.y + 0.5 - run.player.y, target.x + 0.5 - run.player.x);
  ctx.save();
  ctx.translate(px, py - o.s * 0.95);
  ctx.rotate(angle);
  ctx.fillStyle = TEAL;
  ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, -7); ctx.lineTo(-3, 0); ctx.lineTo(-8, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawHud(ctx, run) {
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillStyle = GOLD;
  ctx.font = "bold 30px Georgia, serif";
  ctx.fillText("🏮 Lantern Deep", 24, 34);
  ctx.fillStyle = INK;
  ctx.font = "17px Georgia, serif";
  ctx.fillText(`Level ${run.level + 1}/3 · ${LEVELS[run.level].name}`, 24, 66);
  const stats = [
    ["⏱ TIME", formatClock(run.levelTime)],
    ["👣 STEPS", String(run.levelSteps)],
    ["◆ GEMS", String(run.gems)],
    ["✦ SCORE", String(run.score)],
    ["🗺 MAP", `${exploredShare(run)}%`],
  ];
  stats.forEach(([name, value], i) => {
    const x = 430 + i * 112;
    ctx.fillStyle = "rgba(232,220,192,.66)";
    ctx.font = "12px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText(name, x, 24);
    ctx.fillStyle = "#fff3cf";
    ctx.font = "bold 25px Georgia, serif";
    ctx.fillText(value, x, 54);
  });
  ctx.textAlign = "right";
  ctx.font = "22px Georgia, serif";
  ctx.fillStyle = RED;
  ctx.fillText("🔥".repeat(Math.max(0, run.hearts)) + "·".repeat(Math.max(0, 3 - run.hearts)), 1256, 34);
  ctx.fillStyle = run.hasKey ? GOLD : "rgba(232,220,192,.55)";
  ctx.font = "16px Georgia, serif";
  ctx.fillText(run.hasKey ? "⚿ brass key held" : "⚿ key not found", 1256, 64);
  if (run.message && run.time < run.messageUntil) {
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(6,20,27,.82)";
    const w = Math.min(860, 30 + run.message.length * 8.4);
    roundRect(ctx, 460 - w / 2, 700 - 34, w, 30, 15); ctx.fill();
    ctx.strokeStyle = "rgba(242,193,78,.5)"; ctx.stroke();
    ctx.fillStyle = "#ffe9bd";
    ctx.font = "16px Georgia, serif";
    ctx.fillText(run.message, 460, 700 - 19);
  }
}

function drawSidePanel(ctx, run) {
  const x = 920, w = 336;
  ctx.fillStyle = "rgba(9,28,36,.92)";
  roundRect(ctx, x, 96, w, 600, 14); ctx.fill();
  ctx.strokeStyle = "rgba(232,220,192,.25)"; ctx.stroke();
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillStyle = GOLD; ctx.font = "bold 19px Georgia, serif";
  ctx.fillText("🗺  Map of the deep", x + 18, 122);
  ctx.fillStyle = "rgba(232,220,192,.75)"; ctx.font = "14px Georgia, serif";
  ctx.fillText("It fills as your lantern walks.", x + 18, 146);
  drawMinimap(ctx, run, x + 18, 164, w - 36, 252);
  let y = 446;
  const rows = [
    ["⚿", run.hasKey ? "Key held — reach the WAY OUT" : "Find the brass KEY", GOLD],
    ["◆", "River-gems: +60 each, off the path", TEAL],
    ["👁", "Sentries patrol: caught = +10s, −1 flame", RED],
    ["✕", `Chalk marks left: ${run.chalk}  (Space)`, INK],
    ["➤", run.compass ? "Compass lit (H to darken)" : "Compass: H, costs +5s", TEAL],
  ];
  for (const [glyph, text, color] of rows) {
    ctx.fillStyle = color; ctx.font = "17px Georgia, serif";
    ctx.fillText(glyph, x + 18, y);
    ctx.fillStyle = INK; ctx.font = "15.5px Georgia, serif";
    ctx.fillText(text, x + 46, y);
    y += 30;
  }
  ctx.fillStyle = "rgba(232,220,192,.8)"; ctx.font = "14.5px Georgia, serif";
  ctx.fillText("WASD / arrows walk · Shift sprint", x + 18, y + 8);
  ctx.fillText("Click a corridor to path there", x + 18, y + 32);
  ctx.fillText(`P pause · M ${isMuted() ? "unmute" : "mute"} · R new run`, x + 18, y + 56);
  // Stamina bar.
  ctx.fillStyle = "rgba(232,220,192,.25)";
  roundRect(ctx, x + 18, 664, w - 36, 9, 5); ctx.fill();
  ctx.fillStyle = TEAL;
  roundRect(ctx, x + 18, 664, (w - 36) * run.stamina, 9, 5); ctx.fill();
}

function drawMinimap(ctx, run, x, y, w, h) {
  const { spec, cells, exit, keyCell } = run.maze;
  const s = Math.min(w / spec.cols, h / spec.rows);
  const ox = x + (w - s * spec.cols) / 2, oy = y + (h - s * spec.rows) / 2;
  ctx.fillStyle = "#07131a";
  roundRect(ctx, x - 4, y - 4, w + 8, h + 8, 8); ctx.fill();
  for (const cell of cells) {
    const seen = run.explored.has(cell.y * spec.cols + cell.x);
    ctx.fillStyle = seen ? "#3d7f8c" : "#10262f";
    ctx.fillRect(ox + cell.x * s, oy + cell.y * s, s, s);
  }
  ctx.strokeStyle = "rgba(201,168,106,.8)"; ctx.lineWidth = 1;
  ctx.beginPath();
  for (const cell of cells) {
    if (!run.explored.has(cell.y * spec.cols + cell.x)) continue;
    const px = ox + cell.x * s, py = oy + cell.y * s;
    if (cell.walls.north) { ctx.moveTo(px, py); ctx.lineTo(px + s, py); }
    if (cell.walls.west) { ctx.moveTo(px, py); ctx.lineTo(px, py + s); }
  }
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.fillRect(ox + exit.x * s + 1, oy + exit.y * s + 1, s - 2, s - 2);
  if (!run.hasKey) {
    ctx.fillStyle = "#fff3cf";
    ctx.beginPath(); ctx.arc(ox + (keyCell.x + 0.5) * s, oy + (keyCell.y + 0.5) * s, Math.max(2.5, s * 0.3), 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(ox + run.player.x * s, oy + run.player.y * s, Math.max(3, s * 0.34), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
}

function panel(ctx, title, lines, accent) {
  ctx.fillStyle = "rgba(4,12,17,.68)";
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = "rgba(10,32,42,.97)";
  roundRect(ctx, 290, 128, 700, 464, 20); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = accent;
  ctx.font = "bold 52px Georgia, serif";
  ctx.fillText(title, 640, 196);
  ctx.fillStyle = INK;
  lines.forEach((line, i) => {
    ctx.font = line.bold ? "bold 21px Georgia, serif" : "19px Georgia, serif";
    if (line.color) ctx.fillStyle = line.color; else ctx.fillStyle = INK;
    ctx.fillText(line.text, 640, 258 + i * 38);
  });
}
function drawTitle(ctx, run) {
  panel(ctx, "🏮 Lantern Deep", [
    { text: "Three sunken mazes. One lantern. A locked way out.", bold: true },
    { text: "Find the brass key, dodge the cistern sentries," },
    { text: "and escape before your three flames gutter out." },
    { text: "The map fills as you walk — wrong turns cost time,", color: TEAL },
    { text: "chalk and compass are tools, gems reward detours.", color: TEAL },
    { text: "WASD / arrows · click to path · Space chalk · H compass", bold: true },
    { text: "Press Enter or click to descend", bold: true, color: GOLD },
  ], GOLD);
}
function drawEnd(ctx, run) {
  const won = run.finished?.won;
  panel(ctx, won ? "🌅 You reached the light!" : "🕯 The deep keeps you", [
    { text: won ? "All three mazes escaped, lantern still burning." : "The sentries snuffed your last flame.", bold: true },
    { text: `Total time  ${formatClock(run.totalTime)}      Steps  ${run.totalSteps}` },
    { text: `River-gems  ${run.gems}      Flames left  ${Math.max(0, run.hearts)}` },
    { text: `Final score  ${run.score}`, bold: true, color: GOLD },
    { text: won ? "Faster, cleaner, richer — the deep remembers." : "The map you filled was real. Try a cleaner route." },
    { text: "Press R or Enter to descend again", bold: true, color: TEAL },
  ], won ? TEAL : RED);
}
function drawPaused(ctx) {
  panel(ctx, "⏸ Paused", [
    { text: "The water holds its breath.", bold: true },
    { text: "Press P to keep walking." },
  ], TEAL);
}
function label(ctx, text, x, y, color, size) {
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px Georgia, serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
