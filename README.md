# 🏮 Lantern Depths

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/farah2222/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/farah2222/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

[![make.fun](https://make.fun/badge.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

Entered in [make.fun — Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200).

**12 mazes · 4 worlds · 6 tools · sentries, traps & secrets.**

Guide the lantern-keeper through twelve procedurally generated mazes across
four themed worlds — Ember Hedge, Frost Hollow, Sunken Grotto and Starfall
Vault — growing from 15×11 to 41×31. Every maze is seeded and deterministic,
with a glowing marked exit gate, a fog-of-war map that fills in as you
explore (breadcrumb trail included), and a run that is timed and
step-counted against par.

## What's inside

- **Campaign**: 12 mazes, 3 per world, star ratings (escape / par time /
  secret gems), unlocks, best score and rank titles up to *Keeper of Starfall*.
- **Daily seed maze**: one shared maze per calendar day.
- **Endless depths**: ever-larger mazes after (or instead of) the campaign.
- **Tools & trouble**: brass keys and locked gates, one-way ivy, crumbling
  floors that collapse behind you, ember traps (−1 ♥, +5 s), roaming sentry
  wisps that hunt on sight with shortest-path chase, lantern oil that widens
  your light, a compass relic that reveals the map and exit bearing,
  teleport rune pairs, heart embers, and secret gems hidden in dead-end
  alcoves. Dead ends echo a hint; wrong turns cost time, steps and hearts.
- **Feel**: smooth tweened movement with input buffering, wall-bump squash
  and dust, footstep ticks, screen-shake on traps, confetti and a fanfare
  arpeggio on exit. All art is drawn in code; all sound is synthesized with
  WebAudio. No network, no external assets, no build step.

## Controls

| Input | Action |
|---|---|
| WASD / arrow keys | Walk (hold to keep going) |
| Mouse click | Pathfind to a corridor (dotted trail; click again cancels) |
| Touch swipe / direction pad | Walk |
| Tab | Big map |
| P / Esc | Pause |
| R | Restart maze |
| M | Mute |
| H | Help |
| Enter | Confirm / next maze |

## Run it

Serve `game/` with any static HTTP server and open `index.html`, or hand the
entry in exactly as the grader does (Node 22, standard library only):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library. Screenshot scenes are
staged deterministically via `game/index.html?shot=start|play|map|end&seed=7`
(see `shots.json`).

## Layout

One clear job per file: `game/src/config.js` (worlds, levels, palettes),
`random.js` (seeded RNG), `maze-gen.js` (generation + pathfinding),
`world.js` (run state and rules), `input.js`, `audio.js` (synthesized
sound), `minimap.js` (the filling map), `hud.js` (timed/counted run bar and
side panel), `render.js` (textured walls, keeper, wisps, screens),
`shots.js` (screenshot staging) and `main.js` (orchestration).

MIT licensed — see `LICENSE`.
