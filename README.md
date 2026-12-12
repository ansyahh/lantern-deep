# 🏮 Lantern Deep — The Sunken Maze

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/ansyahh/lantern-deep/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/ansyahh/lantern-deep/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

An original maze game that plays offline in a desktop browser from its own
static files — built for the [make.fun "Make the best maze game" bounty](https://make.fun/bounty/best-maze-game-20261212-1200).

**Three sunken mazes, one lantern, a locked way out.** Each level is a fresh
procedural labyrinth: find the brass key, dodge the cistern sentries who
patrol the corridors, and escape through the marked WAY OUT before your
three flames gutter out. The map beside the maze **fills in as you walk**,
and every run is **timed and counted** — clock, steps, gems, score.

## How to play

| Input | Action |
| --- | --- |
| WASD / Arrow keys | Walk the corridors |
| Mouse click | Chalk a route to that corridor and walk it (any key retakes control) |
| Shift | Sprint (stamina bar, bottom right) |
| Space | Drop / wipe a chalk mark (12 per level) |
| H | Light the compass — points at the key, then the exit; costs +5s |
| P / M / R | Pause / mute / new run |

## Depth

- **Levels that harden for a reason**: The Drowned Steps (21×15, 1 sentry),
  The Bell Cistern (25×17, 2), The Lantern Vault (29×19, 3) — bigger,
  loopier, faster patrols, tighter par times.
- **Tools that change the route**: chalk marks remember your turns, the
  compass trades clock for direction, click-to-path trades control for
  speed, sprint trades stamina for escape.
- **Wrong turns cost**: sentries catch you back to the steps (+10s, −1
  flame), detours to river-gems (+60) fight the par bonus, and the exit
  stays locked until the brass key is in hand.
- **Feel**: lantern flicker and glow, stone walls that read instantly, a
  gate that groans open, synthesised WebAudio — drips, steps, chalk, gems,
  the key, the catch. No audio files, no network requests.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Static files only (`game/`): any static server works, fully offline.
Vanilla JavaScript, no libraries.

## Source layout

- `game/src/maze.js` — procedural carving, loops, key/gem/sentry placement, BFS routes
- `game/src/world.js` — the run: movement, collision, sentries, clock, scoring
- `game/src/render.js` — lantern-lit maze, filling minimap, HUD, title/end panels
- `game/src/input.js` — keyboard + mouse intent
- `game/src/audio.js` — synthesised WebAudio sounds
- `game/src/rng.js` — seeded randomness
- `game/src/main.js` — boot, frame loop, screenshot poses
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to
  `/output` and writes `/output/dossier.json`

## License

MIT — see [LICENSE](LICENSE).
