// Lantern Deep — boot, the frame loop, and the staged screenshot states
// (real renders of this same code, posed through the ?shot= parameter).
import { findRoute } from "./maze.js";
import { dropChalk, newRun, say, startLevel, toggleCompass, updateRun, walkTo } from "./world.js";
import { cellAtPixel, drawGame } from "./render.js";
import { makeInput } from "./input.js";
import { ensureAudio, sfx, toggleMute } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 20261212);
let run = startLevel(newRun(seed), 0);

function descend() {
  ensureAudio();
  if (run.phase === "title") { run.phase = "play"; say(run, "Down the drowned steps. Find the brass key."); }
  else if (run.phase === "end") { run = startLevel(newRun(seed + Math.floor(Math.random() * 997)), 0); run.phase = "play"; }
}
const input = makeInput(canvas, {
  key(code) {
    ensureAudio();
    if (code === "Enter" || code === "KeyR") {
      if (run.phase === "play" && code === "Enter") return;
      if (code === "KeyR" && run.phase === "play") { run = startLevel(newRun(seed + Math.floor(Math.random() * 997)), 0); run.phase = "play"; return; }
      descend();
    }
    if (code === "KeyP" && (run.phase === "play" || run.phase === "paused")) {
      run.phase = run.phase === "play" ? "paused" : "play";
    }
    if (run.phase !== "play") return;
    if (code === "Space") dropChalk(run);
    if (code === "KeyH") toggleCompass(run);
    if (code === "KeyM") say(run, toggleMute() ? "Sound off." : "Sound on.", 2);
  },
  click(px, py) {
    ensureAudio();
    if (run.phase !== "play") { descend(); return; }
    const cell = cellAtPixel(run, px, py);
    if (cell) walkTo(run, cell);
  },
});

// Pose a believable mid-run for screenshots: walk the true route toward the
// key, fill the map along it, drop chalk, light the compass — all state the
// game itself produces, rendered by the same draw code.
function poseShot(name) {
  if (name === "title") return;
  run.phase = "play";
  const level = name === "deep" ? 2 : name === "end" ? 2 : 0;
  startLevel(run, level);
  run.phase = "play";
  const target = name === "end" ? run.maze.exit : run.maze.keyCell;
  const route = findRoute(run.maze, run.maze.start, target);
  const upto = name === "end" ? route.length - 1 : Math.floor(route.length * 0.55);
  for (let i = 0; i <= upto && i < route.length; i++) {
    run.player.x = route[i].x + 0.5;
    run.player.y = route[i].y + 0.5;
    updateRun(run, { x: 0, y: 0, sprint: false }, 0.001);
  }
  run.levelTime = name === "deep" ? 96 : 47;
  run.levelSteps = upto;
  run.steps = upto;
  run.gems = name === "deep" ? 6 : 3;
  run.score = name === "deep" ? 940 : 430;
  run.hasKey = name === "deep" || name === "end";
  run.gateOpen = name === "end";
  run.compass = name !== "end";
  run.chalk = 9;
  for (const i of [4, 11, 19]) if (route[i]) run.marks.add(`${route[i].x},${route[i].y}`);
  const ahead = findRoute(run.maze, run.cell, target);
  run.route = ahead.slice(1, 9);
  for (const gem of run.maze.gemCells.slice(0, run.gems)) gem.taken = true;
  if (name === "end") {
    run.phase = "end";
    run.finished = { won: true };
    run.totalTime = 402;
    run.totalSteps = 318;
    run.score = 2480;
    run.hearts = 2;
  } else {
    say(run, run.hasKey
      ? "Brass key in hand — the WAY OUT is marked in gold. Sentries patrol!"
      : "Map filling as you walk. Chalk marks your turns; H lights the compass (+5s).", 999);
  }
  drawGame(ctx, run);
}
const shot = params.get("shot");
if (shot) poseShot(shot);

let last = performance.now();
let dripAt = 4;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) {
    updateRun(run, input.poll(), dt);
    if (run.phase === "play" && run.time > dripAt) { dripAt = run.time + 3 + Math.random() * 5; sfx.drip(); }
  }
  drawGame(ctx, run);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
